/** Decorative travel. State updates immediately; the ghost never blocks a tap. */
export function fly(opts: {
  from: DOMRect;
  to: DOMRect;
  className: string;
  ms: number;
  delay?: number;
  label?: string;
  html?: string;
  tiltDeg?: number;
  rotateDeg?: number;
  landMs?: number;
  reduced: boolean;
}): void {
  if (opts.reduced || typeof document === "undefined") return;
  const node = document.createElement("div");
  node.className = `flight-ghost ${opts.className}`;
  node.setAttribute("aria-hidden", "true");
  if (opts.html) node.innerHTML = opts.html;
  else if (opts.label) node.textContent = opts.label;
  node.style.left = `${opts.from.left}px`;
  node.style.top = `${opts.from.top}px`;
  node.style.width = `${opts.from.width}px`;
  node.style.height = `${opts.from.height}px`;
  document.body.appendChild(node);
  const dx = opts.to.left - opts.from.left;
  const dy = opts.to.top - opts.from.top;
  const tilt = opts.tiltDeg ?? 0;
  const spin = opts.rotateDeg ?? 0;
  const start = () => {
    node.style.transitionDuration = `${opts.ms}ms`;
    node.style.transitionTimingFunction = "cubic-bezier(.22,1,.36,1)";
    node.style.transform = `translate(${dx}px, ${dy - 18}px) rotate(${tilt || spin}deg)`;
    window.setTimeout(() => {
      node.style.transform = `translate(${dx}px, ${dy}px) rotate(0deg)`;
      if (opts.landMs) node.classList.add("landed");
    }, Math.round(opts.ms * 0.55));
  };
  window.setTimeout(start, opts.delay ?? 0);
  window.setTimeout(() => node.remove(), (opts.delay ?? 0) + opts.ms + (opts.landMs ?? 0) + 40);
}

export function motionReduced(setting: "system" | "on" | "off"): boolean {
  if (setting === "on") return true;
  if (setting === "off") return false;
  return typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}
