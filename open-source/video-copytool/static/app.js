"use strict";

(() => {
  const $ = (id) => document.getElementById(id);
  const state = { jobs: new Map(), detailLoaded: new Set(), detailLoading: new Map(), deletedIds: new Set(), selected: null, source: "link", view: "text", file: null, submitting: false, connected: false, engineReady: null, lastHealth: 0, renderKey: "", config: null, timer: null, toastTimer: null };
  const statusLabels = { queued: "排队中", running: "提取中", done: "已完成", error: "未完成" };
  const modelLabels = { base: "Base · 更快", small: "Small · 均衡", medium: "Medium · 更准" };
  const activeJob = (job) => job && (job.status === "queued" || job.status === "running");
  const clean = (value) => typeof value === "string" ? value : value == null ? "" : String(value);
  const formatBytes = (bytes) => bytes >= 1024 ** 3 ? `${(bytes / 1024 ** 3).toFixed(1)} GB` : `${(bytes / 1024 ** 2).toFixed(1)} MB`;
  const formatTime = (seconds, fraction = false) => {
    const n = Math.max(0, Number(seconds) || 0), hours = Math.floor(n / 3600), minutes = Math.floor(n % 3600 / 60), secs = Math.floor(n % 60);
    return `${hours ? `${String(hours).padStart(2, "0")}:` : ""}${String(minutes).padStart(2, "0")}:${String(secs).padStart(2, "0")}${fraction ? `.${Math.floor((n % 1) * 10)}` : ""}`;
  };
  const formatDate = (value, full = false) => {
    if (value == null) return "";
    let raw = value;
    if (typeof value === "number" && value < 1e12) raw = value * 1000;
    const date = new Date(raw);
    if (Number.isNaN(date.getTime())) return "";
    return new Intl.DateTimeFormat("zh-CN", { month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", ...(full ? { year: "numeric" } : {}) }).format(date);
  };
  function toast(message) {
    clearTimeout(state.toastTimer);
    $("toast").textContent = message;
    $("toast").hidden = false;
    state.toastTimer = setTimeout(() => { $("toast").hidden = true; }, 3200);
  }
  async function api(path, options = {}) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 15000);
    let response;
    try {
      const headers = new Headers(options.headers || {});
      if (options.method && !["GET", "HEAD"].includes(options.method.toUpperCase())) headers.set("X-Local-App", "tinggao");
      response = await fetch(path, { ...options, headers, signal: controller.signal, cache: "no-store" });
    } finally { clearTimeout(timeout); }
    let data;
    try { data = await response.json(); } catch { data = {}; }
    if (!response.ok) {
      const detail = data.detail;
      throw new Error(typeof detail === "string" ? detail : clean(data.error || data.message) || `请求失败（${response.status}）`);
    }
    return data;
  }
  function setConnected(connected, engineReady) {
    state.connected = connected;
    if (typeof engineReady === "boolean") state.engineReady = engineReady;
    $("health-status").className = `health-status ${connected ? "connected" : "offline"}`;
    $("health-label").textContent = connected ? (state.engineReady === false ? "识别引擎待就绪" : "本地服务在线") : "等待重连";
    $("connection-banner").hidden = connected;
    updateSubmit();
    updateModelNote();
  }
  function updateSubmit() {
    const hasSource = state.source === "file" ? !!state.file : !!$("source").value.trim();
    $("submit-button").disabled = state.submitting || !state.connected || !hasSource;
    $("submit-label").textContent = state.submitting ? "正在提交…" : "开始提取文案";
  }
  function setSource(source) {
    state.source = source;
    for (const item of document.querySelectorAll("[data-source]")) {
      const selected = item.dataset.source === source;
      item.classList.toggle("active", selected);
      item.setAttribute("aria-selected", String(selected));
      item.tabIndex = selected ? 0 : -1;
    }
    $("link-panel").hidden = source !== "link";
    $("file-panel").hidden = source !== "file";
    $("form-error").hidden = true;
    updateSubmit();
  }
  function setView(view) {
    state.view = view;
    for (const item of document.querySelectorAll("[data-view]")) {
      const selected = item.dataset.view === view;
      item.classList.toggle("active", selected);
      item.setAttribute("aria-selected", String(selected));
      item.tabIndex = selected ? 0 : -1;
    }
    $("text-view").hidden = view !== "text";
    $("timeline-view").hidden = view !== "timeline";
  }
  function setFile(file) {
    if (!file) return;
    const limit = Number(state.config?.max_upload_mb) || 500;
    if (file.size > limit * 1024 * 1024) {
      state.file = null;
      $("file-title").textContent = "拖入文件，或点击选择";
      $("file-detail").textContent = "视频 / 音频 · MP4、MOV、MP3、WAV 等";
      $("drop-zone").classList.remove("has-file");
      showFormError(`文件为 ${formatBytes(file.size)}，超过 ${limit} MB 上限。请先缩小文件或选择其他文件。`);
      $("media-file").value = "";
      updateSubmit();
      return;
    }
    state.file = file;
    $("file-title").textContent = file.name;
    $("file-detail").textContent = `${formatBytes(file.size)} · 点击可重新选择`;
    $("drop-zone").classList.add("has-file");
    $("form-error").hidden = true;
    updateSubmit();
  }
  function showFormError(message) { $("form-error").textContent = message; $("form-error").hidden = false; }
  function jobTitle(job) { return clean(job.result?.title || job.title || job.source_label) || (job.source_kind === "file" ? "本地音视频" : "视频链接"); }
  function selectJob(id) {
    state.selected = id;
    state.renderKey = "";
    try { if (id) localStorage.setItem("tinggao.selected", id); else localStorage.removeItem("tinggao.selected"); } catch { /* Local storage is optional. */ }
    renderHistory();
    renderResult();
    ensureSelectedDetail().catch(() => setConnected(false));
  }
  async function loadJobDetail(id) {
    if (state.detailLoading.has(id)) return state.detailLoading.get(id);
    const pending = (async () => {
      const detail = await api(`/api/jobs/${encodeURIComponent(id)}`);
      if (!detail.id) throw new Error("未能读取任务详情");
      if (state.deletedIds.has(id) || !state.jobs.has(id)) return;
      state.jobs.set(id, { ...state.jobs.get(id), ...detail });
      if (detail.status === "done" || detail.status === "error") state.detailLoaded.add(id);
      renderHistory();
      renderResult();
    })();
    state.detailLoading.set(id, pending);
    try { await pending; } finally { state.detailLoading.delete(id); }
  }
  async function ensureSelectedDetail() {
    const job = state.jobs.get(state.selected);
    if (!job || activeJob(job) || state.detailLoaded.has(job.id)) return;
    await loadJobDetail(job.id);
  }
  function renderHistory() {
    const jobs = [...state.jobs.values()].sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
    $("history-count").textContent = `${jobs.length} 个任务`;
    const list = $("history-list");
    list.replaceChildren();
    if (!jobs.length) {
      const empty = document.createElement("p"); empty.className = "history-empty"; empty.textContent = "你的提取记录会显示在这里。"; list.append(empty); return;
    }
    for (const job of jobs) {
      const button = document.createElement("button"); button.type = "button"; button.className = `history-item${job.id === state.selected ? " active" : ""}`;
      button.setAttribute("aria-current", job.id === state.selected ? "true" : "false");
      button.title = jobTitle(job);
      const icon = document.createElement("span"); icon.className = "history-icon"; icon.textContent = job.source_kind === "file" ? "♫" : "↗"; icon.setAttribute("aria-hidden", "true");
      const copy = document.createElement("span"); copy.className = "history-copy";
      const title = document.createElement("span"); title.className = "history-title"; title.textContent = jobTitle(job);
      const time = document.createElement("span"); time.className = "history-time"; time.textContent = `${job.source_kind === "file" ? "本地文件" : "视频链接"} · ${formatDate(job.created_at)}`;
      const status = document.createElement("span"); status.className = `history-state ${job.status}`; status.textContent = statusLabels[job.status] || clean(job.status);
      copy.append(title, time); button.append(icon, copy, status); button.addEventListener("click", () => selectJob(job.id)); list.append(button);
    }
  }
  function renderResult() {
    const job = state.jobs.get(state.selected);
    $("empty-state").hidden = !!job;
    $("job-content").hidden = !job;
    if (!job) { $("result-badge").textContent = "等待内容"; $("result-badge").className = "result-badge"; state.renderKey = ""; return; }
    // Avoid replacing the transcript or changing scroll positions on unchanged polls.
    const key = `${state.detailLoaded.has(job.id)}:${JSON.stringify(job)}`;
    if (key === state.renderKey) return;
    state.renderKey = key;
    $("result-badge").textContent = statusLabels[job.status] || clean(job.status);
    $("result-badge").className = `result-badge ${job.status}`;
    $("job-title").textContent = jobTitle(job);
    const result = job.result || {};
    const detailPending = !activeJob(job) && !state.detailLoaded.has(job.id) && !job.result;
    const meta = [job.source_kind === "file" ? "本地文件" : clean(result.platform) || "视频链接"];
    if (Number(result.duration) > 0) meta.push(`时长 ${formatTime(result.duration)}`);
    if (result.method) meta.push(result.method === "subtitle" ? "来自现成字幕" : "本机语音转录");
    if (result.language) meta.push(`语言 ${clean(result.language)}`);
    $("job-meta").textContent = meta.join("  /  ");
    $("job-created").textContent = `创建于 ${formatDate(job.created_at, true)}`;
    $("delete-button").disabled = activeJob(job);
    $("delete-button").title = activeJob(job) ? "任务完成后可以删除" : "删除这个任务和提取结果";
    $("task-progress").hidden = !activeJob(job) && !detailPending;
    $("error-state").hidden = job.status !== "error" || detailPending;
    $("result-content").hidden = job.status !== "done" || detailPending;
    if (activeJob(job) || detailPending) {
      const raw = Number(job.progress) || 0;
      const progress = Math.max(0, Math.min(100, raw));
      $("task-message").textContent = detailPending ? "正在读取文案结果…" : clean(job.message) || (job.status === "queued" ? "任务正在排队，请稍候" : "正在处理音视频");
      $("task-percentage").textContent = `${Math.round(progress)}%`;
      $("task-fill").style.width = `${progress}%`;
      $("task-help").textContent = /下载|模型|download/i.test(clean(job.message)) ? "首次使用当前模型需要下载文件，请保持网络连接。完成下载后可重复使用。" : "任务在本机执行，关闭浏览器页面不影响已提交的任务。";
    }
    if (job.status === "error") $("task-error").textContent = clean(job.error || job.message) || "未能完成提取，请稍后重试。";
    if (job.status === "done" && !detailPending) {
      const text = clean(result.text).trim(), segments = Array.isArray(result.segments) ? result.segments : [];
      $("result-metadata").hidden = !result.title && !result.description;
      $("title-metadata").hidden = !result.title;
      $("result-title").textContent = clean(result.title);
      $("description-details").hidden = !result.description;
      $("result-description").textContent = clean(result.description);
      $("description-details").style.borderTop = result.title ? "" : "none";
      $("description-details").style.marginTop = result.title ? "" : "0";
      $("description-details").style.paddingTop = result.title ? "" : "0";
      const warnings = Array.isArray(result.warnings) ? result.warnings.filter(Boolean).map(clean) : [];
      $("warnings").hidden = !warnings.length;
      $("warnings").textContent = warnings.join("\n");
      $("text-view").textContent = text || "没有提取到可用的口播正文。页面标题和简介仍可在上方查看。";
      $("text-view").classList.toggle("no-text", !text);
      $("word-count").textContent = text ? `${text.replace(/\s/g, "").length.toLocaleString("zh-CN")} 字` : "暂无正文";
      $("copy-button").disabled = !text;
      $("copy-label").textContent = "复制正文";
      const timeline = $("timeline-view"); timeline.replaceChildren();
      if (!segments.length) { const empty = document.createElement("p"); empty.className = "timeline-empty"; empty.textContent = "当前结果没有分段时间信息，可切换到「文案正文」查看完整文字。"; timeline.append(empty); }
      for (const segment of segments) {
        const row = document.createElement("div"); row.className = "segment";
        const time = document.createElement("span"); time.className = "segment-time"; time.textContent = formatTime(segment.start, true); time.title = `${formatTime(segment.start, true)} → ${formatTime(segment.end, true)}`;
        const line = document.createElement("p"); line.className = "segment-text"; line.textContent = clean(segment.text); row.append(time, line); timeline.append(row);
      }
      for (const format of ["txt", "srt", "json"]) {
        const link = $(`export-${format}`); link.href = `/api/jobs/${encodeURIComponent(job.id)}/export?format=${format}`;
        link.classList.toggle("disabled", format === "srt" && !segments.length);
        link.setAttribute("aria-disabled", String(format === "srt" && !segments.length));
        link.tabIndex = format === "srt" && !segments.length ? -1 : 0;
      }
      setView(state.view);
    }
  }
  function upload(formData, endpoint) {
    return new Promise((resolve, reject) => {
      const request = new XMLHttpRequest(); request.open("POST", endpoint); request.responseType = "json"; request.setRequestHeader("X-Local-App", "tinggao");
      request.upload.addEventListener("progress", (event) => {
        if (!event.lengthComputable) return;
        const percent = Math.round(event.loaded / event.total * 100);
        $("upload-label").textContent = percent < 100 ? "正在上传到本机" : "文件已传送，正在创建任务…";
        $("upload-percentage").textContent = `${percent}%`; $("upload-fill").style.width = `${percent}%`;
      });
      request.addEventListener("load", () => {
        const response = request.response || {};
        if (request.status >= 200 && request.status < 300) resolve(response);
        else reject(new Error(typeof response.detail === "string" ? response.detail : clean(response.error || response.message) || `提交失败（${request.status}）`));
      });
      request.addEventListener("error", () => reject(new Error("无法连接本地服务，等待连接恢复后再试。")));
      request.addEventListener("abort", () => reject(new Error("上传已取消。")));
      request.send(formData);
    });
  }
  async function submit(event) {
    event.preventDefault();
    if (state.submitting || !state.connected) return;
    if (state.source === "link" && !$("source").value.trim()) { showFormError("请先粘贴视频链接或分享文字。"); $("source").focus(); return; }
    if (state.source === "file" && !state.file) { showFormError("请先选择一个本地视频或音频文件。"); return; }
    state.submitting = true; updateSubmit(); $("form-error").hidden = true;
    const formData = new FormData();
    for (const field of ["model", "language", "mode"]) formData.append(field, $(field).value);
    if (state.source === "file") formData.append("file", state.file);
    else { formData.append("source", $("source").value.trim()); if ($("cookies").files[0]) formData.append("cookies", $("cookies").files[0]); }
    const showUpload = state.source === "file" || !!$("cookies").files[0];
    $("upload-progress").hidden = !showUpload; $("upload-fill").style.width = "0%"; $("upload-percentage").textContent = "0%"; $("upload-label").textContent = "正在上传到本机";
    try {
      const job = await upload(formData, state.source === "file" ? "/api/jobs/upload" : "/api/jobs/link");
      if (!job.id) throw new Error("服务没有返回任务编号，请检查本地服务状态。");
      state.jobs.set(job.id, job); if (job.result) state.detailLoaded.add(job.id); selectJob(job.id); toast("任务已提交，正在本机处理");
      if (window.innerWidth <= 760) $("result-heading").scrollIntoView({ behavior: "smooth", block: "start" });
    } catch (error) { showFormError(error.message || "无法提交任务，请重试。"); }
    finally { state.submitting = false; $("upload-progress").hidden = true; updateSubmit(); }
  }
  async function copyText() {
    const text = clean(state.jobs.get(state.selected)?.result?.text).trim();
    if (!text) return;
    try {
      if (navigator.clipboard?.writeText) await navigator.clipboard.writeText(text);
      else {
        const input = document.createElement("textarea"); input.value = text; input.style.position = "fixed"; input.style.opacity = "0"; document.body.append(input); input.select();
        const copied = document.execCommand("copy"); input.remove(); if (!copied) throw new Error("clipboard unavailable");
      }
      $("copy-label").textContent = "已复制"; toast("正文已复制到剪贴板");
      setTimeout(() => { $("copy-label").textContent = "复制正文"; }, 2000);
    } catch { toast("暂时无法写入剪贴板，可选择正文复制，或下载 TXT。"); }
  }
  async function deleteJob() {
    const job = state.jobs.get(state.selected);
    if (!job || activeJob(job)) return;
    $("delete-button").disabled = true;
    try {
      await api(`/api/jobs/${encodeURIComponent(job.id)}`, { method: "DELETE" });
      state.deletedIds.add(job.id);
      state.detailLoaded.delete(job.id);
      state.jobs.delete(job.id);
      const next = [...state.jobs.values()].sort((a, b) => new Date(b.created_at) - new Date(a.created_at))[0];
      selectJob(next?.id || null); toast("记录已删除");
    } catch (error) { toast(error.message || "删除失败，请重试。"); $("delete-button").disabled = false; }
  }
  function updateModelNote() {
    const model = $("model").value, cached = state.config?.model_cache_ready?.[model];
    const duration = Number(state.config?.max_duration_minutes) || 120;
    $("model-note").textContent = state.engineReady === false ? "语音识别引擎尚未就绪，请完成首次安装。现成字幕仍可尝试提取；语音转录需安装依赖。" : cached ? `当前模型已缓存，语音转录将在本机进行。CPU 识别可能需要一些时间；支持最长 ${duration} 分钟的内容。` : `首次使用当前模型需联网下载，之后可重复使用。CPU 识别可能需要一些时间；支持最长 ${duration} 分钟的内容。`;
  }
  async function loadConfig() {
    try {
      state.config = await api("/api/config");
      const models = state.config.models;
      if (Array.isArray(models) && models.length) {
        const selected = $("model").value;
        $("model").replaceChildren();
        for (const entry of models) {
          const name = typeof entry === "string" ? entry : entry.id || entry.name || entry.value;
          if (!name) continue;
          const option = document.createElement("option"); option.value = name; option.textContent = modelLabels[name] || clean(entry.label || name); $("model").append(option);
        }
        if ([...$("model").options].some((option) => option.value === selected)) $("model").value = selected;
      }
      $("file-limit").textContent = `单个文件最大 ${Number(state.config.max_upload_mb) || 500} MB`;
      updateModelNote();
    } catch { /* The service may be starting. Retry configuration after reconnecting. */ }
  }
  async function poll() {
    try {
      const healthNeeded = !state.connected || Date.now() - state.lastHealth > 15000;
      if (healthNeeded) { const health = await api("/api/health"); state.lastHealth = Date.now(); setConnected(health.status === "ok", health.engine_ready); }
      const data = await api("/api/jobs");
      if (!Array.isArray(data.jobs)) throw new Error("任务列表格式不正确");
      const jobs = new Map(data.jobs.filter((job) => !state.deletedIds.has(job.id)).map((job) => [job.id, { ...state.jobs.get(job.id), ...job }]));
      // A newly submitted job can race an earlier list response; retain it until the next poll.
      for (const [id, oldJob] of state.jobs) if (!jobs.has(id) && activeJob(oldJob)) jobs.set(id, oldJob);
      const historyChanged = JSON.stringify([...jobs.values()].map((job) => [job.id, job.status, job.title, job.result?.title, job.created_at])) !== JSON.stringify([...state.jobs.values()].map((job) => [job.id, job.status, job.title, job.result?.title, job.created_at]));
      state.jobs = jobs;
      if (!state.selected || !jobs.has(state.selected)) {
        let saved = null; try { saved = localStorage.getItem("tinggao.selected"); } catch { /* optional */ }
        const newest = [...jobs.values()].sort((a, b) => new Date(b.created_at) - new Date(a.created_at))[0];
        selectJob(saved && jobs.has(saved) ? saved : newest?.id || null);
      } else { if (historyChanged) renderHistory(); renderResult(); }
      await ensureSelectedDetail();
      if (!state.connected) setConnected(true);
      if (!state.config) await loadConfig();
    } catch { setConnected(false); }
    finally { state.timer = setTimeout(poll, 2000); }
  }
  function arrowTabs(selector, callback) {
    const tabs = [...document.querySelectorAll(selector)];
    for (const tab of tabs) tab.addEventListener("keydown", (event) => {
      if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return;
      event.preventDefault(); const current = tabs.indexOf(tab);
      const index = event.key === "Home" ? 0 : event.key === "End" ? tabs.length - 1 : (current + (event.key === "ArrowRight" ? 1 : -1) + tabs.length) % tabs.length;
      callback(tabs[index]); tabs[index].focus();
    });
  }
  for (const button of document.querySelectorAll("[data-source]")) button.addEventListener("click", () => setSource(button.dataset.source));
  for (const button of document.querySelectorAll("[data-view]")) button.addEventListener("click", () => setView(button.dataset.view));
  arrowTabs("[data-source]", (tab) => setSource(tab.dataset.source));
  arrowTabs("[data-view]", (tab) => setView(tab.dataset.view));
  $("source").addEventListener("input", updateSubmit);
  $("source").addEventListener("keydown", (event) => { if ((event.ctrlKey || event.metaKey) && event.key === "Enter") { event.preventDefault(); $("job-form").requestSubmit(); } });
  $("media-file").addEventListener("change", () => setFile($("media-file").files[0]));
  $("drop-zone").addEventListener("keydown", (event) => { if (["Enter", " "].includes(event.key)) { event.preventDefault(); $("media-file").click(); } });
  for (const eventName of ["dragenter", "dragover"]) $("drop-zone").addEventListener(eventName, (event) => { event.preventDefault(); $("drop-zone").classList.add("dragover"); });
  for (const eventName of ["dragleave", "drop"]) $("drop-zone").addEventListener(eventName, (event) => { event.preventDefault(); $("drop-zone").classList.remove("dragover"); });
  $("drop-zone").addEventListener("drop", (event) => { if (event.dataTransfer?.files[0]) setFile(event.dataTransfer.files[0]); });
  $("job-form").addEventListener("submit", submit);
  $("copy-button").addEventListener("click", copyText);
  $("delete-button").addEventListener("click", deleteJob);
  $("model").addEventListener("change", updateModelNote);
  window.addEventListener("online", () => { state.lastHealth = 0; });
  setSource("link"); setView("text"); updateSubmit(); poll();
})();
