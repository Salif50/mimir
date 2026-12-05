from functools import lru_cache
from pathlib import Path

from pydantic import Field
from pydantic_settings import BaseSettings, SettingsConfigDict


ROOT = Path(__file__).resolve().parents[2]


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=ROOT / ".env", env_file_encoding="utf-8", extra="ignore"
    )

    openai_api_key: str = ""
    mimir_realtime_model: str = "gpt-realtime-2.1"
    mimir_search_model: str = "gpt-6.2-astra"
    mimir_transcribe_model: str = "gpt-4o-transcribe"
    mimir_tts_model: str = "gpt-4o-mini-tts"
    mimir_voice: str = "cedar"
    mimir_voice_speed: float = Field(default=1.0, ge=0.25, le=1.5)
    mimir_host: str = "127.0.0.1"
    mimir_port: int = 8765
    mimir_allowed_origins: str = Field(
        default="http://127.0.0.1:8765,http://localhost:5173"
    )

    @property
    def real_available(self) -> bool:
        return bool(self.openai_api_key.strip())

    @property
    def allowed_origins(self) -> list[str]:
        return [value.strip() for value in self.mimir_allowed_origins.split(",") if value.strip()]


@lru_cache
def get_settings() -> Settings:
    return Settings()

