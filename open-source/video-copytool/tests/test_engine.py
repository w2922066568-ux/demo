"""Offline contract tests. No platform request or model download is required."""
import json
import tempfile
import unittest
from pathlib import Path
from types import SimpleNamespace
from unittest.mock import Mock, patch
from urllib.error import HTTPError, URLError

import engine


class UrlTests(unittest.TestCase):
    def test_extract_supported_link_from_share_text(self):
        source = "看看 https://example.com/a 5.36 复制打开抖音 https://v.douyin.com/ABC123/ ，就能看了"
        self.assertEqual(engine.validate_source(source), "https://v.douyin.com/ABC123/")

    def test_douyin_share_and_modal_id(self):
        self.assertEqual(engine.validate_source("http://www.iesdouyin.com/share/video/123456/?foo=x"),
                         "https://www.douyin.com/video/123456")
        self.assertEqual(engine.validate_source("https://www.douyin.com/?modal_id=7637397471312330676"),
                         "https://www.douyin.com/video/7637397471312330676")

    def test_xhs_token_survives_normalization(self):
        url = "https://m.xiaohongshu.com/discovery/item/abc123?xsec_token=a%2Bb%2Fc%3D&xsec_source=pc_share#abc"
        expected = "https://www.xiaohongshu.com/explore/abc123?xsec_token=a%2Bb%2Fc%3D&xsec_source=pc_share"
        self.assertEqual(engine.validate_source(url), expected)

    def test_bilibili_page_survives_trackers_removed(self):
        self.assertEqual(engine.validate_source("https://www.bilibili.com/video/BV19zpt6fEk9/?p=3&vd_source=abc"),
                         "https://www.bilibili.com/video/BV19zpt6fEk9/?p=3")
        self.assertEqual(engine.validate_source("https://bilibili.com/video/av123/"),
                         "https://www.bilibili.com/video/av123/?p=1")

    def test_malicious_hosts_and_credentials_rejected(self):
        for url in ("http://localhost/video/BV123", "http://127.0.0.1/video/BV123",
                    "http://[::1]/", "https://bilibili.com.evil.com/video/BV123",
                    "https://evil.com@bilibili.com/video/BV123", "https://bilibili.com:8080/video/BV123",
                    "file:///etc/passwd", "https://www.bilibili.com./video/BV123"):
            with self.subTest(url=url), self.assertRaises(engine.EngineError):
                engine.validate_source(url)

    def test_unsupported_platform_path_rejected(self):
        for source in ("https://www.douyin.com/user/123", "https://www.douyin.com/note/123",
                       "https://www.bilibili.com/video/BV123/?p=0", "https://www.xiaohongshu.com/user/profile/123"):
            with self.subTest(source=source), self.assertRaises(engine.EngineError):
                engine.validate_source(source)

    def test_short_redirect_is_validated_before_request(self):
        url = "https://b23.tv/ABC"
        error = HTTPError(url, 302, "Found", {"Location": "http://127.0.0.1/private"}, None)
        opener = SimpleNamespace(open=lambda *a, **k: (_ for _ in ()).throw(error))
        with patch.object(engine, "build_opener", return_value=opener):
            with self.assertRaises(engine.EngineError):
                engine._resolve_short_url(url, lambda *a: None)

    def test_short_redirect_and_token(self):
        url = "https://xhslink.com/a/ABC"
        target = "https://www.xiaohongshu.com/discovery/item/abc123?xsec_token=secret%3D"
        error = HTTPError(url, 302, "Found", {"Location": target}, None)
        opener = SimpleNamespace(open=lambda *a, **k: (_ for _ in ()).throw(error))
        with patch.object(engine, "build_opener", return_value=opener):
            self.assertEqual(engine._resolve_short_url(url, lambda *a: None),
                             "https://www.xiaohongshu.com/explore/abc123?xsec_token=secret%3D")

    def test_cross_platform_redirect_rejected(self):
        url = "https://b23.tv/ABC"
        error = HTTPError(url, 302, "Found", {"Location": "https://www.douyin.com/video/123"}, None)
        opener = SimpleNamespace(open=lambda *a, **k: (_ for _ in ()).throw(error))
        with patch.object(engine, "build_opener", return_value=opener):
            with self.assertRaisesRegex(engine.EngineError, "其他平台"):
                engine._resolve_short_url(url, lambda *a: None)


