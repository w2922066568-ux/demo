"""听稿: loopback-only local transcription workbench."""
from __future__ import annotations

import argparse
import asyncio
import importlib.util
import json
import re
import shutil
import sqlite3
import threading
import time
import uuid
import webbrowser
from concurrent.futures import ThreadPoolExecutor
from contextlib import asynccontextmanager
from datetime import datetime, timezone
from pathlib import Path
from urllib.parse import urlsplit

from fastapi import FastAPI, File, Form, HTTPException, Request, UploadFile
from fastapi.responses import FileResponse, JSONResponse, Response
from fastapi.staticfiles import StaticFiles

ROOT = Path(__file__).resolve().parent
DATA = ROOT / "data"
MODELS = ROOT / "models"
MAX_UPLOAD = 500 * 1024 * 1024
EXTENSIONS = {".mp4", ".mov", ".mkv", ".webm", ".avi", ".m4v", ".flv", ".mp3", ".wav", ".m4a", ".aac", ".flac", ".ogg", ".opus", ".wma", ".mpeg", ".mpg", ".ts"}
MODEL_NAMES = {"base", "small", "medium"}
LANGUAGES = {"zh", "auto", "en", "ja"}


def timestamp() -> str:
    return datetime.now(timezone.utc).isoformat()


def srt_time(seconds: float) -> str:
    millis = max(0, round(float(seconds) * 1000))
    hours, millis = divmod(millis, 3600000)
    minutes, millis = divmod(millis, 60000)
    secs, millis = divmod(millis, 1000)
    return f"{hours:02}:{minutes:02}:{secs:02},{millis:03}"


def make_export(result: dict, kind: str) -> tuple[str, str]:
    if kind == "txt":
        return result.get("text", ""), "text/plain"
    if kind == "srt":
        parts = [f"{i}\n{srt_time(s['start'])} --> {srt_time(s['end'])}\n{s['text']}\n" for i, s in enumerate(result.get("segments", []), 1)]
        return "\n".join(parts), "text/plain"
    if kind == "json":
        return json.dumps(result, ensure_ascii=False, indent=2), "application/json"
    raise HTTPException(400, "导出格式应为 txt、srt 或 json。")


class JobStore:
    def __init__(self, base: Path):
        self.base = base
        self.base.mkdir(parents=True, exist_ok=True)
        self.lock = threading.RLock()
        self.db = sqlite3.connect(base / "jobs.sqlite3", check_same_thread=False)
        self.db.execute("CREATE TABLE IF NOT EXISTS jobs (id TEXT PRIMARY KEY, created_at TEXT, payload TEXT)")
        self.db.commit()
        interrupted = self.db.execute("SELECT payload FROM jobs").fetchall()
        for row in interrupted:
            job = json.loads(row[0])
            if job["status"] in {"running", "queued"}:
                self.update(job["id"], status="error", error="上次运行中断，请重新提交。", message="任务已中断")
        # Temporary inputs/cookies are never retained across restarts.
        temp_dir = self.base / "work"
        if temp_dir.exists():
            shutil.rmtree(temp_dir)
        temp_dir.mkdir(parents=True)

    def put(self, job: dict) -> dict:
        with self.lock:
            self.db.execute("INSERT OR REPLACE INTO jobs VALUES (?, ?, ?)", (job["id"], job["created_at"], json.dumps(job, ensure_ascii=False)))
            self.db.commit()
        return job

    def get(self, identifier: str) -> dict:
        with self.lock:
            row = self.db.execute("SELECT payload FROM jobs WHERE id=?", (identifier,)).fetchone()
        if not row:
            raise HTTPException(404, "找不到这条任务。")
        return json.loads(row[0])

    def update(self, identifier: str, **values) -> dict:
        with self.lock:
            job = self.get(identifier)
            job.update(values)
            return self.put(job)

    def list(self) -> list[dict]:
        with self.lock:
            rows = self.db.execute("SELECT payload FROM jobs ORDER BY created_at DESC LIMIT 200").fetchall()
        return [json.loads(row[0]) for row in rows]

    def delete(self, identifier: str):
        with self.lock:
            job = self.get(identifier)
            if job["status"] in {"queued", "running"}:
                raise HTTPException(409, "任务正在运行，结束后可删除。")
            self.db.execute("DELETE FROM jobs WHERE id=?", (identifier,))
            self.db.commit()


