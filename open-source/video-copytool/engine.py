"""Public-link subtitles and local CPU speech recognition.

Network parsing is supplied by yt-dlp's named platform extractors. There is no
generic webpage fallback, no captcha bypass, and no title/description-to-speech
fallback. Dependencies are lazy so URL validation works before installation.
"""
from __future__ import annotations

import gc
import html
import json
import math
import os
import re
import threading
from pathlib import Path
from typing import Callable
from urllib.error import HTTPError, URLError
from urllib.parse import parse_qs, urljoin, urlsplit, urlunsplit
from urllib.request import HTTPRedirectHandler, Request, build_opener

MAX_DURATION = 2 * 60 * 60
MAX_SUBTITLE_BYTES = 8 * 1024 * 1024
MAX_DOWNLOAD_BYTES = 2 * 1024 * 1024 * 1024
_HOSTS = {
    "douyin.com": "抖音", "www.douyin.com": "抖音", "v.douyin.com": "抖音",
    "iesdouyin.com": "抖音", "www.iesdouyin.com": "抖音",
    "xiaohongshu.com": "小红书", "www.xiaohongshu.com": "小红书",
    "m.xiaohongshu.com": "小红书", "xhslink.com": "小红书", "www.xhslink.com": "小红书",
    "bilibili.com": "B站", "www.bilibili.com": "B站", "m.bilibili.com": "B站",
    "b23.tv": "B站", "www.b23.tv": "B站",
}
_SHORT_HOSTS = {"v.douyin.com", "xhslink.com", "www.xhslink.com", "b23.tv", "www.b23.tv"}
_EXTRACTORS = {"抖音": "Douyin", "小红书": "XiaoHongShu", "B站": "BiliBili"}
_LINK_RE = re.compile(r"https?://[^\s<>\"'，。！？、；：”“‘’（）【】「」《》\u4e00-\u9fff]+", re.I)
_CLOCK_RE = re.compile(r"(?:(\d+):)?(\d{1,2}):(\d{2})[,.](\d{1,3})")
_TIMING_RE = re.compile(r"^\s*((?:\d+:)?\d{1,2}:\d{2}[,.]\d{1,3})\s*-->\s*((?:\d+:)?\d{1,2}:\d{2}[,.]\d{1,3})(?:\s+.*)?$")
_MODEL_LOCK = threading.Lock()
_MODEL_KEY = None
_MODEL = None
_CONVERTER = None
Report = Callable[[float, str], None]


class EngineError(ValueError):
    """Safe Chinese message that can be shown directly in the local UI."""


def _emit(report: Report, percent: float, message: str) -> None:
    report(max(0.0, min(100.0, percent)), message)


def _safe_source_url(url: str) -> tuple[str, str]:
    if not isinstance(url, str) or len(url) > 8192 or re.search(r"[\x00-\x20\\]", url):
        raise EngineError("链接格式无效，请重新复制平台的分享链接。")
    try:
        parsed = urlsplit(url)
        host = (parsed.hostname or "").lower()
        port = parsed.port
    except ValueError:
        raise EngineError("链接格式无效，请重新复制平台的分享链接。") from None
    if parsed.scheme.lower() not in {"http", "https"} or host not in _HOSTS:
        raise EngineError("只支持抖音、小红书和 B站的官方视频链接。")
    if parsed.username is not None or parsed.password is not None or port not in {None, 80, 443}:
        raise EngineError("不接受带账号密码或非标准端口的链接。")
    # Upgrade to HTTPS and remove the fragment; leave the original query intact.
    # In particular, Xiaohongshu xsec_token must reach the page extractor.
    return urlunsplit(("https", host, parsed.path or "/", parsed.query, "")), _HOSTS[host]


