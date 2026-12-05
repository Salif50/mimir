export interface CaptureOptions { zoom?: boolean }

export interface ScreenCapture {
  readonly active: boolean;
  /** Libellé de la source choisie dans le sélecteur du navigateur (onglet, fenêtre…). */
  readonly label: string;
  start(): Promise<void>;
  capture(options?: CaptureOptions): Promise<string>;
  stop(): void;
  onEnded(callback: () => void): void;
}

const MAX_SIDE = 1600;
const FRAME_WAIT_MS = 2000;

export class BrowserScreenCapture implements ScreenCapture {
  private stream: MediaStream | null = null;
  private video: HTMLVideoElement | null = null;
  private ended = () => {};
  private generation = 0;

  get active(): boolean { return !!this.stream?.getVideoTracks().some((track) => track.readyState === "live"); }
  get label(): string { return this.stream?.getVideoTracks()[0]?.label ?? ""; }

  async start(): Promise<void> {
    const stream = await navigator.mediaDevices.getDisplayMedia({ video: { frameRate: 5 }, audio: false });
    this.stop();
    const generation = ++this.generation;
    this.stream = stream;
    this.video = document.createElement("video");
    this.video.muted = true;
    this.video.playsInline = true;
    this.video.srcObject = stream;
    await this.video.play().catch(() => {});
    stream.getVideoTracks()[0]?.addEventListener("ended", () => {
      if (generation !== this.generation) return;
      this.stop();
      this.ended();
    }, { once: true });
  }

  async capture({ zoom = false }: CaptureOptions = {}): Promise<string> {
    const generation = this.generation;
    const video = this.video;
    if (!this.active || !video) throw new Error("Aucun partage actif. Cliquez sur « Partager » et choisissez une fenêtre.");
    await waitForFrame(video);
    // Un partage arrêté ou remplacé pendant l'attente : la capture est abandonnée.
    if (generation !== this.generation || !this.active) throw new Error("Le partage a changé pendant la capture.");
    if (!video.videoWidth || !video.videoHeight) throw new Error("Aucune image reçue de la source partagée.");

    const crop = zoom ? 0.55 : 1;
    const sw = video.videoWidth * crop, sh = video.videoHeight * crop;
    const sx = (video.videoWidth - sw) / 2, sy = (video.videoHeight - sh) / 2;
    const ratio = Math.min(zoom ? 2 : 1, MAX_SIDE / Math.max(sw, sh));
    const width = Math.max(1, Math.round(sw * ratio));
    const height = Math.max(1, Math.round(sh * ratio));
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext("2d", { willReadFrequently: true });
    if (!context) throw new Error("Capture impossible dans ce navigateur.");
    context.drawImage(video, sx, sy, sw, sh, 0, 0, width, height);
    if (looksBlank(context, width, height)) throw new Error("La capture est noire ou vide. Vérifiez la fenêtre partagée ou l’autorisation d’enregistrement de l’écran de macOS.");
    return canvas.toDataURL("image/jpeg", 0.85);
  }

  stop(): void {
    this.generation++;
    this.stream?.getTracks().forEach((track) => track.stop());
    this.stream = null;
    if (this.video) { this.video.pause(); this.video.srcObject = null; }
    this.video = null;
  }

  onEnded(callback: () => void): void { this.ended = callback; }
}

function waitForFrame(video: HTMLVideoElement): Promise<void> {
  if (video.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA && video.videoWidth) return Promise.resolve();
  return new Promise((resolve, reject) => {
    const timer = window.setTimeout(() => { cleanup(); reject(new Error("Aucune image disponible pour le moment. Réessayez.")); }, FRAME_WAIT_MS);
    const ready = () => { cleanup(); resolve(); };
    const cleanup = () => { window.clearTimeout(timer); video.removeEventListener("loadeddata", ready); };
    video.addEventListener("loadeddata", ready);
  });
}

/** Échantillonne une grille de pixels : une image uniforme quasi noire est rejetée. */
function looksBlank(context: CanvasRenderingContext2D, width: number, height: number): boolean {
  try {
    const data = context.getImageData(0, 0, width, height).data;
    const step = Math.max(4, Math.floor(data.length / 4 / 2400)) * 4;
    let min = 255, max = 0;
    for (let i = 0; i < data.length; i += step) {
      const luminance = (data[i] * 2 + data[i + 1] * 5 + data[i + 2]) >> 3;
      if (luminance < min) min = luminance;
      if (luminance > max) max = luminance;
    }
    return max < 12 || max - min < 3;
  } catch {
    return false;
  }
}
