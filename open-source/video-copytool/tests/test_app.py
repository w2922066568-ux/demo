import json
import sys
import threading
import time
import types

import pytest
from fastapi.testclient import TestClient

from app import JobStore, Runner, create_app, make_export, srt_time

HEADER = {"X-Local-App": "tinggao"}


@pytest.fixture
def client(tmp_path):
    app = create_app(tmp_path / "data", tmp_path / "models")
    with TestClient(app) as result:
        yield result
    app.state.runner.pool.shutdown(wait=True)
    app.state.store.db.close()


def wait_job(client, identifier):
    for _ in range(100):
        job = client.get(f"/api/jobs/{identifier}").json()
        if job["status"] in {"done", "error"}:
            return job
        time.sleep(0.01)
    raise AssertionError("Job never finished")


def test_blocks_cross_site_and_rebinding(client):
    assert client.post("/api/jobs/link", data={"source": "x"}).status_code == 403
    assert client.post("/api/jobs/link", data={"source": "x"}, headers={**HEADER, "Origin": "https://attacker.example"}).status_code == 403
    assert client.get("/api/health", headers={"Host": "attacker.example"}).status_code == 403


def test_export_precise_and_unicode():
    assert srt_time(3599.9996) == "01:00:00,000"
    result = {"text": "你好。\n欢迎。", "segments": [{"start": 0.01, "end": 1.234, "text": "你好。"}]}
    assert make_export(result, "txt")[0] == result["text"]
    assert "00:00:00,010 --> 00:00:01,234" in make_export(result, "srt")[0]
    assert json.loads(make_export(result, "json")[0]) == result


def test_invalid_upload_and_oversized_request(client):
    assert client.post("/api/jobs/upload", files={"file": ("malware.exe", b"x")}, headers=HEADER).status_code == 400
    assert client.post("/api/jobs/upload", files={"file": ("empty.mp4", b"")}, headers=HEADER).status_code == 400
    assert client.post("/api/jobs/upload", headers={**HEADER, "Content-Length": str(600 * 1024 * 1024)}).status_code == 413


def test_real_job_lifecycle_with_stub_engine(client, monkeypatch):
    # Test orchestration without downloading a model or using a platform account.
    def transcribe(path, settings, report):
        assert path.exists()
        assert path.name == "input.wav"
        assert settings["original_filename"] == "hello.wav"
        report(45, "识别中")
        return {"title": "hello", "text": "你好。", "segments": [{"start": 0, "end": 1, "text": "你好。"}], "method": "asr", "duration": 1, "platform": "本地文件", "warnings": []}
    stub = types.ModuleType("engine")
    stub.transcribe_file = transcribe
    stub.extract_link = lambda *args: None
    stub.EngineError = type("EngineError", (ValueError,), {})
    monkeypatch.setitem(sys.modules, "engine", stub)
    submitted = client.post("/api/jobs/upload", files={"file": ("../../hello.wav", b"RIFFtest")}, headers=HEADER)
    assert submitted.status_code == 202
    identifier = submitted.json()["id"]
    job = wait_job(client, identifier)
    assert job["status"] == "done"
    assert job["progress"] == 100
    assert not list(client.app.state.store.base.joinpath("work").iterdir())
    assert "result" not in client.get("/api/jobs").json()["jobs"][0]
    assert client.get(f"/api/jobs/{identifier}/export?format=txt").text.lstrip("\ufeff") == "你好。"
    assert client.get(f"/api/jobs/{identifier}/export?format=json").json()["method"] == "asr"
    assert client.delete(f"/api/jobs/{identifier}", headers=HEADER).status_code == 200
    assert client.get(f"/api/jobs/{identifier}").status_code == 404


def test_restart_recovery_and_cookie_cleanup(tmp_path):
    store = JobStore(tmp_path)
    store.put({"id": "one", "created_at": "2026-01-01", "status": "running", "progress": 20})
    folder = tmp_path / "work" / "one"
    folder.mkdir()
    (folder / "cookies.txt").write_text("secret")
    store.db.close()
    recovered = JobStore(tmp_path)
    assert recovered.get("one")["status"] == "error"
    assert not folder.exists()
    recovered.db.close()


def test_shutdown_cancels_queue_and_cleans_private_inputs(tmp_path, monkeypatch):
    store = JobStore(tmp_path / "data")
    runner = Runner(store, tmp_path / "models")
    started = threading.Event()
    release = threading.Event()

    def transcribe(path, settings, report):
        started.set()
        assert release.wait(timeout=3)
        report(50, "识别中")
        raise AssertionError("Shutdown must interrupt before further recognition")

    stub = types.ModuleType("engine")
    stub.transcribe_file = transcribe
    stub.extract_link = lambda *args: None
    stub.EngineError = type("EngineError", (ValueError,), {})
    monkeypatch.setitem(sys.modules, "engine", stub)
    for identifier in ["first", "second"]:
        workdir = store.base / "work" / identifier
        workdir.mkdir()
        path = workdir / "input.wav"
        path.write_bytes(b"private audio")
        (workdir / "cookies.txt").write_text("private credentials")
        job = store.put({"id": identifier, "created_at": identifier, "status": "queued", "source_kind": "file", "title": "audio"})
        runner.submit(job, path, {}, workdir)
    assert started.wait(timeout=3)
    stopping = threading.Thread(target=runner.stop)
    stopping.start()
    assert runner.stopping.wait(timeout=3)
    release.set()
    stopping.join(timeout=3)
    assert not stopping.is_alive()
    assert store.get("first")["status"] == "error"
    assert store.get("second")["status"] == "error"
    assert not list((store.base / "work").iterdir())
    store.db.close()