def _normalize_video_url(url: str, allow_short: bool = True) -> str:
    url, platform = _safe_source_url(url)
    parsed = urlsplit(url)
    host, path = parsed.hostname, parsed.path
    query = parse_qs(parsed.query, keep_blank_values=True)
    if host in _SHORT_HOSTS and allow_short:
        if not path.strip("/"):
            raise EngineError("分享短链接缺少视频编号，请复制完整链接。")
        return url
    if platform == "抖音":
        match = re.fullmatch(r"/(?:video|share/video)/(\d+)/?", path)
        video_id = match.group(1) if match else None
        if not video_id and path in {"/", "/share/video/"}:
            video_id = next((query[k][0] for k in ("modal_id", "aweme_id", "vid") if query.get(k)), None)
        if not video_id or not re.fullmatch(r"\d+", video_id):
            raise EngineError("请提供抖音单条视频链接；暂不支持直播、图文和用户主页。")
        return f"https://www.douyin.com/video/{video_id}"
    if platform == "小红书":
        match = re.fullmatch(r"/(?:explore|discovery/item)/([0-9a-fA-F]+)/?", path)
        if not match:
            raise EngineError("请提供小红书单条笔记链接；仅视频笔记可以提取口播。")
        return urlunsplit(("https", "www.xiaohongshu.com", f"/explore/{match.group(1)}", parsed.query, ""))
    match = re.fullmatch(r"/video/((?:BV[0-9A-Za-z]+)|(?:av\d+))/?", path, re.I)
    video_id = match.group(1) if match else None
    if not video_id and path.startswith("/festival/"):
        video_id = (query.get("bvid") or [None])[0]
        if not video_id or not re.fullmatch(r"BV[0-9A-Za-z]+", video_id, re.I):
            video_id = None
    if not video_id:
        raise EngineError("请提供 B站单条 BV 或 av 视频链接；暂不支持直播、番剧和列表。")
    # Fix recognized mixed-case prefixes without changing the case-sensitive BV ID.
    video_id = ("BV" if video_id[:2].lower() == "bv" else "av") + video_id[2:]
    page = (query.get("p") or ["1"])[0]
    if not page.isdecimal() or not 1 <= int(page) <= 10000:
        raise EngineError("B站分 P 参数无效，请重新复制该分 P 的链接。")
    # Explicit p=1 avoids silently downloading the whole anthology.
    return f"https://www.bilibili.com/video/{video_id}/?p={int(page)}"


def validate_source(source: str) -> str:
    """Extract the first supported video URL from pasted share text (no I/O)."""
    if not isinstance(source, str) or not source.strip():
        raise EngineError("请粘贴视频链接或平台的分享文字。")
    if len(source) > 20000:
        raise EngineError("分享文字过长，请只粘贴一条视频的分享内容。")
    first_platform_error = None
    for match in _LINK_RE.finditer(source.replace("&amp;", "&")):
        candidate = match.group(0).rstrip(".,;!?)］]}>")
        try:
            _, platform = _safe_source_url(candidate)
        except EngineError:
            continue
        try:
            return _normalize_video_url(candidate)
        except EngineError as exc:
            if first_platform_error is None:
                first_platform_error = exc
    if first_platform_error:
        raise first_platform_error
    raise EngineError("未找到受支持的视频链接，请复制抖音、小红书或 B站的完整分享链接。")


