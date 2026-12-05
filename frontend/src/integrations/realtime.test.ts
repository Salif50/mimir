import { beforeEach, expect, test, vi } from "vitest";
import { RealtimeVoiceSession, type RealtimeDeps } from "./realtime";
import type { ChatMessage, SessionCallbacks, SessionSnapshot } from "../types";

class FakeChannel {
  readyState: RTCDataChannelState = "connecting";
  sent: any[] = [];
  onopen: (() => void) | null = null;
  onerror: (() => void) | null = null;
  onmessage: ((event: { data: string }) => void) | null = null;
  send(data: string) { this.sent.push(JSON.parse(data)); }
  close() { this.readyState = "closed"; }
  open() { this.readyState = "open"; this.onopen?.(); }
  emit(event: object) { this.onmessage?.({ data: JSON.stringify(event) }); }
  types() { return this.sent.map((event) => event.type); }
}

class FakePeer {
  channel = new FakeChannel();
  replaced: unknown[] = [];
  closed = false;
  connectionState = "new";
  ontrack: unknown = null;
  onconnectionstatechange: (() => void) | null = null;
  addTransceiver() { return { sender: { replaceTrack: async (track: unknown) => { this.replaced.push(track); } } }; }
  createDataChannel() { return this.channel; }
  async createOffer() { return { type: "offer", sdp: "v=0 offer" }; }
  async setLocalDescription() {}
  async setRemoteDescription() { queueMicrotask(() => this.channel.open()); }
  close() { this.closed = true; }
}

const track = () => ({ enabled: true, stop: vi.fn() });
const stream = () => { const t = track(); return { track: t, getAudioTracks: () => [t], getTracks: () => [t] } as any; };

let peer: FakePeer;
let snapshot: Partial<SessionSnapshot>;
let messages: Map<string, ChatMessage>;
let callbacks: SessionCallbacks;
let deps: RealtimeDeps;
let mic: any;

beforeEach(() => {
  peer = new FakePeer();
  snapshot = {};
  messages = new Map();
  mic = stream();
  callbacks = {
    onSnapshot: vi.fn((next) => Object.assign(snapshot, next)),
    onMessage: vi.fn((message) => messages.set(message.id, { ...messages.get(message.id), ...message })),
    onError: vi.fn(), onNotice: vi.fn(), onLatency: vi.fn(),
    captureScreen: vi.fn(async () => "data:image/jpeg;base64,frame"),
  };
  deps = {
    api: {
      session: vi.fn(async () => ({ token: "ek_1", model: "m", session_update: { type: "session.update", session: { type: "realtime" } } })),
      search: vi.fn(async () => ({ answer: "Python 3.15", sources: [{ title: "Python", url: "https://python.org/" }] })),
    },
    getUserMedia: vi.fn(async () => mic),
    createPeer: () => peer as unknown as RTCPeerConnection,
    fetchAnswer: vi.fn(async () => "v=0 answer"),
  };
});

async function connected(mode: "conversation" | "meeting" = "conversation") {
  const session = new RealtimeVoiceSession(callbacks, deps);
  await session.connect(mode, "cedar");
  return session;
}
const flush = () => new Promise((resolve) => setTimeout(resolve, 0));

test("connexion : jeton, offre SDP, session.update et écoute", async () => {
  await connected();
  expect(deps.fetchAnswer).toHaveBeenCalledWith("v=0 offer", "ek_1");
  expect(peer.channel.types()).toEqual(["session.update"]);
  expect(snapshot).toMatchObject({ phase: "listening", connected: true, micAvailable: true });
});

test("micro refusé : la session texte reste ouverte et l'accès peut être redemandé", async () => {
  deps.getUserMedia = vi.fn().mockRejectedValueOnce(new DOMException("no", "NotAllowedError")).mockResolvedValueOnce(mic);
  const session = await connected();
  expect(snapshot).toMatchObject({ connected: true, phase: "muted", micAvailable: false });
  expect(callbacks.onNotice).toHaveBeenCalledWith(expect.stringMatching(/Micro refusé/));
  session.sendText("Bonjour");
  expect(peer.channel.types().slice(-2)).toEqual(["conversation.item.create", "response.create"]);
  await session.setMuted(false);
  expect(peer.replaced).toEqual([mic.track]);
  expect(snapshot).toMatchObject({ muted: false, phase: "listening", micAvailable: true });
});

test("coupure micro : piste désactivée et tampon vidé", async () => {
  const session = await connected();
  await session.setMuted(true);
  expect(mic.track.enabled).toBe(false);
  expect(peer.channel.types()).toContain("input_audio_buffer.clear");
  expect(snapshot.phase).toBe("muted");
});

test("interruption : annule la réponse et vide l'audio WebRTC sans couper la lecture future", async () => {
  const session = await connected();
  peer.channel.emit({ type: "output_audio_buffer.started" });
  expect(snapshot.phase).toBe("speaking");
  session.interrupt();
  expect(peer.channel.types().slice(-2)).toEqual(["response.cancel", "output_audio_buffer.clear"]);
  expect(snapshot.phase).toBe("listening");
  peer.channel.emit({ type: "error", error: { code: "response_cancel_not_active", message: "x" } });
  expect(callbacks.onError).not.toHaveBeenCalled();
});

test("transcriptions diffusées et latence fin de parole → début audio", async () => {
  await connected();
  peer.channel.emit({ type: "input_audio_buffer.speech_stopped" });
  peer.channel.emit({ type: "conversation.item.input_audio_transcription.completed", item_id: "u1", transcript: "Quelle heure ?" });
  peer.channel.emit({ type: "response.output_audio_transcript.delta", item_id: "a1", delta: "Il est " });
  peer.channel.emit({ type: "response.output_audio_transcript.delta", item_id: "a1", delta: "midi." });
  peer.channel.emit({ type: "output_audio_buffer.started" });
  expect(messages.get("u1")).toMatchObject({ role: "user", text: "Quelle heure ?" });
  expect(messages.get("a1")).toMatchObject({ role: "assistant", text: "Il est midi.", pending: true });
  expect(callbacks.onLatency).toHaveBeenCalledTimes(1);
});