class Runner:
    def __init__(self, store: JobStore, model_cache: Path):
        self.store = store
        self.model_cache = model_cache
        self.pool = ThreadPoolExecutor(max_workers=1, thread_name_prefix="tinggao")
        self.stopping = threading.Event()
        self.pending = []

    def submit(self, job: dict, source, settings: dict, workdir: Path):
        future = self.pool.submit(self.run, job, source, settings, workdir)
        self.pending.append((future, job["id"], workdir))

    def stop(self):
        self.stopping.set()
        for future, identifier, workdir in self.pending:
            if future.cancel():
                self.store.update(identifier, status="error", error="服务已停止，请重新提交。", message="任务已中断")
                shutil.rmtree(workdir, ignore_errors=True)
        # Inference/model downloads finish their current blocking operation,
        # then report() cooperatively stops them. Queued work is cancelled.
        self.pool.shutdown(wait=True, cancel_futures=True)

    def run(self, job: dict, source, settings: dict, workdir: Path):
        last_write = 0.0

        def report(percent, message):
            nonlocal last_write
            if self.stopping.is_set():
                raise RuntimeError("service stopping")
            now = time.monotonic()
            if now - last_write >= 0.5 or percent in {0, 100}:
                self.store.update(job["id"], progress=max(0, min(99, round(percent, 1))), message=str(message))
                last_write = now

        self.store.update(job["id"], status="running", progress=1, message="正在准备任务…")
        try:
            from engine import extract_link, transcribe_file
            settings = {**settings, "model_cache": self.model_cache}
            if job["source_kind"] == "link":
                result = extract_link(source, workdir, settings, report)
            else:
                result = transcribe_file(source, settings, report)
            if not result.get("text", "").strip():
                raise ValueError("没有识别到可用的人声或字幕。请检查文件是否有声音，或尝试其他语言设置。")
            self.store.update(job["id"], status="done", progress=100, message="文案提取完成", title=result.get("title") or job["title"], result=result)
        except Exception as exc:
            # EngineError carries a scrubbed user-facing explanation. Other
            # exceptions are kept generic so URL tokens/credentials stay private.
            from engine import EngineError
            message = str(exc) if isinstance(exc, (EngineError, ValueError)) else "处理失败。请检查文件、网络和模型缓存后重试。"
            if self.stopping.is_set():
                message = "服务已停止，任务被中断，请重新提交。"
            self.store.update(job["id"], status="error", error=message[:1500], message="提取未完成")
        finally:
            shutil.rmtree(workdir, ignore_errors=True)


