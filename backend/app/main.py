from collections import defaultdict, deque
from pathlib import Path
from time import monotonic
from typing import Callable

from fastapi import Depends, FastAPI, HTTPException, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse, Response
from fastapi.staticfiles import StaticFiles

from .config import ROOT, Settings, get_settings
from .models import RealtimeSessionRequest, RealtimeSessionResponse, SearchRequest, SearchResponse, VoicePreviewRequest
from .openai_client import HttpOpenAIService, OpenAIService, UpstreamError


class RateLimiter:
    def __init__(self, limit: int = 20, window: int = 60):
        self.limit, self.window = limit, window
        self.hits: dict[str, deque[float]] = defaultdict(deque)

    def check(self, key: str) -> None:
        now, values = monotonic(), self.hits[key]
        while values and values[0] < now - self.window:
            values.popleft()
        if len(values) >= self.limit:
            raise HTTPException(429, detail={"code": "local_rate_limit", "message": "Trop de requêtes. Patientez."})
        values.append(now)


def create_app(
    settings: Settings | None = None,
    service_factory: Callable[[Settings], OpenAIService] | None = None,
) -> FastAPI:
    settings = settings or get_settings()
    service_factory = service_factory or HttpOpenAIService.create
    app = FastAPI(title="Mimir", version="1.0.0")
    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.allowed_origins,
        allow_methods=["GET", "POST"],
        allow_headers=["Content-Type"],
    )
    limiter = RateLimiter()
    service: OpenAIService | None = service_factory(settings) if settings.real_available else None

    def configured_service(request: Request) -> OpenAIService:
        _validate_origin(request, settings)
        limiter.check(request.client.host if request.client else "local")
        if service is None:
            raise HTTPException(
                503,
                detail={"code": "missing_key", "message": "Clé OpenAI absente : renseignez OPENAI_API_KEY dans .env puis relancez Mimir."},
            )
        return service

    @app.exception_handler(UpstreamError)
    async def upstream_error(_: Request, exc: UpstreamError) -> JSONResponse:
        return JSONResponse(
            status_code=exc.status,
            content={"error": {"code": exc.code, "message": exc.message}},
        )

    @app.get("/api/health")
    async def health() -> dict[str, object]:
        return {
            "status": "ok",
            "real_available": settings.real_available,
            "voice": settings.mimir_voice if settings.mimir_voice in ("cedar", "marin") else "cedar",
        }

    @app.post("/api/realtime/session", response_model=RealtimeSessionResponse)
    async def realtime_session(
        body: RealtimeSessionRequest,
        openai: OpenAIService = Depends(configured_service),
    ) -> dict[str, object]:
        return await openai.create_realtime_session(body.mode, body.voice)

    @app.post("/api/search", response_model=SearchResponse)
    async def search(
        body: SearchRequest,
        openai: OpenAIService = Depends(configured_service),
    ) -> dict[str, object]:
        return await openai.search(body.query)

    previews: dict[str, bytes] = {}

    @app.post("/api/voice/preview")
    async def voice_preview(
        body: VoicePreviewRequest,
        openai: OpenAIService = Depends(configured_service),
    ) -> Response:
        # Une seule génération par voix et par lancement du serveur.
        if body.voice not in previews:
            previews[body.voice] = await openai.preview_voice(body.voice)
        return Response(previews[body.voice], media_type="audio/mpeg", headers={"Cache-Control": "no-store"})

    dist = ROOT / "frontend" / "dist"
    if dist.exists():
        app.mount("/", StaticFiles(directory=dist, html=True), name="frontend")
    return app


def _validate_origin(request: Request, settings: Settings) -> None:
    origin = request.headers.get("origin")
    if origin and origin not in settings.allowed_origins:
        raise HTTPException(403, detail={"code": "invalid_origin", "message": "Origine refusée."})


app = create_app()

