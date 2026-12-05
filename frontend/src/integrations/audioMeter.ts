export type MeterChannel = "input" | "output";

interface Tap { source: AudioNode; analyser: AnalyserNode; bins: Uint8Array<ArrayBuffer> }
export interface PreviewHandle { done: Promise<void>; stop(): void }

/**
 * Lit les niveaux audio localement (Web Audio) pour animer la scène, sans rien
 * écrire sur disque et sans modifier le son : la voix de Mimir est jouée telle
 * quelle par l'élément audio, ce qui garde l'annulation d'écho de Chrome efficace.
 * Les animations lisent ce module dans leur boucle : aucun rendu React par frame.
 */
class AudioMeter {
  private context: AudioContext | null = null;
  private taps: Record<MeterChannel, Tap | null> = { input: null, output: null };

  private ensureContext(): AudioContext | null {
    if (typeof window === "undefined" || !window.AudioContext) return null;
    this.context ??= new AudioContext();
    void this.context.resume().catch(() => {});
    return this.context;
  }

  /** Analyse un flux (micro ou voix distante) sans le restituer. */
  attach(channel: MeterChannel, stream: MediaStream): void {
    const context = this.ensureContext();
    if (!context) return;
    this.tap(channel, context.createMediaStreamSource(stream));
  }

  /** Joue un aperçu de voix, sans effet ; les animations suivent son niveau. */
  async playPreview(data: ArrayBuffer): Promise<PreviewHandle | null> {
    const context = this.ensureContext();
    if (!context) return null;
    const buffer = await context.decodeAudioData(data);
    const player = context.createBufferSource();
    player.buffer = buffer;
    player.connect(context.destination);
    this.tap("output", player);
    const done = new Promise<void>((resolve) => { player.onended = () => resolve(); });
    player.start();
    void done.then(() => {
      if (this.taps.output?.source === player) this.detach("output");
      player.disconnect();
    });
    return { done, stop: () => { try { player.stop(); } catch { /* déjà arrêté */ } } };
  }

  resume(): void { void this.context?.resume().catch(() => {}); }

  private tap(channel: MeterChannel, node: AudioNode): void {
    this.detach(channel);
    if (!this.context) return;
    const analyser = this.context.createAnalyser();
    analyser.fftSize = 256;
    analyser.smoothingTimeConstant = 0.72;
    node.connect(analyser);
    this.taps[channel] = { source: node, analyser, bins: new Uint8Array(analyser.frequencyBinCount) };
  }

  detach(channel: MeterChannel): void {
    const tap = this.taps[channel];
    if (!tap) return;
    // Ne coupe que la branche d'analyse : la source peut aussi jouer le son.
    try { tap.source.disconnect(tap.analyser); } catch { /* déjà déconnecté */ }
    tap.analyser.disconnect();
    this.taps[channel] = null;
  }

  /** Spectre courant (0-255) ou null si le canal est inactif. */
  bins(channel: MeterChannel): Uint8Array | null {
    const tap = this.taps[channel];
    if (!tap) return null;
    tap.analyser.getByteFrequencyData(tap.bins);
    return tap.bins;
  }

  /** Niveau 0..1 calculé sur les fréquences de la voix. */
  level(channel: MeterChannel): number {
    const bins = this.bins(channel);
    if (!bins) return 0;
    let sum = 0;
    const end = Math.min(bins.length, 48);
    for (let i = 2; i < end; i++) sum += bins[i];
    return Math.min(1, (sum / (end - 2) / 255) * 1.6);
  }

  release(): void {
    this.detach("input");
    this.detach("output");
    void this.context?.close().catch(() => {});
    this.context = null;
  }
}

export const meter = new AudioMeter();
