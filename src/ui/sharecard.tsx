import type { JSX } from "preact";
import { useEffect, useRef } from "preact/hooks";
import type { SaveBody } from "../core/persist";
import { formatClock, shareAlt, shareText, type ShareInput, type ShareRow } from "../core/share";
import { formatShareDate } from "../core/time";
import type { StreakView } from "../game/view";
import { PRODUCT, PUZZLE_NAME } from "./names";

const ICONS = { panes: "◇", lanterns: "🏮", candles: "🕯" } as const;

export function trioShare(save: Pick<SaveBody, "dailies" | "results" | "settings">, view: StreakView): ShareInput | null {
  const daily = save.dailies[view.today];
  const day = save.results[view.today];
  if (!daily || !day?.panes || !day.lanterns || !day.candles) return null;
  const rows: ShareRow[] = (["panes", "lanterns", "candles"] as const).map((id) => ({
    icon: ICONS[id],
    label: PUZZLE_NAME[id],
    moons: day[id]!.moons,
  }));
  return {
    product: PRODUCT,
    number: daily.number,
    dateLabel: formatShareDate(view.today),
    rows,
    streak: view.current.trio,
    hints: day.panes.hints + day.lanterns.hints + day.candles.hints,
    showTime: save.settings.timerVisible,
    totalMs: day.panes.activeMs + day.lanterns.activeMs + day.candles.activeMs,
  };
}

export function partialShare(save: Pick<SaveBody, "dailies" | "results" | "settings">, view: StreakView, id: "panes" | "lanterns" | "candles"): ShareInput | null {
  const daily = save.dailies[view.today];
  const result = save.results[view.today]?.[id];
  if (!daily || !result) return null;
  return {
    product: PRODUCT,
    number: daily.number,
    dateLabel: formatShareDate(view.today),
    rows: [{ icon: ICONS[id], label: PUZZLE_NAME[id], moons: result.moons }],
    streak: view.current.trio,
    hints: result.hints,
    showTime: save.settings.timerVisible,
    totalMs: result.activeMs,
  };
}

function drawMoon(ctx: CanvasRenderingContext2D, x: number, y: number, moon: string): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.strokeStyle = "#F3A97A";
  ctx.fillStyle = "#F3A97A";
  ctx.lineWidth = 4;
  if (moon === "🌕") {
    ctx.beginPath();
    ctx.arc(0, 0, 16, 0, Math.PI * 2);
    ctx.fill();
  } else if (moon === "🌗") {
    ctx.beginPath();
    ctx.arc(0, 0, 16, Math.PI / 2, -Math.PI / 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(0, 0, 16, 0, Math.PI * 2);
    ctx.stroke();
  } else if (moon === "🌒") {
    ctx.beginPath();
    ctx.arc(0, 0, 16, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(6, 0, 12, Math.PI * 0.55, Math.PI * 1.45);
    ctx.fill();
  } else {
    ctx.beginPath();
    ctx.arc(0, 2, 10, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, -16);
    ctx.lineTo(0, -8);
    ctx.moveTo(-8, -12);
    ctx.lineTo(8, -12);
    ctx.stroke();
  }
  ctx.restore();
}

export function paintShareCard(ctx: CanvasRenderingContext2D, image: CanvasImageSource, input: ShareInput): void {
  ctx.clearRect(0, 0, 1080, 1350);
  ctx.drawImage(image, 0, 0, 1080, 1350);
  ctx.textBaseline = "alphabetic";
  ctx.fillStyle = "#AFC4C4";
  ctx.font = "500 36px 'Figtree Variable', sans-serif";
  ctx.fillText(input.dateLabel, 128, 390);
  ctx.fillStyle = "#EEF4EF";
  ctx.font = "560 68px 'Fraunces Variable', Georgia, serif";
  ctx.fillText(`${input.product} #${input.number}`, 128, 480);
  let y = 600;
  input.rows.forEach((row) => {
    ctx.fillStyle = "#EEF4EF";
    ctx.font = "650 40px 'Figtree Variable', sans-serif";
    ctx.fillText(row.label, 128, y);
    const gap = 44;
    const start = 980 - row.moons.length * gap;
    row.moons.forEach((moon, index) => drawMoon(ctx, start + index * gap, y - 12, moon));
    y += 120;
  });
  const lines = shareText(input).split("\n");
  ctx.fillStyle = "#AFC4C4";
  ctx.font = "500 32px 'Figtree Variable', sans-serif";
  ctx.fillText(lines[lines.length - 1] ?? "", 128, Math.min(y + 36, 1080));
}

export function ShareCard(props: { input: ShareInput }): JSX.Element {
  const ref = useRef<HTMLCanvasElement>(null);
  const inputRef = useRef(props.input);
  inputRef.current = props.input;
  const text = shareText(props.input);
  const alt = shareAlt(props.input);
  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    let cancel = false;
    const image = new Image();
    image.onload = () => {
      void document.fonts.ready.then(() => {
        if (cancel) return;
        const ctx = canvas.getContext("2d");
        if (!ctx) return;
        paintShareCard(ctx, image, inputRef.current);
        canvas.dataset.ready = "yes";
      });
    };
    image.src = "/brand/share-card-header-1080x1350.png";
    return () => {
      cancel = true;
    };
  }, [text]);
  return (
    <figure class="share-figure">
      <canvas ref={ref} class="share-card" width={1080} height={1350} role="img" aria-label={alt} data-ready="no" />
      <figcaption class="sr">{alt}</figcaption>
      <p class="sr">{text}</p>
    </figure>
  );
}

export { formatClock };
