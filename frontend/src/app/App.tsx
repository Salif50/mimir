import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { MicrophoneStage } from "./MicrophoneStage";
import { Headline } from "./Headline";
import { ConversationPanel } from "../features/conversation/ConversationPanel";
import { BrowserScreenCapture, type ScreenCapture } from "../features/capture/screenCapture";
import { api } from "../integrations/api";
import { meter, type PreviewHandle } from "../integrations/audioMeter";
import { RealtimeVoiceSession } from "../integrations/realtime";
import type { ChatMessage, SessionCallbacks, SessionFactory, SessionMode, SessionSnapshot, VoiceSession, Voice } from "../types";

type Health = "loading" | "ok" | "missing" | "offline";
interface Notice { text: string; tone: "info" | "error"; action?: { label: string; run(): void } }

const uid = () => crypto.randomUUID();
const defaultSessionFactory: SessionFactory = (callbacks) => new RealtimeVoiceSession(callbacks);
const defaultCaptureFactory = () => new BrowserScreenCapture();
const ANALYSIS_TAG = "[Capture jointe à ce message, prise à l’instant — analyse-la directement, sans appeler capture_screen.] ";
const MEETING_PROMPT = ANALYSIS_TAG + "C’est la slide actuellement visible dans la réunion. Résume-la en trois puces, signale un point faible ou ambigu, puis propose une question pertinente à poser. Si le texte est illisible, dis-le.";
const PERSONAL_PROMPT = ANALYSIS_TAG + "C’est ce qui est visible sur la fenêtre partagée. Analyse-le et aide-moi : l’essentiel, ce qui cloche, et la prochaine action utile.";
export const PREVIEW_LINE = "Bonjour, je suis Mimir. Pose-moi ta question, je t’écoute.";
export type VoicePreviewer = (voice: Voice) => Promise<PreviewHandle | null>;
const defaultPreviewer: VoicePreviewer = async (voice) => meter.playPreview(await api.previewVoice(voice));
const VOICES: { id: Voice; label: string }[] = [
  { id: "cedar", label: "Cedar · grave" }, { id: "marin", label: "Marin · claire" },
];

export function median(values: number[]): number {
  if (!values.length) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[middle] : Math.round((sorted[middle - 1] + sorted[middle]) / 2);
}
const formatMs = (ms: number) => ms >= 1000 ? `${(ms / 1000).toFixed(1).replace(".", ",")} s` : `${ms} ms`;
const formatClock = (seconds: number) => `${String(Math.floor(seconds / 60)).padStart(2, "0")}:${String(seconds % 60).padStart(2, "0")}`;
const hostOf = (url: string) => { try { return new URL(url).hostname.replace(/^www\./, ""); } catch { return url; } };
const isTyping = (target: EventTarget | null) => target instanceof HTMLElement && (target.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName));