class SubtitleTests(unittest.TestCase):
    def test_srt_timestamps_markup_and_punctuation(self):
        data = "1\n00:00:01,200 --> 00:00:03,500\n<b>你好，世界！</b>\n\n2\n00:00:04,000 --> 00:00:06,250\n第二行 &amp; more。\n"
        self.assertEqual(engine._parse_subtitles(data, "srt"), [
            {"start": 1.2, "end": 3.5, "text": "你好，世界！"},
            {"start": 4.0, "end": 6.25, "text": "第二行 & more。"}])

    def test_vtt_rollup_deduplicated_but_later_speech_retained(self):
        data = "WEBVTT\n\n00:01.000 --> 00:03.000 align:start\n<c>继续。</c>\n\n00:02.000 --> 00:04.000\n继续。\n\n00:06.000 --> 00:07.000\n继续。\n"
        self.assertEqual(engine._parse_subtitles(data, "vtt"), [
            {"start": 1.0, "end": 4.0, "text": "继续。"},
            {"start": 6.0, "end": 7.0, "text": "继续。"}])

    def test_bilibili_json_and_bad_rows(self):
        data = json.dumps({"body": [{"from": 0, "to": 1.2, "content": "中文。"},
                                  {"from": -1, "to": 1, "content": "bad"},
                                  {"from": 1, "to": 2, "content": None},
                                  {"from": "nan", "to": 2, "content": "bad"}]})
        self.assertEqual(engine._parse_subtitles(data, "json"), [{"start": 0.0, "end": 1.2, "text": "中文。"}])

    def test_json3_word_pieces(self):
        data = json.dumps({"events": [{"tStartMs": 250, "dDurationMs": 1000,
                          "segs": [{"utf8": "Hello "}, {"utf8": "world!"}]}]})
        self.assertEqual(engine._parse_subtitles(data, "json3"), [{"start": 0.25, "end": 1.25, "text": "Hello world!"}])

    def test_danmaku_never_used_as_subtitles(self):
        info = {"subtitles": {"danmaku": [{"ext": "xml", "data": "<d>你好</d>"}],
                              "zh": [{"ext": "srt", "data": "real"}]}}
        candidates = engine._subtitle_candidates(info, "zh")
        self.assertEqual(len(candidates), 1)
        self.assertEqual(engine._parse_subtitles("<i><d p='0'>评论</d></i>", "xml"), [])

    def test_selected_language_is_respected(self):
        info = {"subtitles": {"en": [{"ext": "srt", "data": "en"}],
                              "ai-zh": [{"ext": "srt", "data": "zh"}]}}
        candidates = engine._subtitle_candidates(info, "zh")
        self.assertEqual(len(candidates), 1)
        self.assertEqual(candidates[0][1], "zh")
        self.assertTrue(candidates[0][2])

    def test_malformed_timestamp_and_json_are_ignored(self):
        self.assertEqual(engine._parse_subtitles("00:70:00,000 --> 00:70:02,000\nbad", "srt"), [])
        self.assertEqual(engine._parse_subtitles("not JSON", "json"), [])

    def test_description_does_not_supply_subtitles(self):
        info = {"title": "标题", "description": "简介不能当口播。"}
        self.assertEqual(engine._get_subtitle(None, info, "zh", lambda *a: None), ([], None, []))


