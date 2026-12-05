import { useEffect, useRef } from "react";
import { meter } from "../integrations/audioMeter";
import type { Phase } from "../types";

export function prefersReducedMotion(): boolean {
  return typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;
}

/** Niveau réel : micro pendant l'écoute, voix de Mimir pendant la réponse. */
export function liveLevel(phase: Phase): number {
  if (phase === "speaking") return meter.level("output");
  if (phase === "listening") return meter.level("input");
  return 0;
}

// Cuivre et violet, en finesse pour laisser le personnage au premier plan.
const PALETTE = ["#f2b37b", "#ad91ff", "#f6d3ad", "#8064dd", "#d8b4ff", "#c58b66", "#b7a5f5", "#f0c38e", "#ffffff"];
const ERROR_PALETTE = ["#ff5a6e", "#ff8a7a", "#ff6b8b"];

interface Strand { seed: number; harmonics: { k: number; a: number; w: number; p: number }[]; color: number; scale: number }

function strands(count: number): Strand[] {
  let seed = 11;
  const random = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
  return Array.from({ length: count }, (_, index) => ({
    seed: random() * 100,
    color: index,
    scale: .9 + random() * .22,
    harmonics: [2, 3, 4, 5, 7].map((k) => ({ k, a: (.4 + random()) / k, w: (.25 + random() * .6) * (random() > .5 ? 1 : -1), p: random() * Math.PI * 2 })),
  }));
}

/**
 * Le micro reste parfaitement immobile : seuls les filaments qui l'enlacent vivent.
 * Calme au repos, ils se tordent et s'illuminent avec la voix réelle.
 */
