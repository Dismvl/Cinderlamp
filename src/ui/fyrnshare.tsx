import type { JSX } from "preact";
import { useEffect, useRef } from "preact/hooks";
import { boardRows, comboMult, dailyTier, DAILY_TARGET } from "../games/blockgame/engine";
import type { BlockRun } from "../games/blockgame/session";
import { shareCard } from "../games/blockgame/session";
import { AVENUE_NAME } from "./names";

/** Hearth palette from style-v2 tokens. Share and results grids use these, not wax hues. */
export const HEARTH = {
  ash: "#2B2622",
  coal: "#4A3A30",
  coalOutline: "#B89A80",
  amber: "#F3A97A",
  peach: "#FFD2A8",
  pale: "#FFE3CE",
  well: "#1A1614",
  wellEdge: "#4A3A30",
  card: "#17130F",
  cardEdge: "#3E322B",
} as const;

const STAGES = [
  { tier: 1, name: "Kindled", file: "kindled" },
  { tier: 2, name: "Glowing", file: "glowing" },
  { tier: 3, name: "Blazing", file: "blazing" },
] as const;

export function stageLabel(score: number): string {
  const tier = dailyTier(score);
  if (tier === 3) return "Blazing";
  if (tier === 2) return "Glowing";
  if (tier === 1) return "Kindled";
  return "The coals cooled";
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error(src));
    image.src = src;
  });
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export async function paintFyrnShare(canvas: HTMLCanvasElement, run: BlockRun, dailyNumber: number, size: 1080 | 1350): Promise<void> {
  canvas.width = 1080;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  await document.fonts?.ready;
  const tier = dailyTier(run.score);
  const flames = await Promise.all(STAGES.map((stage) => loadImage(`/art/v2/flame-stages/flame-${stage.file}-${tier >= stage.tier ? "lit" : "unreached"}.svg`)));
  const tall = size === 1350;
  const ground = ctx.createRadialGradient(540, size * 0.3, 40, 540, size * 0.3, size * 0.8);
  ground.addColorStop(0, "#1E3344");
  ground.addColorStop(1, "#0E1A24");
  ctx.fillStyle = ground;
  ctx.fillRect(0, 0, 1080, size);

  ctx.textAlign = "center";
  ctx.fillStyle = "#EEF4EF";
  ctx.font = "560 54px Fraunces, serif";
  ctx.fillText("Cinderlamp", 540, tall ? 148 : 108);
  ctx.font = "560 92px Fraunces, serif";
  ctx.fillText(AVENUE_NAME.blockgame, 540, tall ? 268 : 210);
  ctx.fillStyle = HEARTH.amber;
  ctx.font = "600 32px Figtree, sans-serif";
  ctx.fillText(run.mode === "daily" ? `Daily · Target ${DAILY_TARGET}` : "Endless", 540, tall ? 318 : 254);

  const flameY = tall ? 390 : 300;
  const flameSize = tall ? 168 : 140;
  STAGES.forEach((stage, index) => {
    const x = 180 + index * 280;
    ctx.drawImage(flames[index]!, x, flameY, flameSize, flameSize);
    ctx.fillStyle = tier >= stage.tier ? "#EEF4EF" : "#CDBFB2";
    ctx.font = "600 32px Figtree, sans-serif";
    ctx.fillText(stage.name, x + flameSize / 2, flameY + flameSize + 42);
  });

  const stage = stageLabel(run.score);
  ctx.fillStyle = "#FFE3CE";
  ctx.font = "560 84px Fraunces, serif";
  ctx.fillText(stage, 540, tall ? 760 : 620);
  ctx.fillStyle = "#EEF4EF";
  ctx.font = "500 34px Figtree, sans-serif";
  const clear = run.mode === "daily" ? ` · Daily clear ${DAILY_TARGET}` : "";
  ctx.fillText(`${run.score} points${clear}`, 540, tall ? 820 : 672);

  const cardY = tall ? 900 : 730;
  const cardH = tall ? 250 : 230;
  roundRect(ctx, 120, cardY, 840, cardH, 32);
  ctx.fillStyle = HEARTH.card;
  ctx.fill();
  ctx.strokeStyle = HEARTH.cardEdge;
  ctx.lineWidth = 2;
  ctx.stroke();

  const rows = boardRows(run.board, run.dew);
  const cell = 20;
  const grid = cell * 8;
  const gridX = 168;
  const gridY = cardY + (cardH - grid) / 2;
  roundRect(ctx, gridX - 8, gridY - 8, grid + 16, grid + 16, 8);
  ctx.fillStyle = HEARTH.well;
  ctx.fill();
  ctx.strokeStyle = HEARTH.wellEdge;
  ctx.lineWidth = 1.5;
  ctx.stroke();
  rows.forEach((line, row) => {
    [...line].forEach((mark, col) => {
      const x = gridX + col * cell;
      const y = gridY + row * cell;
      const filled = mark === "#" || mark === "*";
      const kindled = mark === "*" || mark === "o";
      roundRect(ctx, x + 1, y + 1, cell - 3, cell - 3, 3);
      ctx.fillStyle = kindled ? HEARTH.amber : filled ? HEARTH.coal : HEARTH.ash;
      ctx.fill();
      if (filled && !kindled) {
        ctx.strokeStyle = HEARTH.coalOutline;
        ctx.lineWidth = 1;
        ctx.stroke();
      }
    });
  });

  ctx.textAlign = "left";
  ctx.fillStyle = "#EEF4EF";
  ctx.font = "600 36px Figtree, sans-serif";
  const textX = 400;
  ctx.fillText(`Best combo ×${comboMult(run.maxCombo).toFixed(1)}`, textX, cardY + 88);
  ctx.font = "500 30px Figtree, sans-serif";
  ctx.fillStyle = "#CDBFB2";
  ctx.fillText(`${run.linesTotal} lines kindled`, textX, cardY + 136);
  ctx.fillText(`${run.blooms} dewdrops kindled`, textX, cardY + 180);

  ctx.textAlign = "center";
  ctx.fillStyle = "#AFC4C4";
  ctx.font = "500 28px Figtree, sans-serif";
  ctx.fillText("cinderlamp.app/b", 540, size - 56);
  canvas.setAttribute("aria-label", shareCard(run, dailyNumber));
  canvas.dataset.shareReady = "yes";
}

export function FyrnShareCard(props: { run: BlockRun; dailyNumber: number }): JSX.Element {
  const tall = useRef<HTMLCanvasElement>(null);
  const square = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    let cancel = false;
    const paint = async () => {
      if (tall.current) await paintFyrnShare(tall.current, props.run, props.dailyNumber, 1350);
      if (!cancel && square.current) await paintFyrnShare(square.current, props.run, props.dailyNumber, 1080);
    };
    void paint();
    return () => {
      cancel = true;
    };
  }, [props.run, props.dailyNumber]);
  return (
    <div class="fyrn-share" data-share-card="fyrn" data-share-stage={stageLabel(props.run.score)} aria-hidden="true">
      <canvas ref={tall} width={1080} height={1350} data-share-size="1080x1350" />
      <canvas ref={square} width={1080} height={1080} data-share-size="1080x1080" />
    </div>
  );
}
