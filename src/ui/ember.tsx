import type { JSX } from "preact";
import { useEffect, useRef, useState } from "preact/hooks";
import { weekdayOf } from "../core/time";
import { EMBER } from "../games/ember/config";
import { gridOf, type Dir, type EmberRun } from "../games/ember/engine";
import { beginRun, currentRun, playDir, playUndo, resumeOrBegin } from "../games/ember/session";
import { tierFor } from "../games/ember/skins";
import type { SaveV2 } from "../core/persist";
import { go, showToast, updateSave, useSnap } from "../game/store";
import { activeEntry, costFor } from "../hub/account";
import { coverageDates, earliestCleared } from "../hub/light";
import { AVENUE_NAME, PRODUCT } from "./names";
import { TopBar } from "./shell";

const KEYS: Record<string, Dir> = {
  ArrowLeft: "left",
  ArrowRight: "right",
  ArrowUp: "up",
  ArrowDown: "down",
  a: "left",
  d: "right",
  w: "up",
  s: "down",
  A: "left",
  D: "right",
  W: "up",
  S: "down",
};

export function EmberScreen(props: { mode: "daily" | "endless"; result?: boolean }): JSX.Element {
  const { save, view } = useSnap();
  const today = view.today;
  const weekday = weekdayOf(today);
  const run = currentRun(save.hub, props.mode);
  const skin = activeEntry(save.account, "ember", "tile-skin")?.assetRef ?? "skin:ember-glow";
  const covered = cover(save, today);

  useEffect(() => {
    updateSave((draft) => {
      const next = resumeOrBegin({ account: draft.account, hub: draft.hub }, props.mode, today, weekday);
      draft.account = next.account;
      draft.hub = next.hub;
    });
  }, [props.mode, today, weekday]);

  useEffect(() => {
    if (!props.result && run?.over) go({ name: "ember-result", mode: props.mode });
  }, [props.result, props.mode, run?.over]);

  useEffect(() => {
    if (props.result || !run || run.over) return;
    const onKey = (event: KeyboardEvent) => {
      const dir = KEYS[event.key];
      if (!dir) return;
      event.preventDefault();
      act(dir);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const act = (dir: Dir) => {
    updateSave((draft) => {
      const next = playDir({ account: draft.account, hub: draft.hub }, props.mode, dir, new Date().toISOString(), covered);
      draft.account = next.account;
      draft.hub = next.hub;
    });
  };

  const undo = () => {
    const outcome = { status: "none" as "free" | "paid" | "broke" | "none" };
    updateSave((draft) => {
      const next = playUndo({ account: draft.account, hub: draft.hub }, props.mode, new Date().toISOString());
      outcome.status = next.status;
      draft.account = next.books.account;
      draft.hub = next.books.hub;
    });
    if (outcome.status === "broke") showToast("Not enough credits for another undo.");
  };

  const restart = () => {
    updateSave((draft) => {
      const seed = props.mode === "endless" ? (Date.now() >>> 0) || 1 : undefined;
      const next = beginRun({ account: draft.account, hub: draft.hub }, props.mode, today, weekday, seed);
      draft.account = next.account;
      draft.hub = next.hub;
    });
    go({ name: "ember", mode: props.mode });
  };

  if (!run) {
    return (
      <main class="screen" data-screen="ember">
        <TopBar title={AVENUE_NAME.ember} onBack={() => go({ name: "home" })} />
      </main>
    );
  }

  if (props.result) return <EmberResult run={run} best={save.hub.ember.best} skin={skin} onNew={restart} mode={props.mode} />;

  const undoCost = costFor("ember", "rewind") ?? 0;
  const free = run.undosUsed < EMBER.freeUndos;
  return (
    <main class="screen ember-play" data-screen="ember" data-mode={props.mode} data-seed={run.seed} data-score={run.score} data-grid={gridOf(run).flat().join(",")} data-skin={skin}>
      <TopBar
        title={AVENUE_NAME.ember}
        onBack={() => go({ name: "home" })}
        trailing={<span class="ember-score">{run.score}</span>}
      />
      <div class="segmented" role="radiogroup" aria-label="Ember mode">
        <button type="button" role="radio" data-hit aria-checked={props.mode === "daily"} class={props.mode === "daily" ? "on" : ""} onClick={() => go({ name: "ember", mode: "daily" })}>
          Daily
        </button>
        <button type="button" role="radio" data-hit aria-checked={props.mode === "endless"} class={props.mode === "endless" ? "on" : ""} onClick={() => go({ name: "ember", mode: "endless" })}>
          Endless
        </button>
      </div>
      <p class="help ember-target">
        {props.mode === "daily" ? `Daily target ${run.target}` : "Endless high score"}
        {run.pure ? " · Pure" : ""}
        {run.won ? " · Target lit" : ""}
      </p>
      <Board run={run} skin={skin} onDir={act} />
      <div class="row-actions">
        <button class="play-btn ghost" type="button" data-hit disabled={!run.undo} onClick={undo}>
          {free ? "Undo" : `Undo · ${undoCost}`}
        </button>
        {run.won && (
          <button class="play-btn" type="button" data-hit onClick={() => go({ name: "ember-result", mode: props.mode })}>
            Results
          </button>
        )}
      </div>
    </main>
  );
}

function Board(props: { run: EmberRun; skin: string; onDir: (dir: Dir) => void }): JSX.Element {
  const ref = useRef<HTMLDivElement>(null);
  const [cell, setCell] = useState(76);
  const start = useRef<{ x: number; y: number } | null>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const measure = () => setCell((el.clientWidth - 24) / 4);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  const gap = 8;
  return (
    <div
      ref={ref}
      class="ember-board"
      role="application"
      aria-label={`${AVENUE_NAME.ember} board`}
      style={{ height: cell * 4 + gap * 3, touchAction: "none" }}
      onPointerDown={(event) => {
        start.current = { x: event.clientX, y: event.clientY };
        (event.currentTarget as HTMLElement).setPointerCapture(event.pointerId);
      }}
      onPointerUp={(event) => {
        if (!start.current) return;
        const dx = event.clientX - start.current.x;
        const dy = event.clientY - start.current.y;
        start.current = null;
        if (Math.hypot(dx, dy) < EMBER.swipeThreshold) return;
        props.onDir(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? "right" : "left") : dy > 0 ? "down" : "up");
      }}
    >
      {props.run.tiles.map((tile) => {
        const tier = tierFor(props.skin, tile.value);
        const digits = String(tile.value).length;
        return (
          <div
            key={tile.id}
            class="ember-tile"
            data-value={tile.value}
            style={{ width: cell, height: cell, transform: `translate(${tile.c * (cell + gap)}px, ${tile.r * (cell + gap)}px)` }}
          >
            <div class={`ember-face ${tile.merged ? "merge" : ""} ${tile.spawned ? "spawn" : ""}`} data-digits={digits} style={{ background: tier.bg, color: tier.text }}>
              {tile.value}
            </div>
          </div>
        );
      })}
    </div>
  );
}

function EmberResult(props: { run: EmberRun; best: number; skin: string; mode: "daily" | "endless"; onNew: () => void }): JSX.Element {
  const text = shareText(props.run, props.best);
  return (
    <main class="screen ember-result" data-screen="ember-result" data-mode={props.mode} data-pure={props.run.pure ? "yes" : "no"} data-score={props.run.score}>
      <TopBar title={AVENUE_NAME.ember} onBack={() => go({ name: "home" })} />
      <p class="kicker">{props.run.mode === "daily" ? "Daily" : "Endless"}</p>
      <p class="ember-result-score">{props.run.score}</p>
      <div class="stat-row">
        <div>
          <div class="stat-k">Best</div>
          <div class="stat-v">{props.best}</div>
        </div>
        <div>
          <div class="stat-k">Max tile</div>
          <div class="stat-v">{props.run.maxTile}</div>
        </div>
        <div>
          <div class="stat-k">Pure Run</div>
          <div class="stat-v">{props.run.pure ? "Yes" : "No"}</div>
        </div>
      </div>
      {props.run.pure && <p class="pure-badge">Pure Run</p>}
      <EmberShare run={props.run} best={props.best} />
      <div class="pay-actions ember-actions">
        <button class="play-btn wide" type="button" data-hit onClick={() => void share(text)}>
          Share
        </button>
        <button class="play-btn wide ghost" type="button" data-hit onClick={props.onNew}>
          New run
        </button>
        <button class="play-btn wide ghost" type="button" data-hit onClick={() => go({ name: "home" })}>
          Home
        </button>
      </div>
    </main>
  );
}

function shareText(run: EmberRun, best: number): string {
  const lines = [`${PRODUCT} · ${AVENUE_NAME.ember}`, `${run.score} · best ${best} · ${run.maxTile}`];
  if (run.pure) lines.push("Pure Run");
  if (run.mode === "daily" && run.date) lines.push(run.date);
  return lines.join("\n");
}

async function share(text: string): Promise<void> {
  const canvas = document.querySelector(".ember-share");
  try {
    if (canvas instanceof HTMLCanvasElement && navigator.share) {
      const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/png"));
      if (blob) {
        const file = new File([blob], "ember.png", { type: "image/png" });
        if (!navigator.canShare || navigator.canShare({ files: [file] })) {
          await navigator.share({ files: [file], text });
          return;
        }
      }
    }
  } catch {
    /* Fall through to the clipboard. */
  }
  try {
    await navigator.clipboard.writeText(text);
    showToast("Copied the result.");
  } catch {
    showToast("The result is on the card.");
  }
}

function EmberShare(props: { run: EmberRun; best: number }): JSX.Element {
  const ref = useRef<HTMLCanvasElement>(null);
  const text = shareText(props.run, props.best);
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
        paint(ctx, image, props.run, props.best);
        canvas.dataset.ready = "yes";
      });
    };
    image.src = "/brand/share-card-header-1080x1350.png";
    return () => {
      cancel = true;
    };
  }, [text, props.run, props.best]);
  return <canvas ref={ref} class="ember-share share-card" width={1080} height={1350} role="img" aria-label={text} data-ready="no" />;
}