class ErrorAndAsrTests(unittest.TestCase):
    def test_model_allocation_errors_are_actionable_and_do_not_leak_details(self):
        errors = [MemoryError(), RuntimeError("mkl_malloc: failed to allocate memory SECRET"),
                  RuntimeError("OUT OF MEMORY SECRET"), RuntimeError("std::bad_alloc SECRET"),
                  OSError("Cannot allocate memory SECRET")]
        with tempfile.TemporaryDirectory() as folder:
            cached_model = Path(folder) / "cached-model"
            cached_model.mkdir()
            (cached_model / "model.bin").write_bytes(b"mock cached weights")
            for error in errors:
                with self.subTest(error=type(error).__name__, detail=str(error)):
                    constructor = Mock(side_effect=error)
                    download = Mock(return_value=str(cached_model))
                    with patch.dict("sys.modules", {
                        "faster_whisper": SimpleNamespace(WhisperModel=constructor),
                        "faster_whisper.utils": SimpleNamespace(download_model=download),
                    }), patch.object(engine, "_MODEL", None), patch.object(engine, "_MODEL_KEY", None):
                        with self.assertRaisesRegex(engine.EngineError, "系统可分配内存不足.*Base") as caught:
                            engine._load_model(engine._settings({"model": "small", "model_cache": folder}), lambda *a: None, 3)
                        self.assertNotIn("SECRET", str(caught.exception))
                        self.assertIn("关闭", str(caught.exception))
                        self.assertIsNone(engine._MODEL)
                        self.assertIsNone(engine._MODEL_KEY)
                    download.assert_called_once_with("small", cache_dir=str(Path(folder)), local_files_only=True)
                    constructor.assert_called_once()

    def test_asr_allocation_errors_from_call_and_lazy_iteration_are_actionable(self):
        errors = [MemoryError(), RuntimeError("mkl_malloc: failed to allocate memory SECRET"),
                  RuntimeError("OUT OF MEMORY SECRET"), RuntimeError("std::bad_alloc SECRET")]
        with tempfile.TemporaryDirectory() as folder:
            path = Path(folder) / "video.wav"
            path.write_bytes(b"mock audio")
            for error in errors:
                for lazy in (False, True):
                    with self.subTest(error=type(error).__name__, detail=str(error), lazy=lazy):
                        def failing_segments():
                            yield SimpleNamespace(start=0.0, end=1.0, text="Initial segment.")
                            raise error
                        transcribe = Mock(return_value=(failing_segments(), SimpleNamespace(duration=2, language="en"))) if lazy else Mock(side_effect=error)
                        mock_model = SimpleNamespace(transcribe=transcribe)
                        with patch.object(engine, "_probe_media", return_value=2), patch.object(engine, "_load_model", return_value=mock_model):
                            with self.assertRaisesRegex(engine.EngineError, "系统可分配内存不足.*Base") as caught:
                                engine.transcribe_file(path, {"language": "en", "model_cache": folder}, lambda *a: None)
                        self.assertNotIn("SECRET", str(caught.exception))
                        self.assertIn("关闭", str(caught.exception))
                        self.assertFalse(engine._MODEL_LOCK.locked())

    def test_non_allocation_failure_is_not_classified_as_memory_shortage(self):
        self.assertFalse(engine._is_memory_error(RuntimeError("Invalid model format")))
        self.assertFalse(engine._is_memory_error(PermissionError("Permission denied")))

    def test_error_message_does_not_leak_token_or_cookie(self):
        for detail in ("403 https://example/?xsec_token=SECRET", "Fresh cookies required SESSDATA=SECRET",
                       "Connection timeout Cookie: SECRET", "Unable to extract JSON SECRET"):
            safe = str(engine._friendly_error(RuntimeError(detail)))
            self.assertNotIn("SECRET", safe)
            self.assertNotIn("https://", safe)

    def test_cookie_header_file_rejected(self):
        with tempfile.TemporaryDirectory() as folder:
            path = Path(folder) / "cookies.txt"
            path.write_text("Cookie: SESSDATA=secret", encoding="utf-8")
            with self.assertRaisesRegex(engine.EngineError, "Netscape"):
                engine._settings({"cookie_path": path})

    def test_two_hour_duration_limit_and_invalid_durations(self):
        self.assertEqual(engine._duration_limit(7200), 7200)
        self.assertIsNone(engine._duration_limit("nan"))
        with self.assertRaisesRegex(engine.EngineError, "2 小时"):
            engine._duration_limit(7200.1)

    def test_asr_progress_and_contract_without_loading_model(self):
        with tempfile.TemporaryDirectory() as folder:
            path = Path(folder) / "video.wav"
            path.write_bytes(b"mock audio")
            samples = [SimpleNamespace(start=0.0, end=1.0, text=" Hello."),
                       SimpleNamespace(start=1.0, end=2.0, text=" World!")]
            mock_model = SimpleNamespace(transcribe=lambda *a, **k: (iter(samples), SimpleNamespace(duration=2, language="en")))
            updates = []
            with patch.object(engine, "_probe_media", return_value=2), patch.object(engine, "_load_model", return_value=mock_model):
                result = engine.transcribe_file(path, {"language": "en", "model_cache": folder, "original_filename": "My video.mp4"}, lambda p, m: updates.append(p))
            self.assertEqual(result["method"], "asr")
            self.assertEqual(result["title"], "My video")
            self.assertEqual(result["text"], "Hello.\nWorld!")
            self.assertEqual(len(result["segments"]), 2)
            self.assertEqual(updates[-1], 100)
            self.assertTrue(all(0 <= value <= 100 for value in updates))

    def test_no_speech_is_actionable_error(self):
        with tempfile.TemporaryDirectory() as folder:
            path = Path(folder) / "silent.wav"
            path.write_bytes(b"mock")
            mock_model = SimpleNamespace(transcribe=lambda *a, **k: (iter([]), SimpleNamespace(duration=2, language="en")))
            with patch.object(engine, "_probe_media", return_value=2), patch.object(engine, "_load_model", return_value=mock_model):
                with self.assertRaisesRegex(engine.EngineError, "没有识别到"):
                    engine.transcribe_file(path, {"language": "en", "model_cache": folder}, lambda *a: None)

    def test_missing_local_media_is_actionable_error(self):
        with self.assertRaisesRegex(engine.EngineError, "不存在"):
            engine.transcribe_file(Path("__definitely_missing__.mp4"), {}, lambda *a: None)

    def test_auto_metadata_enables_subtitle_extraction_without_media_download(self):
        options_seen = []
        class MockYdl:
            def __init__(self, options):
                self.params = options
                options_seen.append(dict(options))
            def __enter__(self):
                return self
            def __exit__(self, *args):
                pass
            def extract_info(self, url, download, ie_key):
                assert download is False
                assert self.params["writesubtitles"] is True
                assert ie_key == "BiliBili"
                return {"title": "Video", "duration": 2, "description": "Description",
                        "subtitles": {"en": [{"ext": "srt", "data": "1\n00:00:00,000 --> 00:00:02,000\nActual speech."}]}}
            def process_ie_result(self, *args, **kwargs):
                raise AssertionError("Subtitle path must not download media")
        with tempfile.TemporaryDirectory() as folder:
            with patch.dict("sys.modules", {"yt_dlp": SimpleNamespace(YoutubeDL=MockYdl)}):
                result = engine.extract_link("https://bilibili.com/video/BV123", Path(folder), {"language": "en"}, lambda *a: None)
        self.assertEqual(result["method"], "subtitle")
        self.assertEqual(result["text"], "Actual speech.")
        self.assertNotIn("Description", result["text"])
        self.assertTrue(options_seen[0]["writesubtitles"])

    def test_forced_asr_skips_subtitles_and_downloads_only_one_media_file(self):
        steps = []
        class MockYdl:
            def __init__(self, options):
                self.params = options
            def __enter__(self):
                return self
            def __exit__(self, *args):
                pass
            def extract_info(self, url, download, ie_key):
                steps.append("metadata")
                assert self.params["writesubtitles"] is False
                assert self.params["format"] == "bestaudio/best"
                return {"title": "Actual title", "duration": 2, "description": "Description",
                        "formats": [{"ext": "m4a"}],
                        "subtitles": {"en": [{"ext": "srt", "data": "1\n00:00:00,000 --> 00:00:02,000\nPlatform caption."}]},
                        "requested_subtitles": {"danmaku": {"ext": "xml"}}}
            def process_ie_result(self, info, download):
                assert download is True
                assert "requested_subtitles" not in info
                assert self.params["writesubtitles"] is False
                assert self.params["writeautomaticsub"] is False
                path = Path(self.params["outtmpl"].replace("%(ext)s", "m4a"))
                path.write_bytes(b"audio")
                steps.append("download")
                return {"requested_downloads": [{"filepath": str(path)}]}
        recognized = {"title": "media", "platform": "本地文件", "source_url": "", "description": "",
                      "duration": 2, "method": "asr", "text": "Recognized speech.",
                      "segments": [{"start": 0, "end": 2, "text": "Recognized speech."}],
                      "language": "en", "warnings": []}
        with tempfile.TemporaryDirectory() as folder:
            with patch.dict("sys.modules", {"yt_dlp": SimpleNamespace(YoutubeDL=MockYdl)}), patch.object(engine, "_transcribe", return_value=recognized):
                result = engine.extract_link("https://bilibili.com/video/BV123", Path(folder),
                                             {"language": "en", "mode": "asr"}, lambda *a: None)
        self.assertEqual(steps, ["metadata", "download"])
        self.assertEqual(result["method"], "asr")
        self.assertEqual(result["title"], "Actual title")
        self.assertEqual(result["text"], "Recognized speech.")


if __name__ == "__main__":
    unittest.main()
