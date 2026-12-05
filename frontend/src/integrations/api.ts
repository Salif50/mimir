import type { Source, Voice } from "../types";

export class ApiError extends Error {
  constructor(public code: string, message: string, public status = 500) { super(message); }
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  let response: Response;
  try {
    response = await fetch(path, { ...init, headers: { "Content-Type": "application/json", ...(init?.headers || {}) } });
  } catch (error) {
    if (error instanceof DOMException && error.name === "AbortError") throw error;
    throw new ApiError("network", "Serveur Mimir injoignable. Vérifiez qu’il tourne puis réessayez.", 0);
  }
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const error = data.error || data.detail || {};
    throw new ApiError(error.code || "api_error", error.message || "Une erreur est survenue.", response.status);
  }
  return data as T;
}

export interface Health { status: string; real_available: boolean; voice?: Voice }
export interface RealtimeTicket { token: string; expires_at?: number; model: string; session_update?: Record<string, unknown> }
export interface SearchResult { answer: string; sources: Source[] }

async function previewVoice(voice: string, signal?: AbortSignal): Promise<ArrayBuffer> {
  let response: Response;
  try {
    response = await fetch("/api/voice/preview", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ voice }), signal });
  } catch (error) {
    if (error instanceof DOMException && error.name === "AbortError") throw error;
    throw new ApiError("network", "Serveur Mimir injoignable.", 0);
  }
  if (!response.ok) {
    const data = await response.json().catch(() => ({}));
    const error = data.error || data.detail || {};
    throw new ApiError(error.code || "api_error", error.message || "Aperçu de la voix impossible.", response.status);
  }
  return response.arrayBuffer();
}

export const api = {
  previewVoice,
  health: () => request<Health>("/api/health"),
  session: (mode: string, voice: string) => request<RealtimeTicket>("/api/realtime/session", {
    method: "POST", body: JSON.stringify({ mode, voice }),
  }),
  search: (query: string, signal?: AbortSignal) => request<SearchResult>("/api/search", {
    method: "POST", body: JSON.stringify({ query }), signal,
  }),
};
