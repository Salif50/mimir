import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import App, { median } from "./App";
import type { ScreenCapture } from "../features/capture/screenCapture";
import type { SessionCallbacks, SessionMode, VoiceSession } from "../types";

class FakeCapture implements ScreenCapture {
  active = false;
  label = "Onglet Google Meet";
  ended = () => {};
  start = vi.fn(async () => { this.active = true; });
  capture = vi.fn(async () => "data:image/jpeg;base64,frame");
  stop = vi.fn(() => { this.active = false; });
  onEnded(callback: () => void) { this.ended = () => { this.active = false; callback(); }; }
}

class FakeSession implements VoiceSession {
  static last: FakeSession | null = null;
  mode: SessionMode | null = null;
  texts: string[] = [];
  images: string[] = [];
  closed = false;
  audio: boolean[] = [];
  constructor(public callbacks: SessionCallbacks) { FakeSession.last = this; }
  async connect(mode: SessionMode) { this.mode = mode; this.callbacks.onSnapshot({ phase: "listening", connected: true, micAvailable: true }); }
  sendText(text: string) { this.texts.push(text); }
  sendImage(image: string, prompt: string) { this.images.push(prompt); }
  async setMuted(muted: boolean) { this.callbacks.onSnapshot({ muted, phase: muted ? "muted" : "listening" }); }
  setAudioEnabled(enabled: boolean) { this.audio.push(enabled); }
  resumeAudio() {}
  interrupt() { this.callbacks.onSnapshot({ phase: "listening" }); }
  close() { this.closed = true; }
}

const health = (real: boolean) => vi.fn(async () => new Response(JSON.stringify({ status: "ok", real_available: real, voice: "cedar" }), { status: 200, headers: { "Content-Type": "application/json" } }));
const factory = (callbacks: SessionCallbacks) => new FakeSession(callbacks);

beforeEach(() => { FakeSession.last = null; vi.stubGlobal("fetch", health(true)); });
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

async function startSession() {
  const start = await screen.findByRole("button", { name: /Démarrer/ });
  await waitFor(() => expect(start).toBeEnabled());
  fireEvent.click(start);
  await screen.findByText("Mimir t’écoute…");
}

test("aucun libellé de mode démo ni de fournisseur n'est affiché", async () => {
  render(<App sessionFactory={factory} captureFactory={() => new FakeCapture()} />);
  await screen.findByText("Hors session");
  expect(screen.getByRole("img", { name: "Avatar de Mimir, assistant vocal" })).toBeInTheDocument();
  expect(screen.queryByText(/démo/i)).not.toBeInTheDocument();
  expect(screen.queryByText(/OpenAI/)).not.toBeInTheDocument();
});

test("sans clé : Démarrer est désactivé et l'erreur est explicite", async () => {
  vi.stubGlobal("fetch", health(false));
  render(<App sessionFactory={factory} captureFactory={() => new FakeCapture()} />);
  expect(await screen.findByText(/Clé API absente/)).toBeInTheDocument();
  expect(screen.getByRole("button", { name: /Démarrer/ })).toBeDisabled();
  expect(screen.getByText("Hors session")).toBeInTheDocument();
});

test("démarre, coupe le micro sans fermer la session, puis termine", async () => {
  render(<App sessionFactory={factory} captureFactory={() => new FakeCapture()} />);
  await startSession();
  fireEvent.click(screen.getByRole("button", { name: /Couper le micro/ }));
  expect(await screen.findByText("Micro coupé")).toBeInTheDocument();
  expect(FakeSession.last!.closed).toBe(false);
  fireEvent.click(screen.getByRole("button", { name: /Raccrocher/ }));
  expect(FakeSession.last!.closed).toBe(true);
  expect(screen.getByText("Mimir est en veille")).toBeInTheDocument();
});

test("le texte démarre une session si besoin et part dans la session réelle", async () => {
  render(<App sessionFactory={factory} captureFactory={() => new FakeCapture()} />);
  await screen.findByText("Hors session");
  fireEvent.click(screen.getByRole("button", { name: /Historique/ }));
  fireEvent.change(screen.getByLabelText("Message"), { target: { value: "Bonjour Mimir" } });
  fireEvent.click(screen.getByRole("button", { name: "Envoyer" }));
  await waitFor(() => expect(FakeSession.last?.texts).toEqual(["Bonjour Mimir"]));
  expect(screen.getByText("Bonjour Mimir")).toBeInTheDocument();
});

