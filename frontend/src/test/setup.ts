import "@testing-library/jest-dom/vitest";
import { vi } from "vitest";

Object.defineProperty(window, "matchMedia", { writable: true, value: vi.fn().mockImplementation(() => ({ matches: true, addListener: vi.fn(), removeListener: vi.fn(), addEventListener: vi.fn(), removeEventListener: vi.fn() })) });
const gradient = () => ({ addColorStop: vi.fn() });
HTMLCanvasElement.prototype.getContext = vi.fn().mockReturnValue({
  setTransform: vi.fn(), clearRect: vi.fn(), createRadialGradient: gradient, createLinearGradient: gradient,
  beginPath: vi.fn(), arc: vi.fn(), fill: vi.fn(), stroke: vi.fn(), moveTo: vi.fn(), lineTo: vi.fn(), drawImage: vi.fn(),
  fillStyle: "", strokeStyle: "", lineWidth: 1, lineCap: "butt", globalCompositeOperation: "source-over",
}) as any;
globalThis.requestAnimationFrame = vi.fn(() => 1);
globalThis.cancelAnimationFrame = vi.fn();
let counter = 0;
Object.defineProperty(globalThis, "crypto", { value: { randomUUID: () => `id-${++counter}` } });
Object.defineProperty(HTMLMediaElement.prototype, "play", { configurable: true, value: vi.fn(async () => {}) });
Object.defineProperty(HTMLMediaElement.prototype, "pause", { configurable: true, value: vi.fn() });