test("search_web : sources affichées, sortie d'outil puis une seule réponse, appel dédupliqué", async () => {
  await connected();
  const done = { type: "response.done", response: { status: "completed", output: [
    { type: "message", id: "m1", content: [{ transcript: "Je cherche." }] },
    { type: "function_call", name: "search_web", call_id: "c1", arguments: JSON.stringify({ query: "python" }) },
  ] } };
  peer.channel.emit(done);
  await flush(); await flush();
  peer.channel.emit(done);
  await flush();
  expect(deps.api.search).toHaveBeenCalledTimes(1);
  expect(messages.get("c1")).toMatchObject({ role: "search", text: "python", pending: false, sources: [{ url: "https://python.org/" }] });
  const types = peer.channel.types();
  expect(types.filter((type) => type === "response.create")).toHaveLength(1);
  const output = peer.channel.sent.find((event) => event.item?.type === "function_call_output");
  expect(JSON.parse(output.item.output).sources[0].url).toBe("https://python.org/");
});

test("capture_screen : image ajoutée avant la sortie d'outil, puis réponse", async () => {
  await connected();
  peer.channel.emit({ type: "response.done", response: { output: [{ type: "function_call", name: "capture_screen", call_id: "c2", arguments: "{}" }] } });
  await flush(); await flush();
  const sent = peer.channel.sent.slice(1);
  expect(sent[0].item.content[1]).toMatchObject({ type: "input_image", image_url: "data:image/jpeg;base64,frame" });
  expect(sent[1].item).toMatchObject({ type: "function_call_output", call_id: "c2" });
  expect(sent[2].type).toBe("response.create");
});

test("capture_screen sans partage : l'erreur est rendue au modèle", async () => {
  callbacks.captureScreen = vi.fn(async () => { throw new Error("Aucun partage actif"); });
  await connected();
  peer.channel.emit({ type: "response.done", response: { output: [{ type: "function_call", name: "capture_screen", call_id: "c3", arguments: "{}" }] } });
  await flush(); await flush();
  const output = peer.channel.sent.find((event) => event.item?.type === "function_call_output");
  expect(JSON.parse(output.item.output).error).toMatch(/Aucun partage/);
});

test("mode Réunion : texte par défaut, audio privé via session.update", async () => {
  const session = await connected("meeting");
  session.sendText("Résume");
  expect(peer.channel.sent.at(-1)).toMatchObject({ type: "response.create", response: { output_modalities: ["text"] } });
  session.setAudioEnabled(true);
  expect(peer.channel.sent.at(-1)).toMatchObject({ type: "session.update", session: { output_modalities: ["audio"] } });
  session.sendText("Encore");
  expect(peer.channel.sent.at(-1)).toMatchObject({ response: { output_modalities: ["audio"] } });
});

test("fermeture : pistes arrêtées, connexion fermée, résultats tardifs ignorés", async () => {
  let resolveSearch: (value: any) => void = () => {};
  deps.api.search = vi.fn(() => new Promise<any>((resolve) => { resolveSearch = resolve; }));
  const session = await connected();
  peer.channel.emit({ type: "response.done", response: { output: [{ type: "function_call", name: "search_web", call_id: "c4", arguments: JSON.stringify({ query: "lent" }) }] } });
  await flush();
  session.close();
  resolveSearch({ answer: "tard", sources: [{ title: "T", url: "https://t.example/" }] });
  await flush();
  expect(mic.track.stop).toHaveBeenCalled();
  expect(peer.closed).toBe(true);
  expect(messages.get("c4")?.sources).toBeUndefined();
  expect(snapshot).toMatchObject({ phase: "ready", connected: false });
});

test("connexion perdue : état d'erreur et ressources libérées", async () => {
  await connected();
  peer.connectionState = "failed";
  peer.onconnectionstatechange?.();
  expect(snapshot).toMatchObject({ connected: false, phase: "error" });
  expect(callbacks.onError).toHaveBeenCalledWith(expect.stringMatching(/nouvelle session/));
  expect(mic.track.stop).toHaveBeenCalled();
});

test("pendant une recherche, la fin de l'audio d'attente ne repasse pas en écoute", async () => {
  let resolveSearch: (value: any) => void = () => {};
  deps.api.search = vi.fn(() => new Promise<any>((resolve) => { resolveSearch = resolve; }));
  await connected();
  peer.channel.emit({ type: "output_audio_buffer.started" });
  peer.channel.emit({ type: "response.done", response: { output: [{ type: "function_call", name: "search_web", call_id: "c9", arguments: JSON.stringify({ query: "x y" }) }] } });
  await flush();
  peer.channel.emit({ type: "output_audio_buffer.stopped" });
  expect(snapshot).toMatchObject({ phase: "thinking", activity: "search" });
  resolveSearch({ answer: "ok", sources: [] });
  await flush(); await flush();
  expect(peer.channel.types().at(-1)).toBe("response.create");
});

test("jeton refusé : erreur remontée et micro libéré", async () => {
  deps.api.session = vi.fn(async () => { throw new Error("La clé OpenAI est invalide."); });
  const session = new RealtimeVoiceSession(callbacks, deps);
  await expect(session.connect("conversation", "cedar")).rejects.toThrow(/invalide/);
  expect(mic.track.stop).toHaveBeenCalled();
});