def create_app(data_dir: Path = DATA, model_cache: Path = MODELS) -> FastAPI:
    store = JobStore(data_dir)
    runner = Runner(store, model_cache)

    @asynccontextmanager
    async def lifespan(app):
        try:
            yield
        finally:
            await asyncio.to_thread(runner.stop)
            store.db.close()

    app = FastAPI(title="听稿", docs_url=None, redoc_url=None, openapi_url=None, lifespan=lifespan)
    app.state.store = store
    app.state.runner = runner

    @app.middleware("http")
    async def local_only(request: Request, call_next):
        host = request.url.hostname
        if host not in {"127.0.0.1", "localhost", "::1", "testserver"}:
            return JSONResponse({"detail": "此工具仅允许本机访问。"}, status_code=403)
        if request.method in {"POST", "DELETE", "PUT", "PATCH"}:
            if request.headers.get("X-Local-App") != "tinggao":
                return JSONResponse({"detail": "请从本地工具页面提交任务。"}, status_code=403)
            origin = request.headers.get("origin")
            if origin:
                parsed = urlsplit(origin)
                if parsed.scheme not in {"http", "https"} or parsed.netloc != request.url.netloc:
                    return JSONResponse({"detail": "不允许跨站请求。"}, status_code=403)
            try:
                size = int(request.headers.get("content-length", "0"))
            except ValueError:
                return JSONResponse({"detail": "无效的请求长度。"}, status_code=400)
            if size > MAX_UPLOAD + 3 * 1024 * 1024:
                return JSONResponse({"detail": "文件过大，最多支持 500 MB。"}, status_code=413)
        return await call_next(request)

    @app.get("/api/health")
    def health():
        ready = all(importlib.util.find_spec(module) for module in ["yt_dlp", "faster_whisper", "opencc"])
        return {"status": "ok", "product": "tinggao", "version": "1.0.0", "engine_ready": bool(ready)}

    @app.get("/api/config")
    def config():
        cache_ready = {}
        for name in sorted(MODEL_NAMES):
            cached = model_cache / f"models--Systran--faster-whisper-{name}" / "snapshots"
            cache_ready[name] = cached.exists() and any((p / "model.bin").exists() and (p / "config.json").exists() and (p / "tokenizer.json").exists() for p in cached.iterdir())
        return {"models": sorted(MODEL_NAMES), "max_upload_mb": 500, "max_duration_minutes": 120, "model_cache_ready": cache_ready}

    @app.get("/api/jobs")
    def jobs():
        # Avoid sending every full transcript on each history refresh.
        return {"jobs": [{k: v for k, v in j.items() if k != "result"} for j in store.list()]}

    @app.get("/api/jobs/{identifier}")
    def get_job(identifier: str):
        return store.get(identifier)

    def settings_for(model, language, mode):
        if model not in MODEL_NAMES or language not in LANGUAGES or mode not in {"auto", "asr"}:
            raise HTTPException(400, "无效的模型、语言或提取模式。")
        return {"model": model, "language": language, "mode": mode}

    def new_job(kind, label):
        identifier = uuid.uuid4().hex
        job = {"id": identifier, "status": "queued", "progress": 0, "message": "等待处理；任务按提交顺序运行", "created_at": timestamp(), "title": label, "source_kind": kind, "source_label": label}
        workdir = data_dir / "work" / identifier
        workdir.mkdir(parents=True)
        return job, workdir

    async def save_upload(upload: UploadFile, target: Path, limit: int):
        size = 0
        try:
            with target.open("wb") as stream:
                while chunk := await upload.read(1024 * 1024):
                    size += len(chunk)
                    if size > limit:
                        raise HTTPException(413, "上传文件过大。视频／音频最多 500 MB，Cookies 最多 2 MB。")
                    stream.write(chunk)
        finally:
            await upload.close()
        if size == 0:
            raise HTTPException(400, "上传文件是空的。")

    @app.post("/api/jobs/link", status_code=202)
    async def link_job(source: str = Form(..., max_length=10000), model: str = Form("small"), language: str = Form("zh"), mode: str = Form("auto"), cookies: UploadFile | None = File(None)):
        settings = settings_for(model, language, mode)
        from engine import validate_source, EngineError
        try:
            normalized = validate_source(source)
        except (EngineError, ValueError) as exc:
            raise HTTPException(400, str(exc)) from None
        label = urlsplit(normalized).hostname or "视频链接"
        job, workdir = new_job("link", label)
        try:
            if cookies and cookies.filename:
                cookie_path = workdir / "cookies.txt"
                await save_upload(cookies, cookie_path, 2 * 1024 * 1024)
                first_lines = cookie_path.read_text(encoding="utf-8-sig", errors="replace")[:2000]
                if "Netscape HTTP Cookie File" not in first_lines and "HTTP Cookie File" not in first_lines:
                    raise HTTPException(400, "请上传 Netscape 格式的 cookies.txt，不能直接粘贴浏览器 Cookie 字符串。")
                settings["cookie_path"] = cookie_path
            store.put(job)
            runner.submit(job, normalized, settings, workdir)
        except Exception:
            shutil.rmtree(workdir, ignore_errors=True)
            raise
        return job

    @app.post("/api/jobs/upload", status_code=202)
    async def upload_job(file: UploadFile = File(...), model: str = Form("small"), language: str = Form("zh"), mode: str = Form("auto")):
        settings = settings_for(model, language, mode)
        label = re.split(r"[/\\]", file.filename or "本地文件")[-1][:200]
        extension = Path(label).suffix.lower()
        if extension not in EXTENSIONS:
            await file.close()
            raise HTTPException(400, "请上传常见的视频或音频文件，例如 MP4、MOV、MP3、WAV、M4A。")
        job, workdir = new_job("file", label)
        target = workdir / ("input" + extension)
        try:
            await save_upload(file, target, MAX_UPLOAD)
            store.put(job)
            # The generated disk name keeps uploaded paths out of filesystem operations.
            settings["original_filename"] = label
            runner.submit(job, target, settings, workdir)
        except Exception:
            shutil.rmtree(workdir, ignore_errors=True)
            raise
        return job

    @app.get("/api/jobs/{identifier}/export")
    def export(identifier: str, format: str = "txt"):
        job = store.get(identifier)
        if job["status"] != "done":
            raise HTTPException(409, "任务完成后才能导出文案。")
        content, media_type = make_export(job["result"], format)
        content = ("\ufeff" + content) if format in {"txt", "srt"} else content
        return Response(content, media_type=media_type, headers={"Content-Disposition": f'attachment; filename="transcript-{identifier[:8]}.{format}"'})

    @app.delete("/api/jobs/{identifier}")
    def delete(identifier: str):
        store.delete(identifier)
        return {"ok": True}

    @app.get("/")
    def home():
        return FileResponse(ROOT / "static" / "index.html", headers={"Cache-Control": "no-cache"})

    app.mount("/static", StaticFiles(directory=ROOT / "static", check_dir=False), name="static")
    return app