test("les messages diffusés sont mis à jour en place et les sources sont cliquables", async () => {
  render(<App sessionFactory={factory} captureFactory={() => new FakeCapture()} />);
  await startSession();
  const callbacks = FakeSession.last!.callbacks;
  act(() => callbacks.onMessage({ id: "r1", role: "assistant", text: "Bonjour", pending: true }));
  act(() => callbacks.onMessage({ id: "r1", role: "assistant", text: "Bonjour Salif.", pending: false }));
  act(() => callbacks.onMessage({ id: "s1", role: "search", text: "python", sources: [{ title: "Python.org", url: "https://www.python.org/" }] }));
  fireEvent.click(screen.getByRole("button", { name: /Historique/ }));
  const history = within(screen.getByLabelText("Historique"));
  expect(history.getAllByText("Bonjour Salif.")).toHaveLength(1);
  const link = history.getByRole("link", { name: /Python.org/ });
  expect(link).toHaveAttribute("href", "https://www.python.org/");
  expect(link).toHaveAttribute("target", "_blank");
});

test("les résultats tardifs d'une session terminée sont ignorés", async () => {
  render(<App sessionFactory={factory} captureFactory={() => new FakeCapture()} />);
  await startSession();
  const stale = FakeSession.last!.callbacks;
  fireEvent.click(screen.getByRole("button", { name: /Raccrocher/ }));
  act(() => stale.onMessage({ id: "late", role: "assistant", text: "Réponse tardive" }));
  act(() => stale.onSnapshot({ phase: "speaking", connected: true }));
  expect(screen.queryByText("Réponse tardive")).not.toBeInTheDocument();
  expect(screen.getByText("Mimir est en veille")).toBeInTheDocument();
});

test("partage, analyse de la frame courante, puis arrêt du partage via le navigateur", async () => {
  const capture = new FakeCapture();
  render(<App sessionFactory={factory} captureFactory={() => capture} />);
  await startSession();
  fireEvent.click(screen.getByRole("button", { name: /Partager/ }));
  expect(await screen.findByText("Partage actif")).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: /Analyser/ }));
  await waitFor(() => expect(FakeSession.last!.images).toHaveLength(1));
  expect(screen.getByRole("button", { name: /Analyser/ })).toBeDisabled();
  act(() => FakeSession.last!.callbacks.onSnapshot({ phase: "listening", activity: null }));
  fireEvent.click(screen.getByRole("button", { name: /Analyser/ }));
  await waitFor(() => expect(FakeSession.last!.images).toHaveLength(2));
  expect(capture.capture).toHaveBeenCalledTimes(2);
  act(() => capture.ended());
  await waitFor(() => expect(screen.queryByText("Partage actif")).not.toBeInTheDocument());
  expect(screen.getByRole("button", { name: /Analyser/ })).toBeDisabled();
  await expect(FakeSession.last!.callbacks.captureScreen()).rejects.toThrow(/Partager/);
});

test("annuler le sélecteur d'écran laisse l'interface utilisable", async () => {
  const capture = new FakeCapture();
  capture.start = vi.fn(async () => { throw new DOMException("cancel", "NotAllowedError"); });
  render(<App sessionFactory={factory} captureFactory={() => capture} />);
  fireEvent.click(await screen.findByRole("button", { name: /Partager/ }));
  expect(await screen.findByText("Partage annulé.")).toBeInTheDocument();
  expect(screen.queryByText("Partage actif")).not.toBeInTheDocument();
});

test("mode Réunion : retour privé en texte et audio privé activable", async () => {
  render(<App sessionFactory={factory} captureFactory={() => new FakeCapture()} />);
  fireEvent.click(await screen.findByRole("button", { name: "Réunion" }));
  expect(screen.getByRole("button", { name: "Réunion" })).toHaveAttribute("aria-pressed", "true");
  await startSession();
  expect(FakeSession.last!.mode).toBe("meeting");
  fireEvent.click(screen.getByRole("button", { name: /Audio privé/ }));
  expect(FakeSession.last!.audio).toEqual([true]);
  fireEvent.click(screen.getByRole("button", { name: "Réunion" }));
});