function paint(ctx: CanvasRenderingContext2D, image: CanvasImageSource, run: EmberRun, best: number): void {
  ctx.clearRect(0, 0, 1080, 1350);
  ctx.drawImage(image, 0, 0, 1080, 1350);
  ctx.textBaseline = "alphabetic";
  ctx.fillStyle = "#AFC4C4";
  ctx.font = "500 36px Figtree, sans-serif";
  ctx.fillText(run.mode === "daily" && run.date ? run.date : "Endless", 128, 420);
  ctx.fillStyle = "#EEF4EF";
  ctx.font = "560 64px Fraunces, Georgia, serif";
  ctx.fillText(AVENUE_NAME.ember, 128, 510);
  ctx.font = "650 120px Fraunces, Georgia, serif";
  ctx.fillText(String(run.score), 128, 680);
  ctx.fillStyle = "#AFC4C4";
  ctx.font = "500 40px Figtree, sans-serif";
  ctx.fillText(`Best ${best}`, 128, 780);
  ctx.fillText(`Max ${run.maxTile}`, 128, 840);
  if (run.pure) {
    ctx.fillStyle = "#F3A97A";
    ctx.font = "650 44px Figtree, sans-serif";
    ctx.fillText("Pure Run", 128, 940);
  }
}

function cover(save: SaveV2, today: string): Set<string> {
  const from = earliestCleared(save.hub.cleared) ?? today;
  const trioResults = Object.entries(save.results).map(([date, day]) => ({
    date,
    panes: day.panes?.status === "solved" ? "solved" : "miss",
    lanterns: day.lanterns?.status === "solved" ? "solved" : "miss",
    candles: day.candles?.status === "solved" ? "solved" : "miss",
  }));
  return coverageDates({ today, from, cleared: save.hub.cleared, opens: save.opens, trioResults });
}