def main():
    parser = argparse.ArgumentParser(description="听稿本地视频文案工具")
    parser.add_argument("--port", type=int, default=8765)
    parser.add_argument("--open-browser", action="store_true")
    args = parser.parse_args()
    import uvicorn
    url = f"http://127.0.0.1:{args.port}"
    DATA.mkdir(parents=True, exist_ok=True)
    # Hold an OS-level lock before recovering jobs or deleting stale inputs.
    # A second launch must not disturb the running worker's temporary files.
    process_lock = (DATA / "app.lock").open("a+b")
    import os
    if os.fstat(process_lock.fileno()).st_size == 0:
        process_lock.write(b"0")
        process_lock.flush()
    process_lock.seek(0)
    try:
        if os.name == "nt":
            import msvcrt
            msvcrt.locking(process_lock.fileno(), msvcrt.LK_NBLCK, 1)
        else:
            import fcntl
            fcntl.flock(process_lock, fcntl.LOCK_EX | fcntl.LOCK_NB)
    except OSError:
        process_lock.seek(1)
        try:
            running_port = int(process_lock.read(20).strip())
        except (ValueError, OSError):
            running_port = args.port
        running_url = f"http://127.0.0.1:{running_port}"
        print(f"听稿已经在运行：{running_url}", flush=True)
        if args.open_browser:
            webbrowser.open(running_url)
        return 0
    process_lock.seek(1)
    process_lock.truncate(1)
    process_lock.write(str(args.port).encode("ascii"))
    process_lock.flush()
    import socket
    with socket.socket() as probe:
        try:
            probe.bind(("127.0.0.1", args.port))
        except OSError:
            print(f"端口 {args.port} 已被占用。可运行 start.ps1 -Port 8766 更换端口。", flush=True)
            return 1
    app = create_app()
    print(f"\n听稿已启动：{url}\n保持此窗口打开；按 Ctrl+C 退出。\n", flush=True)
    if args.open_browser:
        def open_when_ready():
            import urllib.request
            for _ in range(40):
                try:
                    with urllib.request.urlopen(url + "/api/health", timeout=1):
                        webbrowser.open(url)
                    return
                except OSError:
                    time.sleep(0.25)
        threading.Thread(target=open_when_ready, daemon=True).start()
    uvicorn.run(app, host="127.0.0.1", port=args.port, log_level="warning")


if __name__ == "__main__":
    raise SystemExit(main())