class _NoRedirect(HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        return None


def _resolve_short_url(url: str, report: Report) -> str:
    """Follow at most six redirects, validating the platform host before each hop."""
    original_platform = _safe_source_url(url)[1]
    if urlsplit(url).hostname not in _SHORT_HOSTS:
        return _normalize_video_url(url, allow_short=False)
    opener = build_opener(_NoRedirect())
    seen = set()
    for hop in range(7):
        url, platform = _safe_source_url(url)
        if platform != original_platform:
            raise EngineError("分享链接跳转到了其他平台，已停止解析。")
        if url in seen:
            raise EngineError("分享链接发生循环跳转，请从平台重新复制链接。")
        seen.add(url)
        if urlsplit(url).hostname not in _SHORT_HOSTS:
            return _normalize_video_url(url, allow_short=False)
        if hop == 6:
            break
        _emit(report, 3 + hop, "正在展开平台分享短链接…")
        request = Request(url, headers={"User-Agent": "Mozilla/5.0", "Range": "bytes=0-4095"})
        try:
            with opener.open(request, timeout=20) as response:
                final_url = response.geturl()
                # Some short URLs return a web page requiring JavaScript. Do not
                # feed those pages to a generic extractor or follow arbitrary JS.
                if final_url == url:
                    raise EngineError("该短链接没有返回视频跳转地址，请在浏览器打开后复制视频长链接。")
                url = final_url
        except HTTPError as exc:
            if exc.code in {301, 302, 303, 307, 308}:
                location = exc.headers.get("Location")
                exc.close()
                if not location:
                    raise EngineError("分享链接的跳转地址为空，请重新复制视频链接。") from None
                url = urljoin(url, location)
                # Validation happens now, before any request to the next host.
                _safe_source_url(url)
                continue
            exc.close()
            raise _friendly_error(exc, "分享短链接解析") from None
        except (URLError, TimeoutError, OSError) as exc:
            raise _friendly_error(exc, "分享短链接解析") from None
    raise EngineError("分享链接跳转次数过多，请复制浏览器地址栏中的视频长链接。")


def _friendly_error(exc: Exception, stage: str = "视频解析") -> EngineError:
    """Classify raw errors without copying URLs, tokens, cookies or paths into UI."""
    if isinstance(exc, EngineError):
        return exc
    raw = str(exc).lower()
    if any(s in raw for s in ("fresh cookies", "cookie", "login", "log in", "not logged")):
        return EngineError(f"{stage}需要有效的平台 Cookie。请导入 Netscape 格式的 cookies.txt 后重试；过期 Cookie 需要重新导出。")
    if any(s in raw for s in ("captcha", "verify", "verification", "403", "412", "429", "risk", "风控", "验证", "352")):
        return EngineError(f"{stage}被平台的验证、访问频率或权限限制拦截。请在浏览器确认视频可播放，更新 Cookie 并稍后重试，也可上传本地视频。")
    if any(s in raw for s in ("404", "not found", "removed", "unavailable", "deleted", "private", "no longer available")):
        return EngineError(f"{stage}失败：视频可能已删除、设为私密或当前账号无权访问。请在浏览器确认链接可播放。")
    if any(s in raw for s in ("ssl", "certificate")):
        return EngineError(f"{stage}失败：网络证书校验未通过，请检查电脑时间和网络代理的证书设置。")
    if any(s in raw for s in ("timed out", "timeout", "connection", "network", "resolve", "getaddrinfo", "dns", "proxy", "unreachable")):
        return EngineError(f"{stage}失败：网络连接超时或不可达。请检查网络、代理和防火墙后重试。")
    if any(s in raw for s in ("no space", "disk full", "enospc", "not enough space", "磁盘空间")):
        return EngineError(f"{stage}失败：磁盘可用空间不足，请清理空间后重试。")
    if isinstance(exc, PermissionError) or "permission denied" in raw:
        return EngineError(f"{stage}失败：文件夹或文件不可读写，请检查权限或换一个目录。")
    if any(s in raw for s in ("ffmpeg", "m3u8", "unsupported protocol")):
        return EngineError("当前视频只有需要外部 FFmpeg 的媒体格式，内置解码方式无法直接下载。请下载视频后使用本地文件转写。")
    if any(s in raw for s in ("no video formats", "requested format", "no formats", "no video", "image", "图文")):
        return EngineError("未取得含音轨的视频或音频。该内容可能是图文笔记，或平台没有开放可下载的音轨；请上传本地视频。")
    if any(s in raw for s in ("unable to extract", "unsupported url", "initial state", "json", "keyerror")):
        return EngineError(f"{stage}失败：当前平台页面未被解析器正确识别。请更新 yt-dlp 后重试，或使用本地视频转写。")
    return EngineError(f"{stage}失败，解析器无法完成该步骤。请更新依赖后重试，或使用本地视频转写。")


class _QuietLogger:
    # yt-dlp messages may contain signed media URLs or Cookie file contents.
    # Never forward them to the frontend, console or persisted logs.
    def debug(self, message):
        pass
    def info(self, message):
        pass
    def warning(self, message):
        pass
    def error(self, message):
        pass


def _settings(settings: dict) -> dict:
    selected = dict(settings or {})
    selected.setdefault("model", "base")
    selected.setdefault("language", "zh")
    selected.setdefault("mode", "auto")
    if selected["model"] not in {"base", "small", "medium"}:
        raise EngineError("模型设置无效，请选择 base、small 或 medium。")
    if selected["language"] not in {"zh", "auto", "en", "ja"}:
        raise EngineError("语言设置无效，请选择中文、自动检测、英语或日语。")
    if selected["mode"] not in {"auto", "asr"}:
        raise EngineError("提取模式无效，请选择优先字幕或强制语音识别。")
    selected["model_cache"] = Path(selected.get("model_cache") or Path(__file__).parent / "data" / "models")
    cookie = selected.get("cookie_path")
    if cookie:
        cookie = Path(cookie)
        if not cookie.is_file():
            raise EngineError("Cookie 文件不存在，请重新选择 cookies.txt。")
        try:
            if cookie.stat().st_size > 5 * 1024 * 1024:
                raise EngineError("Cookie 文件过大，请选择正常导出的 Netscape 格式 cookies.txt。")
            first = cookie.read_text(encoding="utf-8-sig").lstrip()
        except (OSError, UnicodeError) as exc:
            raise EngineError("无法读取 Cookie 文件，请选择 UTF-8 编码的 Netscape 格式 cookies.txt。") from None
        if not first.startswith(("# Netscape HTTP Cookie File", "# HTTP Cookie File")):
            raise EngineError("Cookie 文件格式无效。需要 Netscape cookies.txt，不能使用复制的 Cookie 请求头。")
        selected["cookie_path"] = cookie
    return selected


def _number(value, default=None):
    try:
        converted = float(value)
        return converted if math.isfinite(converted) else default
    except (TypeError, ValueError, OverflowError):
        return default


def _duration_limit(duration) -> float | None:
    duration = _number(duration)
    if duration is not None and duration > MAX_DURATION:
        raise EngineError("单条视频最长支持 2 小时，请先剪辑或选择较短的分 P。")
    return duration if duration is not None and duration >= 0 else None


def _clean_text(text: str) -> str:
    if text is None:
        return ""
    text = re.sub(r"<[^>]+>", "", str(text))
    text = html.unescape(text).replace("\ufeff", "").replace("\u200b", "")
    text = re.sub(r"\{\\[^}]+\}", "", text)
    return re.sub(r"\s+", " ", text).strip()


def _timestamp(raw: str) -> float:
    match = _CLOCK_RE.fullmatch(raw.strip())
    if not match:
        raise ValueError("invalid subtitle timestamp")
    hours, minutes, seconds, decimal = match.groups()
    if int(minutes) >= 60 or int(seconds) >= 60:
        raise ValueError("invalid subtitle timestamp")
    return int(hours or 0) * 3600 + int(minutes) * 60 + int(seconds) + int(decimal.ljust(3, "0")) / 1000


def _parse_subtitles(data: str | bytes, extension: str) -> list[dict]:
    """Parse actual SRT/VTT/JSON captions, never comments/danmaku XML."""
    if isinstance(data, bytes):
        data = data.decode("utf-8-sig", errors="replace")
    if not isinstance(data, str) or len(data.encode("utf-8")) > MAX_SUBTITLE_BYTES:
        return []
    extension = extension.lower().lstrip(".")
    cues = []
    if extension in {"json", "json3"}:
        try:
            payload = json.loads(data)
        except (ValueError, TypeError):
            return []
        if isinstance(payload, dict) and isinstance(payload.get("body"), list):
            cues = [(row.get("from"), row.get("to"), row.get("content", ""))
                    for row in payload["body"] if isinstance(row, dict)]
        elif isinstance(payload, dict) and isinstance(payload.get("events"), list):
            for event in payload["events"]:
                if not isinstance(event, dict):
                    continue
                start, length = _number(event.get("tStartMs")), _number(event.get("dDurationMs"))
                if start is None or length is None:
                    continue
                content = "".join(str(s.get("utf8", "")) for s in event.get("segs", []) if isinstance(s, dict))
                cues.append((start / 1000, (start + length) / 1000, content))
        elif isinstance(payload, list):
            cues = [(row.get("start"), row.get("end"), row.get("text", ""))
                    for row in payload if isinstance(row, dict)]
    elif extension in {"srt", "vtt"}:
        lines = data.replace("\r\n", "\n").replace("\r", "\n").split("\n")
        i = 0
        while i < len(lines):
            timing = _TIMING_RE.match(lines[i])
            if not timing:
                i += 1
                continue
            try:
                start, end = (_timestamp(value) for value in timing.groups())
            except ValueError:
                i += 1
                continue
            i += 1
            content = []
            while i < len(lines) and lines[i].strip() and not _TIMING_RE.match(lines[i]):
                content.append(lines[i])
                i += 1
            cues.append((start, end, " ".join(content)))
    result = []
    for start, end, text in cues:
        start, end = _number(start), _number(end)
        text = _clean_text(text)
        if start is None or end is None or start < 0 or end <= start or not text:
            continue
        if end > MAX_DURATION + 1:
            continue
        cue = {"start": round(start, 3), "end": round(end, 3), "text": text}
        # Rolling WebVTT captions sometimes repeat a line over overlapping cues.
        if result and result[-1]["text"] == text and start <= result[-1]["end"]:
            result[-1]["end"] = max(result[-1]["end"], cue["end"])
        else:
            result.append(cue)
    return sorted(result, key=lambda cue: (cue["start"], cue["end"]))


def _language_code(language: str) -> str:
    language = language.lower().replace("_", "-")
    if language.startswith("ai-"):
        language = language[3:]
    return language.split("-")[0]


def _subtitle_candidates(info: dict, language: str):
    candidates = []
    for group, automatic in (("subtitles", False), ("automatic_captions", True)):
        tracks = info.get(group) or {}
        if not isinstance(tracks, dict):
            continue
        for name, entries in tracks.items():
            code = _language_code(str(name))
            if "danmaku" in str(name).lower() or "弹幕" in str(name):
                continue
            if language != "auto" and code != language:
                continue
            for entry in entries or []:
                if not isinstance(entry, dict):
                    continue
                extension = str(entry.get("ext", "")).lower()
                if extension not in {"srt", "vtt", "json", "json3"}:
                    continue
                if any(word in str(entry.get("name", "")).lower() for word in ("danmaku", "弹幕")):
                    continue
                rank = (automatic, 0 if code == "zh" else 1 if code == "en" else 2,
                        {"srt": 0, "vtt": 1, "json": 2, "json3": 3}[extension])
                candidates.append((rank, code, automatic or str(name).lower().startswith("ai-"), entry))
    return sorted(candidates, key=lambda item: item[0])


def _get_subtitle(ydl, info: dict, language: str, report: Report):
    failures = 0
    for _, code, automatic, entry in _subtitle_candidates(info, language):
        _emit(report, 16, "发现平台字幕，正在读取…")
        try:
            data = entry.get("data")
            if data is None and entry.get("url"):
                from yt_dlp.networking import Request as YtdlpRequest
                url = str(entry["url"])
                if url.startswith("//"):
                    url = "https:" + url
                parsed = urlsplit(url)
                if parsed.scheme not in {"https", "http"} or parsed.username or parsed.password:
                    raise EngineError("字幕地址无效。")
                with ydl.urlopen(YtdlpRequest(url, headers=info.get("http_headers") or {})) as response:
                    data = response.read(MAX_SUBTITLE_BYTES + 1)
                if len(data) > MAX_SUBTITLE_BYTES:
                    raise EngineError("字幕文件过大。")
            segments = _parse_subtitles(data or "", str(entry["ext"]))
            if segments:
                warnings = ["此文案来自平台提供的自动字幕，请核对识别错误。"] if automatic or str(entry.get("name", "")).lower().startswith("ai") else []
                return segments, code, warnings
            failures += 1
        except Exception:
            # Optional subtitle failures must still allow recognition of audio.
            failures += 1
    warnings = ["平台字幕读取失败或格式无法识别，已改用本地语音识别。"] if failures else []
    return [], None, warnings


def _simplify_segments(segments: list[dict], language: str | None) -> list[dict]:
    global _CONVERTER
    if _language_code(language or "") != "zh":
        return segments
    try:
        if _CONVERTER is None:
            from opencc import OpenCC
            _CONVERTER = OpenCC("t2s")
        return [dict(segment, text=_CONVERTER.convert(segment["text"])) for segment in segments]
    except ImportError:
        raise EngineError("缺少中文简繁转换依赖，请重新运行安装脚本安装 opencc-python-reimplemented。") from None


def _result(title, platform, source_url, duration, method, segments, description, language, warnings):
    segments = _simplify_segments(segments, language)
    return {"title": str(title or "未命名视频"), "platform": platform, "source_url": source_url,
            "duration": duration, "method": method, "text": "\n".join(s["text"] for s in segments),
            "segments": segments, "description": str(description or ""), "language": language,
            "warnings": list(warnings)}


def _download_progress(report: Report):
    def hook(status):
        downloaded = status.get("downloaded_bytes") or 0
        if downloaded > MAX_DOWNLOAD_BYTES:
            raise EngineError("媒体下载超过 2 GB，请使用较短的视频或上传本地文件。")
        if status.get("status") == "downloading":
            total = status.get("total_bytes") or status.get("total_bytes_estimate") or 0
            progress = min(1.0, downloaded / total) if total else 0
            _emit(report, 20 + progress * 20, "正在下载音轨供本地识别…" if total else "正在下载媒体，大小暂未知…")
        elif status.get("status") == "finished":
            _emit(report, 41, "媒体下载完成，准备解码音轨…")
    return hook


def extract_link(source: str, workdir: Path, settings: dict, report: Report) -> dict:
    """Extract a public platform video. The caller owns and cleans up workdir."""
    settings = _settings(settings)
    url = _resolve_short_url(validate_source(source), report)
    platform = _safe_source_url(url)[1]
    workdir = Path(workdir)
    try:
        workdir.mkdir(parents=True, exist_ok=True)
    except OSError as exc:
        raise _friendly_error(exc, "创建临时文件夹") from None
    try:
        from yt_dlp import YoutubeDL
    except ImportError:
        raise EngineError("缺少视频解析依赖，请重新运行安装脚本安装 yt-dlp。") from None
    options = {
        "quiet": True, "no_warnings": True, "logger": _QuietLogger(), "noplaylist": True,
        "playlist_items": "1", "socket_timeout": 25, "retries": 2, "fragment_retries": 2,
        "extractor_retries": 2, "format": "bestaudio/best", "fixup": "never",
        "postprocessors": [], "hls_prefer_native": True, "concurrent_fragment_downloads": 1,
        "outtmpl": str(workdir / "media.%(ext)s"), "progress_hooks": [_download_progress(report)],
        # InfoExtractor.extract_subtitles / extract_automatic_captions guard the
        # actual caption request behind these flags, even with download=False.
        "writesubtitles": settings["mode"] == "auto", "writeautomaticsub": settings["mode"] == "auto",
        "subtitleslangs": ["all", "-danmaku"], "writeinfojson": False,
        "cachedir": False, "max_filesize": MAX_DOWNLOAD_BYTES,
    }
    if settings.get("cookie_path"):
        options["cookiefile"] = str(settings["cookie_path"])
    _emit(report, 10, f"正在读取{platform}视频信息…")
    try:
        with YoutubeDL(options) as ydl:
            info = ydl.extract_info(url, download=False, ie_key=_EXTRACTORS[platform])
            if not isinstance(info, dict):
                raise EngineError("平台没有返回有效视频信息，请确认链接可以播放。")
            if info.get("_type") in {"playlist", "multi_video"}:
                raise EngineError("该链接返回了视频集合，请打开具体分 P 后复制该视频链接。")
            if info.get("is_live") or info.get("live_status") in {"is_live", "is_upcoming"}:
                raise EngineError("暂不支持直播，请使用已发布的视频或本地文件。")
            duration = _duration_limit(info.get("duration"))
            if duration is None:
                format_durations = [_number(f.get("duration")) for f in info.get("formats", []) if isinstance(f, dict)]
                duration = _duration_limit(max((v for v in format_durations if v is not None), default=0)) or None
            warnings = []
            if settings["mode"] == "auto":
                segments, language, warnings = _get_subtitle(ydl, info, settings["language"], report)
                if segments:
                    _emit(report, 100, "平台字幕提取完成。")
                    return _result(info.get("title"), platform, url, duration or max(s["end"] for s in segments),
                                   "subtitle", segments, info.get("description"), language, warnings)
            if not info.get("formats") and not info.get("url"):
                raise EngineError("该内容没有可提取的音视频，可能是图文笔记；简介不能作为口播文案。")
            # Metadata has been read. Disable yt-dlp subtitle output for the
            # media pass and clear its previous subtitle selection (including XML).
            ydl.params["writesubtitles"] = False
            ydl.params["writeautomaticsub"] = False
            info.pop("requested_subtitles", None)
            _emit(report, 20, "未使用平台字幕，准备下载音轨…")
            downloaded = ydl.process_ie_result(info, download=True)
            paths = [Path(row["filepath"]) for row in (downloaded or {}).get("requested_downloads", []) if row.get("filepath")]
            if not paths:
                prepared = Path(ydl.prepare_filename(downloaded or info))
                if prepared.is_file():
                    paths = [prepared]
            if not paths:
                paths = [p for p in workdir.glob("media.*") if p.is_file() and p.suffix not in {".part", ".ytdl", ".json"}]
            if not paths or not paths[0].is_file():
                raise EngineError("未取得可用媒体文件，文件可能超出大小限制或平台下载失败。")
            media = paths[0]
    except Exception as exc:
        raise _friendly_error(exc, f"{platform}视频解析/下载") from None
    recognition = _transcribe(media, settings, report, start_percent=44)
    recognition.update({"title": str(info.get("title") or "未命名视频"), "platform": platform,
                        "source_url": url, "description": str(info.get("description") or "")})
    recognition["warnings"] = warnings + recognition["warnings"]
    return recognition


def _probe_media(path: Path) -> float | None:
    try:
        import av
    except ImportError:
        raise EngineError("缺少音视频解码依赖，请重新运行安装脚本安装 faster-whisper 和 av。") from None
    try:
        with av.open(str(path)) as container:
            if not container.streams.audio:
                raise EngineError("该文件没有音轨，请选择带声音的视频或音频。")
            if container.duration is not None:
                return _duration_limit(container.duration / av.time_base)
            stream = container.streams.audio[0]
            if stream.duration is not None and stream.time_base is not None:
                return _duration_limit(float(stream.duration * stream.time_base))
            return None
    except EngineError:
        raise
    except Exception:
        raise EngineError("无法解码该媒体文件，文件可能损坏或格式不支持。请尝试 MP4、MP3、M4A 或 WAV。") from None


def _is_memory_error(exc: Exception) -> bool:
    # CTranslate2 / MKL may report allocation failures as RuntimeError rather
    # than Python's MemoryError, especially when Windows commit is exhausted.
    return isinstance(exc, MemoryError) or any(
        marker in str(exc).lower()
        for marker in ("mkl_malloc", "out of memory", "bad_alloc", "allocate memory")
    )


def _load_model(settings: dict, report: Report, start_percent: float):
    global _MODEL_KEY, _MODEL
    # Prepacking all model weights duplicates buffers at load time on the
    # Windows MKL backend. Trading a little speed for memory lets local
    # transcription coexist with other desktop apps.
    if os.name == "nt":
        os.environ.setdefault("CT2_PACKED_GEMM", "0")
    try:
        from faster_whisper import WhisperModel
        from faster_whisper.utils import download_model
    except ImportError:
        raise EngineError("缺少语音识别依赖，请重新运行安装脚本安装 faster-whisper。") from None
    cache = settings["model_cache"]
    threads = max(1, min(4, (os.cpu_count() or 2) // 2))
    key = (settings["model"], str(cache.resolve()), threads)
    if key == _MODEL_KEY and _MODEL is not None:
        _emit(report, start_percent, "正在使用已加载的本地语音模型…")
        return _MODEL
    try:
        cache.mkdir(parents=True, exist_ok=True)
        try:
            model_path = download_model(settings["model"], cache_dir=str(cache), local_files_only=True)
            if not (Path(model_path) / "model.bin").is_file():
                raise FileNotFoundError("model not cached")
        except Exception:
            _emit(report, start_percent, f"首次使用 {settings['model']} 模型，正在下载到本机；完成后可以离线识别，请耐心等待…")
            try:
                model_path = download_model(settings["model"], cache_dir=str(cache))
            except Exception as exc:
                raw = str(exc).lower()
                if "no space" in raw or isinstance(exc, PermissionError):
                    raise _friendly_error(exc, "下载语音模型") from None
                raise EngineError("语音模型下载失败。首次识别需要连接 Hugging Face，请检查网络或代理后重试；已有完整缓存时可离线使用。") from None
        _emit(report, start_percent + 2, f"正在加载 {settings['model']} 模型（CPU / INT8）…")
        _MODEL = None
        _MODEL_KEY = None
        gc.collect()
        _MODEL = WhisperModel(str(model_path), device="cpu", compute_type="int8",
                              cpu_threads=threads, num_workers=1, local_files_only=True)
        _MODEL_KEY = key
        return _MODEL
    except EngineError:
        raise
    except Exception as exc:
        if _is_memory_error(exc):
            raise EngineError("系统可分配内存不足，无法加载语音模型。请选择 Base 模型，或关闭不需要的应用后重试。") from None
        if isinstance(exc, (OSError, PermissionError)):
            raise _friendly_error(exc, "加载语音模型") from None
        raise EngineError("本地语音模型加载失败。请检查依赖和内存；内存不足时选择 base 模型。") from None


def _transcribe(path: Path, settings: dict, report: Report, start_percent: float = 3) -> dict:
    path = Path(path)
    if not path.is_file():
        raise EngineError("媒体文件不存在，请重新选择文件。")
    _emit(report, start_percent, "正在检查媒体音轨和时长…")
    duration = _probe_media(path)
    if _MODEL_LOCK.locked():
        _emit(report, start_percent, "正在等待上一条语音识别任务完成…")
    with _MODEL_LOCK:
        model = _load_model(settings, report, start_percent + 2)
        language = None if settings["language"] == "auto" else settings["language"]
        asr_start = max(48, start_percent + 8)
        _emit(report, asr_start, "正在本地识别语音，CPU 识别可能需要数分钟…")
        try:
            iterator, info = model.transcribe(str(path), language=language, task="transcribe",
                beam_size=5, vad_filter=True, vad_parameters={"min_silence_duration_ms": 500},
                condition_on_previous_text=False, word_timestamps=False)
            duration = _duration_limit(info.duration) or duration
            segments = []
            for segment in iterator:
                text = _clean_text(segment.text)
                if text:
                    segments.append({"start": round(float(segment.start), 3),
                                     "end": round(float(segment.end), 3), "text": text})
                fraction = min(1.0, float(segment.end) / duration) if duration else 0
                _emit(report, asr_start + (96 - asr_start) * fraction,
                      f"正在识别：已处理 {int(segment.end // 60)} 分 {int(segment.end % 60)} 秒…")
        except EngineError:
            raise
        except Exception as exc:
            if _is_memory_error(exc):
                raise EngineError("系统可分配内存不足，无法完成语音识别。请选择 Base 模型，或关闭不需要的应用后重试。") from None
            raise EngineError("语音识别失败，可能是文件解码或模型运行出错。请尝试其他媒体文件或选择 base 模型。") from None
    if not segments:
        raise EngineError("没有识别到清晰语音。该视频可能只有音乐、静音，或人声过小。")
    warnings = ["文案由本地语音识别生成，人名、数字和专有名词可能有误，请核对。"]
    _emit(report, 100, "本地语音识别完成。")
    original_name = str(settings.get("original_filename") or path.name).replace("\\", "/").rsplit("/", 1)[-1]
    return _result(Path(original_name).stem, "本地文件", "", duration or max(s["end"] for s in segments), "asr", segments,
                   "", getattr(info, "language", language or "auto"), warnings)


def transcribe_file(path: Path, settings: dict, report: Report) -> dict:
    """Transcribe a local audio/video file; decoding uses PyAV's bundled FFmpeg."""
    return _transcribe(Path(path), _settings(settings), report)