export default function App({ sessionFactory = defaultSessionFactory, captureFactory = defaultCaptureFactory, previewer = defaultPreviewer }: {
  sessionFactory?: SessionFactory; captureFactory?: () => ScreenCapture; previewer?: VoicePreviewer;
}) {
  const [snapshot, setSnapshot] = useState<SessionSnapshot>({ phase: "ready", muted: false, connected: false, micAvailable: true, activity: null, userTurn: 0 });
  const [health, setHealth] = useState<Health>("loading");
  const [mode, setMode] = useState<SessionMode>("conversation");
  const [voice, setVoice] = useState<Voice>("cedar");
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [panel, setPanel] = useState(false);
  const [sharing, setSharing] = useState(false);
  const [shareLabel, setShareLabel] = useState("");
  const [zoom, setZoom] = useState(false);
  const [meetingAudio, setMeetingAudio] = useState(false);
  const [fullscreen, setFullscreen] = useState(false);
  const [notice, setNotice] = useState<Notice | null>(null);
  const [latencies, setLatencies] = useState<number[]>([]);
  const [startedAt, setStartedAt] = useState<number | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const [preview, setPreview] = useState<"idle" | "loading" | "playing">("idle");
  const previewHandle = useRef<PreviewHandle | null>(null);
  const previewRun = useRef(0);
  const session = useRef<VoiceSession | null>(null);
  const generation = useRef(0);
  const visualBusy = useRef(false);
  const answerTurns = useRef(new Map<string, number>());
  const turnRef = useRef(0);
  const zoomRef = useRef(zoom);
  zoomRef.current = zoom;
  turnRef.current = snapshot.userTurn ?? 0;
  const capture = useMemo(captureFactory, [captureFactory]);

  const patch = useCallback((next: Partial<SessionSnapshot>) => setSnapshot((current) => ({ ...current, ...next })), []);
  const upsert = useCallback((message: ChatMessage) => {
    if ((message.role === "assistant" || message.role === "search") && !answerTurns.current.has(message.id)) answerTurns.current.set(message.id, turnRef.current);
    setMessages((current) => {
      const index = current.findIndex((item) => item.id === message.id);
      if (index === -1) return [...current, message];
      const copy = current.slice(); copy[index] = { ...copy[index], ...message }; return copy;
    });
  }, []);

  const checkHealth = useCallback(async () => {
    try {
      const data = await api.health();
      setHealth(data.real_available ? "ok" : "missing");
      if (data.voice) setVoice(data.voice);
      if (!data.real_available) setNotice({ tone: "error", text: "Clé API absente : renseignez OPENAI_API_KEY dans le fichier .env puis relancez Mimir." });
    } catch {
      setHealth("offline");
      setNotice({ tone: "error", text: "Serveur Mimir injoignable. Lancez ./scripts/start_mimir.command puis réessayez.", action: { label: "Réessayer", run: () => { setNotice(null); void checkHealth(); } } });
    }
  }, []);

  useEffect(() => {
    void checkHealth();
    const onFullscreen = () => setFullscreen(!!document.fullscreenElement);
    document.addEventListener("fullscreenchange", onFullscreen);
    capture.onEnded(() => {
      setSharing(false); setShareLabel("");
      setNotice({ tone: "info", text: "Le partage d’écran s’est arrêté. Cliquez sur Partager pour en lancer un nouveau." });
    });
    return () => { document.removeEventListener("fullscreenchange", onFullscreen); session.current?.close(); capture.stop(); };
  }, [capture, checkHealth]);

  useEffect(() => {
    if (!startedAt) return;
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [startedAt]);

  /** Les rappels d'une session terminée sont ignorés : aucun résultat tardif n'est présenté. */
  const callbacksFor = (id: number): SessionCallbacks => {
    const live = () => id === generation.current;
    return {
      onSnapshot: (next) => { if (live()) patch(next); },
      onMessage: (message) => { if (live()) upsert(message); },
      onError: (text) => { if (live()) setNotice({ tone: "error", text }); },
      onNotice: (text) => {
        if (!live()) return;
        const action = /son/.test(text) ? { label: "Activer le son", run: () => { session.current?.resumeAudio(); setNotice(null); } } : undefined;
        setNotice({ tone: "info", text, action });
      },
      onLatency: (ms) => { if (live()) setLatencies((current) => [...current.slice(-19), ms]); },
      captureScreen: () => grabFrame(),
    };
  };

  const grabFrame = async (): Promise<string> => {
    if (!capture.active) throw new Error("Aucun partage actif : demande à l’utilisateur de cliquer sur « Partager » et de choisir la fenêtre.");
    if (visualBusy.current) throw new Error("Une analyse visuelle est déjà en cours.");
    visualBusy.current = true;
    try { return await capture.capture({ zoom: zoomRef.current }); }
    finally { visualBusy.current = false; }
  };

  const pending = useRef<Promise<boolean> | null>(null);
  const start = (): Promise<boolean> => {
    if (pending.current) return pending.current;
    const attempt = connectSession().finally(() => { if (pending.current === attempt) pending.current = null; });
    pending.current = attempt;
    return attempt;
  };

  const stopPreview = () => {
    previewRun.current++;
    previewHandle.current?.stop();
    previewHandle.current = null;
    setPreview("idle");
  };

  const playPreview = async () => {
    if (preview !== "idle") { stopPreview(); return; }
    if (health !== "ok") { void checkHealth(); return; }
    const run = ++previewRun.current;
    setPreview("loading");
    try {
      const handle = await previewer(voice);
      if (run !== previewRun.current) { handle?.stop(); return; }
      if (!handle) throw new Error("Lecture audio indisponible dans ce navigateur.");
      previewHandle.current = handle;
      setPreview("playing");
      await handle.done;
      if (run === previewRun.current) { previewHandle.current = null; setPreview("idle"); }
    } catch (error) {
      if (run !== previewRun.current) return;
      setPreview("idle");
      setNotice({ tone: "error", text: error instanceof Error ? error.message : "Aperçu de la voix impossible." });
    }
  };

  const connectSession = async (): Promise<boolean> => {
    if (health === "missing" || health === "offline") { void checkHealth(); return false; }
    if (previewRun.current) stopPreview();
    session.current?.close();
    const id = ++generation.current;
    const next = sessionFactory(callbacksFor(id));
    session.current = next;
    setNotice(null);
    setMeetingAudio(false);
    try {
      await next.connect(mode, voice);
      if (id !== generation.current) return false;
      setStartedAt(Date.now()); setNow(Date.now());
      return true;
    } catch (error) {
      if (id !== generation.current) return false;
      next.close();
      session.current = null;
      generation.current++;
      patch({ phase: "error", connected: false, activity: null });
      setNotice({ tone: "error", text: error instanceof Error ? error.message : "Connexion impossible.", action: { label: "Réessayer", run: () => void start() } });
      return false;
    }
  };

  const end = () => {
    generation.current++;
    pending.current = null;
    session.current?.close();
    session.current = null;
    capture.stop();
    setSharing(false); setShareLabel(""); setMeetingAudio(false); setStartedAt(null); setNotice(null);
    patch({ phase: "ready", connected: false, muted: false, activity: null });
  };

  const toggleMute = async () => {
    if (!session.current) return;
    await session.current.setMuted(!snapshot.muted);
  };

  const share = async () => {
    try {
      await capture.start();
      setSharing(true); setShareLabel(capture.label);
      setNotice({ tone: "info", text: "Fenêtre partagée. Une image n’est envoyée qu’au moment d’une analyse." });
    } catch (error) {
      const cancelled = error instanceof DOMException && error.name === "NotAllowedError";
      setSharing(capture.active);
      setNotice({ tone: cancelled ? "info" : "error", text: cancelled ? "Partage annulé." : "Impossible de partager cette source. Vérifiez l’autorisation « Enregistrement de l’écran » de macOS pour Chrome." });
    }
  };

  const analyze = async () => {
    const current = session.current;
    const id = generation.current;
    if (!current || !snapshot.connected) { setNotice({ tone: "info", text: "Démarrez d’abord la session." }); return; }
    if (!capture.active) { setNotice({ tone: "info", text: "Cliquez d’abord sur Partager et choisissez une fenêtre ou un onglet." }); return; }
    patch({ phase: "thinking", activity: "vision", userTurn: (snapshot.userTurn ?? 0) + 1 });
    try {
      const image = await grabFrame();
      if (id !== generation.current || !capture.active) return;
      current.sendImage(image, mode === "meeting" ? MEETING_PROMPT : PERSONAL_PROMPT);
      upsert({ id: uid(), role: "system", text: zoom ? "Capture zoomée envoyée pour analyse." : "Capture envoyée pour analyse." });
    } catch (error) {
      if (id !== generation.current) return;
      patch({ phase: snapshot.muted ? "muted" : "listening", activity: null });
      setNotice({ tone: "error", text: error instanceof Error ? error.message : "Capture impossible." });
    }
  };

  const send = async (text: string) => {
    upsert({ id: uid(), role: "user", text });
    if (!session.current || !snapshot.connected) {
      const ok = await start();
      if (!ok) return;
    }
    setSnapshot((current) => ({ ...current, userTurn: (current.userTurn ?? 0) + 1 }));
    try { session.current?.sendText(text); }
    catch (error) { setNotice({ tone: "error", text: error instanceof Error ? error.message : "Envoi impossible." }); }
  };

  const toggleFullscreen = async () => {
    try { if (document.fullscreenElement) await document.exitFullscreen(); else await document.documentElement.requestFullscreen(); }
    catch { setNotice({ tone: "error", text: "Le navigateur a refusé le plein écran." }); }
  };

  const changeMode = (next: SessionMode) => {
    if (next === mode) return;
    if (snapshot.connected) { setNotice({ tone: "info", text: "Raccrochez avant de changer de mode." }); return; }
    setMode(next);
  };

  const toggleMeetingAudio = () => { const next = !meetingAudio; setMeetingAudio(next); session.current?.setAudioEnabled(next); };

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (isTyping(event.target) || event.metaKey || event.ctrlKey || event.altKey) return;
      const key = event.key.toLowerCase();
      if (key === "m" && snapshot.connected) void toggleMute();
      else if (key === "a" && snapshot.connected && sharing) void analyze();
      else if (key === "h") setPanel((open) => !open);
      else if (key === " " && snapshot.phase === "speaking") { event.preventDefault(); session.current?.interrupt(); }
      else if (key === "f") void toggleFullscreen();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const { phase, activity, connected } = snapshot;
  const lastAssistant = [...messages].reverse().find((message) => message.role === "assistant");
  // La réponse reste à l'écran jusqu'à la prochaine prise de parole.
  const answer = connected && lastAssistant && answerTurns.current.get(lastAssistant.id) === (snapshot.userTurn ?? 0) ? lastAssistant : null;
  const previewing = !connected && preview !== "idle";
  const voiceLabel = VOICES.find((item) => item.id === voice)?.label.split(" ·")[0] ?? voice;
  const kickerLive = phase === "thinking"
    ? activity === "search" ? "Mimir cherche…" : activity === "vision" ? "Mimir regarde…" : "Mimir réfléchit…"
    : answer && (phase === "speaking" || answer.pending) ? "Mimir répond…"
    : { ready: health === "ok" ? "Mimir est en veille" : health === "missing" ? "Prêt à vous retrouver" : "Mimir en veille", connecting: "Connexion…", listening: "Mimir t’écoute…", speaking: "Mimir répond…", muted: "Micro coupé", error: "Incident" }[phase];
  const kicker = previewing ? (preview === "loading" ? `Préparation de la voix ${voiceLabel}…` : `Aperçu · voix ${voiceLabel}`) : kickerLive;
  const idleLineLive = phase === "thinking"
    ? activity === "search" ? "Je fouille le Web pour vous…" : activity === "vision" ? "J’observe votre écran…" : "Laissez-moi réfléchir…"
    : {
      ready: health === "missing" ? "Un petit réglage et nous pourrons parler." : health === "offline" ? "Le serveur Mimir ne répond pas." : "Réveillez-moi, puis posez votre question.",
      connecting: "Connexion en cours…",
      listening: "Je vous écoute, posez-moi votre question.",
      speaking: "…",
      muted: snapshot.micAvailable ? "Micro coupé. Écrivez-moi dans l’historique." : "Micro indisponible. Écrivez-moi dans l’historique.",
      error: "Un incident est survenu.",
    }[phase];
  const idleLine = previewing ? (preview === "playing" ? PREVIEW_LINE : "…") : idleLineLive;
  const headline = !previewing && answer?.text.trim() ? answer.text : idleLine;
  const typing = !!answer || (previewing && preview === "playing");
  const stagePhase = previewing && preview === "playing" ? "speaking" : previewing ? "thinking" : phase;
  const typingRate = mode === "meeting" && !meetingAudio ? 70 : 18;
  const elapsed = startedAt ? Math.max(0, Math.floor((now - startedAt) / 1000)) : 0;
  const lastLatency = latencies[latencies.length - 1];
  const canStart = health === "ok";
  const lastSearch = [...messages].reverse().find((message) => message.role === "search");
  const liveSources = connected && lastSearch?.sources?.length && answerTurns.current.get(lastSearch.id) === (snapshot.userTurn ?? 0) ? lastSearch.sources.slice(0, 4) : [];

  return <main className={`app phase-${phase} mode-${mode} ${panel ? "panel-open" : ""}`}>
    <div className="backdrop" aria-hidden="true" />

    <header className="topbar">
      <div className="brand">
        <span className="wordmark">Mimir</span>
        <span className={`live-tag ${connected ? "on" : ""}`}>{connected ? "En direct" : health === "offline" ? "En veille" : "Hors session"}</span>
        {connected && <span className="session-clock">{formatClock(elapsed)}</span>}
      </div>
      <div className="top-actions">
        <div className="segmented" role="group" aria-label="Mode de session">
          <button aria-pressed={mode === "conversation"} onClick={() => changeMode("conversation")}>Conversation</button>
          <button aria-pressed={mode === "meeting"} onClick={() => changeMode("meeting")}>Réunion</button>
        </div>
        <label className="voice-select"><span className="sr-only">Voix</span>
          <select value={voice} onChange={(event) => { stopPreview(); setVoice(event.target.value as Voice); }} disabled={connected} aria-label="Voix">
            {VOICES.map((item) => <option key={item.id} value={item.id}>{item.label}</option>)}
          </select>
        </label>
        {!connected && <button className="chip listen" onClick={() => void playPreview()} disabled={health !== "ok"} aria-pressed={preview !== "idle"} title="Écouter la voix choisie avant de commencer">
          {preview === "loading" ? "Chargement…" : preview === "playing" ? "Arrêter" : "▶ Écouter"}
        </button>}
        <button className="chip" onClick={toggleFullscreen} title="Plein écran (F)">{fullscreen ? "Quitter le plein écran" : "Plein écran"}</button>
      </div>
    </header>

    {sharing && <div className="sharing-badge" role="status">
      <span className="dot" aria-hidden="true" /> Partage actif{shareLabel && <small>{shareLabel.slice(0, 34)}</small>}
      <button className="chip mini" aria-pressed={zoom} onClick={() => setZoom(!zoom)} title="Zoom sur le centre de la fenêtre partagée">Zoom</button>
    </div>}

    <section className="stage" aria-label="Scène vocale Mimir">
      <MicrophoneStage phase={stagePhase} />
      <p className="kicker" role="status" aria-live="polite">{kicker}</p>
      <Headline text={headline} typing={typing} rate={typingRate} />
      {liveSources.length > 0 && <ul className="live-sources" aria-label="Sources citées">
        {liveSources.map((source, index) => <li key={source.url}><a href={source.url} target="_blank" rel="noopener noreferrer"><b>{index + 1}</b>{hostOf(source.url)}</a></li>)}
      </ul>}
      {latencies.length > 0 && <p className="latency" aria-label="Latence de la voix">
        Latence {formatMs(lastLatency)} · médiane {formatMs(median(latencies))} · max {formatMs(Math.max(...latencies))} · {latencies.length} tours
      </p>}
    </section>

    {notice && <div className={`notice ${notice.tone}`} role="alert">
      <span>{notice.text}</span>
      {notice.action && <button className="notice-action" onClick={notice.action.run}>{notice.action.label}</button>}
      <button className="notice-close" onClick={() => setNotice(null)} aria-label="Fermer le message">×</button>
    </div>}

    <nav className="controls" aria-label="Commandes Mimir">
      {connected ? <>
        <button className="control" onClick={() => void toggleMute()} aria-pressed={snapshot.muted} title="Micro (M)">
          {snapshot.muted ? (snapshot.micAvailable ? "Réactiver le micro" : "Autoriser le micro") : "Couper le micro"}
        </button>
        <button className="control" onClick={() => void share()} aria-pressed={sharing}>{sharing ? "Changer de fenêtre" : "Partager"}</button>
        <button className="control" onClick={() => void analyze()} disabled={!sharing || (phase === "thinking" && activity === "vision")} title="Analyser (A)">Analyser</button>
        {phase === "speaking" && <button className="control" onClick={() => session.current?.interrupt()} title="Interrompre (Espace)">Interrompre</button>}
        {mode === "meeting" && <button className="control" onClick={toggleMeetingAudio} aria-pressed={meetingAudio} title="Réponse orale : utilisez un casque">{meetingAudio ? "Couper l’audio" : "Audio privé"}</button>}
        <button className="control" onClick={() => setPanel(!panel)} aria-expanded={panel} title="Historique (H)">Historique</button>
        <button className="control hangup" onClick={end}>Raccrocher</button>
      </> : <>
        <button className="control" onClick={() => void share()} aria-pressed={sharing}>{sharing ? "Changer de fenêtre" : "Partager"}</button>
        <button className="control" onClick={() => setPanel(!panel)} aria-expanded={panel} title="Historique (H)">Historique</button>
        <button className="control ignite" onClick={() => void start()} disabled={!canStart || phase === "connecting"}>
          {phase === "connecting" ? "Connexion…" : phase === "error" ? "Nouvelle session" : "Démarrer"}
        </button>
      </>}
    </nav>

    <footer className="disclaimer">
      <span className="badge">Mimir</span>
      <span>Mimir peut se tromper : vérifiez les sources citées. Voix, textes et captures demandées sont traités à distance uniquement pendant une session.</span>
    </footer>

    <ConversationPanel
      open={panel} messages={messages} disabled={!canStart}
      placeholder={connected ? "Écrire à Mimir…" : "Écrire pour démarrer une session…"}
      onClose={() => setPanel(false)} onSend={(text) => void send(text)}
    />
  </main>;
}