export function MicrophoneStage({ phase }: { phase: Phase }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const phaseRef = useRef(phase);
  phaseRef.current = phase;

  useEffect(() => {
    const canvas = ref.current;
    const context = canvas?.getContext("2d");
    if (!canvas || !context) return;
    const reduced = prefersReducedMotion();
    const loops = strands(reduced ? 5 : 9);
    let size = 0, frame = 0, visible = true, energy = 0, clock = 0, last = performance.now();

    const resize = () => {
      const ratio = Math.min(devicePixelRatio || 1, 2);
      size = canvas.clientWidth;
      canvas.width = Math.round(size * ratio); canvas.height = Math.round(size * ratio);
      context.setTransform(ratio, 0, 0, ratio, 0, 0);
    };

    const draw = (time: number) => {
      if (!visible) return;
      const dt = Math.min(64, time - last); last = time;
      const current = phaseRef.current;
      const level = liveLevel(current);
      energy += (level - energy) * (level > energy ? .3 : .06);
      const speed = current === "connecting" ? 3.2 : current === "thinking" ? 2 : current === "speaking" ? 1.2 + energy * 2.5 : current === "muted" ? .25 : .8;
      if (!reduced) clock += dt * .001 * speed;
      const wobble = current === "muted" ? .01 : current === "thinking" ? .035 : .018 + energy * .075;
      const glow = current === "muted" ? .35 : current === "error" ? .7 : .75 + energy * .9;
      const contract = current === "thinking" ? .94 + Math.sin(clock * 2) * .02 : 1;
      const palette = current === "error" ? ERROR_PALETTE : PALETTE;

      context.clearRect(0, 0, size, size);
      const cx = size / 2, cy = size / 2, base = size * .33 * contract;
      context.globalCompositeOperation = "lighter";
      context.lineCap = "round";
      for (const strand of loops) {
        const color = palette[strand.color % palette.length];
        context.strokeStyle = color;
        context.shadowColor = color;
        context.shadowBlur = 10 + energy * 18;
        context.globalAlpha = Math.min(1, (.32 + (strand.color % 3) * .12) * glow);
        context.lineWidth = 1 + energy * 1.4;
        context.beginPath();
        const steps = 120;
        for (let step = 0; step <= steps; step++) {
          const theta = (step / steps) * Math.PI * 2;
          let offset = 0;
          for (const h of strand.harmonics) offset += h.a * Math.sin(h.k * theta + h.p + clock * h.w + strand.seed);
          // Ovale légèrement vertical, à l'image de la capsule du micro.
          const radius = base * strand.scale * (1 + offset * wobble * 2.2);
          const x = cx + Math.cos(theta) * radius * .92;
          const y = cy + Math.sin(theta) * radius * 1.06;
          if (step === 0) context.moveTo(x, y); else context.lineTo(x, y);
        }
        context.stroke();
      }
      context.globalAlpha = 1;
      context.shadowBlur = 0;
      context.globalCompositeOperation = "source-over";
      frame = requestAnimationFrame(draw);
    };

    const onVisibility = () => {
      visible = document.visibilityState !== "hidden";
      cancelAnimationFrame(frame);
      if (visible) { last = performance.now(); frame = requestAnimationFrame(draw); }
    };
    resize();
    window.addEventListener("resize", resize);
    document.addEventListener("visibilitychange", onVisibility);
    frame = requestAnimationFrame(draw);
    return () => {
      visible = false;
      cancelAnimationFrame(frame);
      window.removeEventListener("resize", resize);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, []);

  return <div className={`microphone-stage avatar-stage is-${phase}`} data-testid="microphone-stage">
    <div className="mic-glow" aria-hidden="true" />
    <canvas ref={ref} className="strands-canvas" aria-hidden="true" />
    <div className="avatar-aura" aria-hidden="true" />
    <svg className="mimir-avatar" viewBox="0 0 360 440" role="img" aria-label="Avatar de Mimir, assistant vocal">
      <defs>
        <linearGradient id="skin" x1="0" x2="1" y1="0" y2="1"><stop stopColor="#f0c6a7"/><stop offset=".55" stopColor="#c98e78"/><stop offset="1" stopColor="#805a68"/></linearGradient>
        <linearGradient id="hair" x1="0" x2="1" y1="0" y2="1"><stop stopColor="#31243b"/><stop offset=".55" stopColor="#17151f"/><stop offset="1" stopColor="#59416a"/></linearGradient>
        <linearGradient id="coat" x1="0" x2="1"><stop stopColor="#17151f"/><stop offset=".5" stopColor="#30233e"/><stop offset="1" stopColor="#12121a"/></linearGradient>
        <radialGradient id="faceGlow"><stop stopColor="#f6cdb0" stopOpacity=".35"/><stop offset="1" stopColor="#a77be9" stopOpacity="0"/></radialGradient>
        <filter id="softGlow" x="-60%" y="-60%" width="220%" height="220%"><feGaussianBlur stdDeviation="14"/></filter>
      </defs>
      <ellipse className="avatar-shadow" cx="180" cy="417" rx="105" ry="14" fill="#9d70d7" opacity=".28" filter="url(#softGlow)"/>
      <path d="M50 440c7-80 47-116 130-116s123 36 130 116H50Z" fill="url(#coat)" stroke="#9d72c7" strokeOpacity=".45" strokeWidth="2"/>
      <path d="m145 330 35 49 35-49-19-20h-32l-19 20Z" fill="#d5a38f"/>
      <path d="m151 328 29 41-19 18-28-51 18-8Zm58 0-29 41 19 18 28-51-18-8Z" fill="#eee2ef" opacity=".88"/>
      <path d="M104 190c-3-80 29-130 78-130 55 0 80 45 75 130l-12 94c-7 43-35 68-64 68s-57-25-64-68l-13-94Z" fill="url(#skin)" stroke="#f1c6ad" strokeOpacity=".48" strokeWidth="2"/>
      <ellipse cx="180" cy="203" rx="113" ry="142" fill="url(#faceGlow)"/>
      <path d="M101 180c-19-88 11-157 84-157 79 0 101 65 79 160l-16-39-20-22c-28 17-70 25-116 18l-11 40Z" fill="url(#hair)" stroke="#b78bea" strokeOpacity=".55" strokeWidth="3"/>
      <path d="M102 159c-28 48-18 102-2 141l20-12-7-101 18-42-29 14Zm157-3c27 41 18 101 2 140l-19-10 8-103-17-39 26 12Z" fill="#201b2a" stroke="#986ac5" strokeOpacity=".45" strokeWidth="2"/>
      <path d="M130 191c11-10 25-10 36-1" fill="none" stroke="#563d4d" strokeWidth="5" strokeLinecap="round"/>
      <path d="M194 190c11-9 25-9 36 1" fill="none" stroke="#563d4d" strokeWidth="5" strokeLinecap="round"/>
      <g className="avatar-eyes"><ellipse cx="148" cy="207" rx="8" ry="5" fill="#332b3e"/><ellipse cx="212" cy="207" rx="8" ry="5" fill="#332b3e"/><circle cx="150" cy="205" r="2" fill="#f6dfc9"/><circle cx="214" cy="205" r="2" fill="#f6dfc9"/></g>
      <path d="M180 209c-3 16-9 30-6 34 3 3 8 4 12 2" fill="none" stroke="#9b665d" strokeWidth="3" strokeLinecap="round"/>
      <path className="avatar-mouth" d="M161 273c12 10 27 10 39 0" fill="none" stroke="#713e50" strokeWidth="4" strokeLinecap="round"/>
      <path d="M138 245c8 3 15 3 22 0m40 0c7 3 14 3 22 0" fill="none" stroke="#e9a18f" strokeOpacity=".45" strokeWidth="3" strokeLinecap="round"/>
      <path d="M77 440c7-56 28-83 66-98l37 39 38-39c39 15 60 42 66 98H77Z" fill="url(#coat)" stroke="#a57acc" strokeOpacity=".45" strokeWidth="2"/>
      <path d="m180 381 14 22-14 23-14-23 14-22Z" fill="#f2b37b" opacity=".95"/>
      <path d="M180 383v37" stroke="#fff1d9" strokeOpacity=".9" strokeWidth="2"/>
      <path d="M70 437h220" stroke="#f2b37b" strokeOpacity=".52" strokeWidth="2"/>
    </svg>
  </div>;
}
