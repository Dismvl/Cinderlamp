import type { JSX } from "preact";
import { useEffect, useRef } from "preact/hooks";
import { comboMult, dailyTier } from "../games/blockgame/engine";
import type { BlockRun } from "../games/blockgame/session";
import { shareCard } from "../games/blockgame/session";
import { AVENUE_NAME } from "./names";

const TONES = ["#D66975", "#5C80D2", "#F9DC58", "#94E2E1"];

export function stageLabel(score: number): string {
  const tier = dailyTier(score);
  if (tier === 3) return "Blazing";
  if (tier === 2) return "Glowing";
  if (tier === 1) return "Kindled";
  return "The coals cooled";
}

export function paintFyrnShare(canvas: HTMLCanvasElement, run: BlockRun, dailyNumber: number, size: 1080 | 1350): void {
  canvas.width = 1080;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  ctx.fillStyle = "#12202A";
  ctx.fillRect(0, 0, 1080, size);
  ctx.fillStyle = "#EEF4EF";
  ctx.font = "560 42px Fraunces, serif";
  ctx.textAlign = "center";
  ctx.fillText("Cinderlamp", 540, size === 1350 ? 120 : 90);
  ctx.font = "560 72px Fraunces, serif";
  ctx.fillText(AVENUE_NAME.blockgame, 540, size === 1350 ? 210 : 170);
  ctx.fillStyle = "#F3A97A";
  ctx.font = "600 28px Figtree, sans-serif";
  ctx.fillText(run.mode === "daily" ? "Daily · Target 200" : "Endless", 540, size === 1350 ? 260 : 214);
  const stage = stageLabel(run.score);
  ctx.fillStyle = "#EEF4EF";
  ctx.font = "560 64px Fraunces, serif";
  ctx.fillText(stage, 540, size === 1350 ? 620 : 520);
  ctx.font = "500 32px Figtree, sans-serif";
  ctx.fillText(`${run.score} points${run.mode === "daily" ? " · Daily clear 200" : ""}`, 540, size === 1350 ? 680 : 570);
  const originX = 390;
  const originY = size === 1350 ? 760 : 640;
  const cell = 28;
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const filled = ((run.board[r]! >> c) & 1) === 1;
      const tone = run.paint?.[r * 8 + c] ?? 0;
      ctx.fillStyle = filled ? TONES[tone] ?? "#D66975" : "#2B2622";
      ctx.fillRect(originX + c * cell, originY + r * cell, cell - 3, cell - 3);
    }
  }
  ctx.fillStyle = "#CDBFB2";
  ctx.font = "500 26px Figtree, sans-serif";
  ctx.fillText(`Best combo ×${comboMult(run.maxCombo).toFixed(1)}`, 540, originY + 8 * cell + 48);
  ctx.fillText("cinderlamp.app/b", 540, size - 64);
  canvas.setAttribute("aria-label", shareCard(run, dailyNumber));
}

export function FyrnShareCard(props: { run: BlockRun; dailyNumber: number }): JSX.Element {
  const tall = useRef<HTMLCanvasElement>(null);
  const square = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    if (tall.current) paintFyrnShare(tall.current, props.run, props.dailyNumber, 1350);
    if (square.current) paintFyrnShare(square.current, props.run, props.dailyNumber, 1080);
  }, [props.run, props.dailyNumber]);
  return (
    <div class="fyrn-share" data-share-stage={stageLabel(props.run.score)}>
      <canvas ref={tall} class="bg-share-art" width={1080} height={1350} data-share-size="1080x1350" />
      <canvas ref={square} class="bg-share-art" width={1080} height={1080} data-share-size="1080x1080" hidden />
    </div>
  );
}
