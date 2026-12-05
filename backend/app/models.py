from typing import Any, Literal

from pydantic import BaseModel, Field, HttpUrl, field_validator


class ApiError(BaseModel):
    code: str
    message: str


class RealtimeSessionRequest(BaseModel):
    mode: Literal["conversation", "meeting"] = "conversation"
    voice: Literal["cedar", "marin"] = "cedar"


class VoicePreviewRequest(BaseModel):
    voice: Literal["cedar", "marin"] = "cedar"


class RealtimeSessionResponse(BaseModel):
    token: str
    expires_at: int | None = None
    model: str
    session_update: dict[str, Any] = Field(default_factory=dict)


class SearchRequest(BaseModel):
    query: str = Field(min_length=2, max_length=500)

    @field_validator("query")
    @classmethod
    def clean_query(cls, value: str) -> str:
        value = value.strip()
        if not value:
            raise ValueError("La recherche ne peut pas être vide.")
        return value


class Source(BaseModel):
    title: str = Field(min_length=1, max_length=300)
    url: HttpUrl


class SearchResponse(BaseModel):
    answer: str
    sources: list[Source]

