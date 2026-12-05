from typing import Any

import httpx
import pytest
from fastapi.testclient import TestClient

from backend.app.config import Settings
from backend.app.main import create_app
from backend.app.openai_client import HttpOpenAIService, UpstreamError, _extract_sources, _instructions


class FakeOpenAI:
    async def create_realtime_session(self, mode: str, voice: str) -> dict[str, Any]:
        return {"token": "ek_test", "expires_at": 42, "model": "gpt-realtime-test", "session_update": {"type": "session.update"}}

    async def search(self, query: str) -> dict[str, Any]:
        return {"answer": f"Réponse pour {query}", "sources": [{"title": "Source", "url": "https://example.com"}]}

    calls = 0

    async def preview_voice(self, voice: str) -> bytes:
        FakeOpenAI.calls += 1
        return b"ID3" + voice.encode()


def settings(key: str = "test-key") -> Settings:
    return Settings(openai_api_key=key, mimir_allowed_origins="http://localhost:5173")


def test_health_without_key_reports_missing_configuration() -> None:
    client = TestClient(create_app(settings(""), lambda _: FakeOpenAI()))
    health = client.get("/api/health").json()
    assert health["status"] == "ok" and health["real_available"] is False
    response = client.post("/api/search", json={"query": "test"})
    assert response.status_code == 503
    assert response.json()["detail"]["code"] == "missing_key"


def test_session_and_search_contracts() -> None:
    client = TestClient(create_app(settings(), lambda _: FakeOpenAI()))
    assert client.get("/api/health").json()["real_available"] is True
    session = client.post("/api/realtime/session", json={"mode": "meeting", "voice": "marin"})
    assert session.status_code == 200
    assert session.json()["token"] == "ek_test"
    assert session.json()["session_update"]["type"] == "session.update"
    search = client.post("/api/search", json={"query": " actualité "})
    assert search.status_code == 200
    assert search.json()["sources"][0]["url"] == "https://example.com/"


def test_voice_preview_is_cached_and_validated() -> None:
    FakeOpenAI.calls = 0
    client = TestClient(create_app(settings(), lambda _: FakeOpenAI()))
    first = client.post("/api/voice/preview", json={"voice": "marin"})
    assert first.status_code == 200 and first.headers["content-type"] == "audio/mpeg"
    assert first.content == b"ID3marin"
    client.post("/api/voice/preview", json={"voice": "marin"})
    assert FakeOpenAI.calls == 1
    assert client.post("/api/voice/preview", json={"voice": "ash"}).status_code == 422
    no_key = TestClient(create_app(settings(""), lambda _: FakeOpenAI()))
    assert no_key.post("/api/voice/preview", json={"voice": "marin"}).status_code == 503


def test_validation_and_origin() -> None:
    client = TestClient(create_app(settings(), lambda _: FakeOpenAI()))
    assert client.post("/api/search", json={"query": " "}).status_code == 422
    assert client.post("/api/realtime/session", json={"voice": "alloy"}).status_code == 422
    denied = client.post("/api/search", headers={"Origin": "https://evil.example"}, json={"query": "test"})
    assert denied.status_code == 403


def test_source_extraction_deduplicates_and_rejects_non_http() -> None:
    data = {"output": [{"content": [{"annotations": [
        {"type": "url_citation", "url": "https://example.com/a", "title": "A"},
        {"type": "url_citation", "url_citation": {"url": "https://example.com/a", "title": "A2"}},
        {"type": "url_citation", "url": "javascript:alert(1)", "title": "X"},
    ]}]}]}
    assert _extract_sources(data) == [{"url": "https://example.com/a", "title": "A2"}]


def test_upstream_errors_are_normalized() -> None:
    class Broken(FakeOpenAI):
        async def search(self, query: str) -> dict[str, Any]:
            raise UpstreamError(429, "rate_limited", "Patientez.")

    client = TestClient(create_app(settings(), lambda _: Broken()))
    response = client.post("/api/search", json={"query": "test"})
    assert response.status_code == 429
    assert response.json() == {"error": {"code": "rate_limited", "message": "Patientez."}}


def test_local_rate_limit() -> None:
    client = TestClient(create_app(settings(), lambda _: FakeOpenAI()))
    codes = [client.post("/api/search", json={"query": "test"}).status_code for _ in range(21)]
    assert codes[-1] == 429 and codes[0] == 200


def _service(handler: Any) -> HttpOpenAIService:
    return HttpOpenAIService(settings(), httpx.AsyncClient(transport=httpx.MockTransport(handler)))


@pytest.mark.anyio
@pytest.mark.parametrize(("status", "code"), [(401, "invalid_key"), (429, "rate_limited"), (500, "openai_error")])
async def test_http_errors_map_to_actionable_codes(status: int, code: str) -> None:
    service = _service(lambda request: httpx.Response(status, json={"error": {}}))
    with pytest.raises(UpstreamError) as error:
        await service.search("test")
    assert error.value.code == code


@pytest.mark.anyio
async def test_timeout_is_normalized() -> None:
    def handler(request: httpx.Request) -> httpx.Response:
        raise httpx.ReadTimeout("slow", request=request)

    with pytest.raises(UpstreamError) as error:
        await _service(handler).search("test")
    assert error.value.status == 504


@pytest.mark.anyio
async def test_realtime_payload_has_tools_transcription_and_meeting_text() -> None:
    seen: dict[str, Any] = {}

    def handler(request: httpx.Request) -> httpx.Response:
        import json
        seen.update(json.loads(request.content))
        return httpx.Response(200, json={"value": "ek_1", "expires_at": 9})

    result = await _service(handler).create_realtime_session("meeting", "cedar")
    session = seen["session"]
    assert session["output_modalities"] == ["text"]
    assert {tool["name"] for tool in session["tools"]} == {"search_web", "capture_screen"}
    assert result["session_update"]["session"]["audio"]["input"]["transcription"]["language"] == "fr"
    assert session["audio"]["output"]["speed"] == 1.0
    assert result["session_update"]["session"]["audio"]["output"]["speed"] == 1.0
    assert "Réunion" in _instructions(True)


@pytest.mark.anyio
async def test_missing_token_is_an_error() -> None:
    with pytest.raises(UpstreamError):
        await _service(lambda request: httpx.Response(200, json={})).create_realtime_session("conversation", "cedar")


@pytest.fixture
def anyio_backend() -> str:
    return "asyncio"
