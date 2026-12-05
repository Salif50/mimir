import { useEffect, useRef, useState } from "react";
import { prefersReducedMotion } from "./MicrophoneStage";

const WINDOW = 190;

/** Garde la fin du texte, coupée proprement au début d'une phrase ou d'un mot. */
export function tail(text: string, max = WINDOW): string {
  if (text.length <= max) return text;
  const slice = text.slice(-max);
  const sentence = slice.search(/[.!?…]\s+\S/);
  if (sentence !== -1 && sentence < max * .6) return slice.slice(sentence + 1).trimStart();
  const space = slice.indexOf(" ");
  return "…" + slice.slice(space + 1);
}

/**
 * Titre géant façon générique : le texte apparaît caractère par caractère.
 * `rate` = caractères par seconde ; le rythme accélère si l'affichage prend du retard.
 */
export function Headline({ text, typing, rate = 16 }: { text: string; typing: boolean; rate?: number }) {
  const [shown, setShown] = useState(text);
  const target = useRef(text);
  const count = useRef(text.length);

  useEffect(() => {
    const previous = target.current;
    target.current = text;
    if (!typing || prefersReducedMotion()) { count.current = text.length; setShown(text); return; }
    // Un nouveau texte (pas une simple suite) repart de zéro.
    if (!text.startsWith(previous.slice(0, Math.min(previous.length, count.current)))) count.current = 0;
  }, [text, typing]);

  useEffect(() => {
    if (!typing || prefersReducedMotion()) return;
    let frame = 0, last = performance.now(), carry = 0;
    const step = (now: number) => {
      const goal = target.current.length;
      const behind = goal - count.current;
      if (behind > 0) {
        const speed = rate * (behind > 90 ? 3 : behind > 40 ? 1.6 : 1);
        carry += ((now - last) / 1000) * speed;
        const add = Math.floor(carry);
        if (add > 0) { carry -= add; count.current = Math.min(goal, count.current + add); setShown(target.current.slice(0, count.current)); }
      } else if (behind < 0) { count.current = goal; setShown(target.current); }
      last = now;
      frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [typing, rate]);

  const visible = tail(shown);
  const size = visible.length < 48 ? "is-xl" : visible.length < 100 ? "is-lg" : "is-md";
  const done = count.current >= target.current.length;
  return <h1 className={`headline ${size} ${typing && !done ? "is-typing" : ""}`} aria-live="off">
    {visible}<span className="caret" aria-hidden="true" />
  </h1>;
}