test("erreur de connexion : message actionnable et nouvelle session possible", async () => {
  let attempts = 0;
  const failing = (callbacks: SessionCallbacks) => {
    const session = new FakeSession(callbacks);
    session.connect = async (mode) => { if (++attempts === 1) throw new Error("Réseau indisponible."); session.mode = mode; callbacks.onSnapshot({ phase: "listening", connected: true }); };
    return session;
  };
  render(<App sessionFactory={failing} captureFactory={() => new FakeCapture()} />);
  const start = await screen.findByRole("button", { name: /Démarrer/ });
  await waitFor(() => expect(start).toBeEnabled());
  fireEvent.click(start);
  expect(await screen.findByText("Réseau indisponible.")).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: /Nouvelle session/ }));
  expect(await screen.findByText("Mimir t’écoute…")).toBeInTheDocument();
});

test("latence : médiane et maximum affichés", async () => {
  render(<App sessionFactory={factory} captureFactory={() => new FakeCapture()} />);
  await startSession();
  const callbacks = FakeSession.last!.callbacks;
  [900, 700, 1300].forEach((ms) => act(() => callbacks.onLatency(ms)));
  expect(screen.getByText(/médiane 900 ms · max 1,3 s · 3 tours/)).toBeInTheDocument();
});

test("la réponse de Mimir s'affiche en grand puis s'efface à la prise de parole suivante", async () => {
  render(<App sessionFactory={factory} captureFactory={() => new FakeCapture()} />);
  await startSession();
  const callbacks = FakeSession.last!.callbacks;
  act(() => callbacks.onMessage({ id: "a1", role: "assistant", text: "Le puits a parlé.", pending: false }));
  await waitFor(() => expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Le puits a parlé."));
  act(() => callbacks.onSnapshot({ phase: "listening", userTurn: 1 }));
  expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Je vous écoute, posez-moi votre question.");
  expect(median([1, 2, 3, 4])).toBe(3);
});

test("un texte envoyé pendant la connexion n'ouvre pas une seconde session", async () => {
  let release: () => void = () => {};
  let created = 0;
  const slow = (callbacks: SessionCallbacks) => {
    created++;
    const session = new FakeSession(callbacks);
    session.connect = (mode) => new Promise<void>((resolve) => { release = () => { session.mode = mode; callbacks.onSnapshot({ phase: "listening", connected: true }); resolve(); }; });
    return session;
  };
  render(<App sessionFactory={slow} captureFactory={() => new FakeCapture()} />);
  const start = await screen.findByRole("button", { name: /Démarrer/ });
  await waitFor(() => expect(start).toBeEnabled());
  fireEvent.click(start);
  fireEvent.click(screen.getByRole("button", { name: /Historique/ }));
  fireEvent.change(screen.getByLabelText("Message"), { target: { value: "Vite" } });
  fireEvent.click(screen.getByRole("button", { name: "Envoyer" }));
  await act(async () => release());
  await waitFor(() => expect(FakeSession.last!.texts).toEqual(["Vite"]));
  expect(created).toBe(1);
});

test("aperçu de voix : lecture de la voix choisie, arrêt, puis démarrage normal", async () => {
  let finish: () => void = () => {};
  const stop = vi.fn();
  const previewer = vi.fn(async () => ({ done: new Promise<void>((resolve) => { finish = resolve; }), stop }));
  render(<App sessionFactory={factory} captureFactory={() => new FakeCapture()} previewer={previewer} />);
  await screen.findByText("Hors session");
  fireEvent.change(screen.getByLabelText("Voix"), { target: { value: "marin" } });
  fireEvent.click(screen.getByRole("button", { name: /Écouter/ }));
  expect(await screen.findByText(/Aperçu · voix Marin/)).toBeInTheDocument();
  expect(previewer).toHaveBeenCalledWith("marin");
  fireEvent.click(screen.getByRole("button", { name: "Arrêter" }));
  expect(stop).toHaveBeenCalled();
  expect(screen.getByText("Mimir est en veille")).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: /Écouter/ }));
  await screen.findByText(/Aperçu · voix Marin/);
  await act(async () => finish());
  await screen.findByText("Mimir est en veille");
  await startSession();
  expect(screen.queryByRole("button", { name: /Écouter/ })).not.toBeInTheDocument();
});

test("aperçu de voix en échec : message clair", async () => {
  const previewer = vi.fn(async () => { throw new Error("Limite OpenAI atteinte. Patientez puis réessayez."); });
  render(<App sessionFactory={factory} captureFactory={() => new FakeCapture()} previewer={previewer} />);
  await screen.findByText("Hors session");
  fireEvent.click(screen.getByRole("button", { name: /Écouter/ }));
  expect(await screen.findByText(/Limite OpenAI atteinte/)).toBeInTheDocument();
});
