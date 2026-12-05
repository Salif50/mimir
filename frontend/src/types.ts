export type SessionMode = "conversation" | "meeting";
export type Voice = "cedar" | "marin";
export type Phase = "ready" | "connecting" | "listening" | "thinking" | "speaking" | "muted" | "error";
export type Activity = "search" | "vision" | null;

export interface Source { title: string; url: string }
export interface ChatMessage {
  id: string;
  role: "user" | "assistant" | "system" | "search";
  text: string;
  sources?: Source[];
  pending?: boolean;
  interrupted?: boolean;
}
export interface SessionSnapshot {
  phase: Phase;
  muted: boolean;
  connected: boolean;
  micAvailable: boolean;
  activity: Activity;
  /** Incrémenté à chaque prise de parole de l'utilisateur (efface la réponse affichée). */
  userTurn?: number;
}
export interface SessionCallbacks {
  onSnapshot(snapshot: Partial<SessionSnapshot>): void;
  /** Ajoute ou met à jour (même id) un message du journal. */
  onMessage(message: ChatMessage): void;
  onError(message: string): void;
  onNotice(message: string): void;
  onLatency(ms: number): void;
  captureScreen(): Promise<string>;
}
export interface VoiceSession {
  connect(mode: SessionMode, voice: Voice): Promise<void>;
  sendText(text: string): void;
  sendImage(dataUrl: string, prompt: string): void;
  setMuted(muted: boolean): Promise<void>;
  setAudioEnabled(enabled: boolean): void;
  resumeAudio(): void;
  interrupt(): void;
  close(): void;
}
export type SessionFactory = (callbacks: SessionCallbacks) => VoiceSession;
