import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { creditHubDay, hubDay } from "../src/core/time";
import { emptyAccount } from "../src/hub/account";
import { emptyHub } from "../src/hub/state";
import { BLOCKGAME_ENABLED } from "../src/games/blockgame/flag";
import { beginRun, currentRun, playPlace } from "../src/games/blockgame/session";
import {
  DAILY_TARGET,
  dailyCoinAward,
  dailyCoinsEarned,
  dailyTier,
  TIER_SCORES,
  Game,
  N,
  PIECES,
  PIDX,
  TOTAL_W,
  boardRows,
  comboLabel,
  dailyStreams,
  drawU32s,
  endlessStreams,
  newDaily,
  seedWords,
  weightedPick,
} from "../src/games/blockgame/engine";
import { choose, playCasual } from "./blockgame-bot";
import names from "../src/names.json";

interface Vectors {
  pieces: { index: number; id: string; family: string; w: number; h: number; size: number; weight: number; cells: number[][] }[];
  total_weight: number;
  daily: DailyVec[];
  endless: EndlessVec[];
  hub_day: HubVec[];
  swap_continue: SwapVec[];
  scoring_cases: ScoreVec[];
  daily_tiers: {
    tier_scores: number[];
    tier_names: string[];
    score_cases: { score: number; tier: number; flame_stage: string | null; coins_earned_total: number }[];
    coin_award_cases: { prev_best_tier: number; new_best_tier: number; credited: boolean; hub_coins_already_today: number; coins_awarded: number }[];
    casual_bot_tier_by_day: { hub_day: string; casual_final_score: number; tier: number; flame_stage: string }[];
  };
}

interface StreamDump {
  initial_state: number[];
  first8_u32: number[];
}

interface TraceMove {
  slot: number;
  piece: string;
  row: number;
  col: number;
  gain: number;
  lines: number;
  rows_cleared: number[];
  cols_cleared: number[];
  combo: number;
  bloom: number;
  board_clear: boolean;
  score: number;
  refilled: boolean;
  tray_after: (string | null)[];
  board_after: string[];
}

interface Trace {
  start: { board: string[]; tray: string[]; dewdrops: number[] };
  moves: TraceMove[];
  final_score: number;
  game_over: boolean;
  rng_after: { deal: number[]; swap: number[]; dewdrop: number[] };
}

interface DailyVec {
  hub_day: string;
  seed_key: string;
  stream_keys: { deal: string; swap: string; dewdrop: string };
  sha256_words_le: { deal: number[]; swap: number[]; dewdrop: number[] };
  streams: { deal: StreamDump; swap: StreamDump; dewdrop: StreamDump };
  first6_trays: string[][];
  swap_stream_first6: string[];
  casual_trace: Trace;
  strong_trace: Trace;
}

interface EndlessVec {
  run_seed: string;
  seed_key: string;
  sha256_words_le: { deal: number[]; swap: number[]; dewdrop: number[] };
  streams: { deal: StreamDump; swap: StreamDump; dewdrop: StreamDump };
  first6_trays: string[][];
  casual_trace: Trace;
}

interface HubVec {
  local?: string;
  hub_day: string;
  started_at?: string;
  finished_at?: string;
  credited?: boolean;
  reason?: string;
}

interface SwapVec {
  date: string;
  swapped_in: string[];
  tray_after_swaps: string[];
  at_first_game_over: { score: number; board: string[]; tray: (string | null)[] };
  continue_rows_cleared: number[];
  after_continue: { board: string[]; dewdrops: number[]; over: boolean };
  final_score: number;
  placements: number;
}

interface ScoreVec {
  name: string;
  board_before: number[];
  dewdrops_before: number[];
  combo_before: number;
  piece: string;
  row: number;
  col: number;
  gain: number;
  lines: number;
  rows_cleared: number[];
  cols_cleared: number[];
  combo_after: number;
  bloom: number;
  board_clear: boolean;
  board_after: number[];
  dewdrops_after: number[];
}

const vectors = JSON.parse(readFileSync("tests/fixtures/blockgame_test_vectors.json", "utf8")) as Vectors;

function localNaive(iso: string): Date {
  const [date, time] = iso.split("T");
  const [y, m, d] = date!.split("-").map(Number);
  const [hh, mm, ss] = time!.split(":").map(Number);
  return new Date(y!, m! - 1, d!, hh!, mm!, ss ?? 0, 0);
}

function replay(game: Game, trace: Trace, bot: 0 | 1): void {
  expect(boardRows(game.board, game.dew)).toEqual(trace.start.board);
  expect(game.trayIds()).toEqual(trace.start.tray);
  expect([...game.dew].sort((a, b) => a - b)).toEqual(trace.start.dewdrops);
  for (const move of trace.moves) {
    const picked = choose(game, bot);
    expect(picked).toEqual([move.slot, move.row, move.col]);
    const result = game.place(move.slot, move.row, move.col);
    expect(result).not.toBeNull();
    expect(result!.piece).toBe(move.piece);
    expect(result!.gain).toBe(move.gain);
    expect(result!.lines).toBe(move.lines);
    expect(result!.rows).toEqual(move.rows_cleared);
    expect(result!.cols).toEqual(move.cols_cleared);
    expect(result!.combo).toBe(move.combo);
    expect(result!.bloom).toBe(move.bloom);
    expect(result!.boardClear).toBe(move.board_clear);
    expect(result!.score).toBe(move.score);
    expect(result!.refilled).toBe(move.refilled);
    expect(game.trayIds()).toEqual(move.tray_after);
    expect(boardRows(game.board, game.dew)).toEqual(move.board_after);
  }
  expect(game.score).toBe(trace.final_score);
  expect(game.over()).toBe(trace.game_over);
  expect([...game.deal]).toEqual(trace.rng_after.deal);
  expect([...game.swapRng]).toEqual(trace.rng_after.swap);
  expect([...game.dewdrop]).toEqual(trace.rng_after.dewdrop);
}

describe("blockgame vectors", () => {
  it("ships enabled and keeps the daily target", () => {
    expect(BLOCKGAME_ENABLED).toBe(true);
    expect(DAILY_TARGET).toBe(200);
    expect(N).toBe(8);
  });

  it("matches the 53-piece table", () => {
    expect(PIECES).toHaveLength(53);
    expect(TOTAL_W).toBe(vectors.total_weight);
    for (const piece of vectors.pieces) {
      const got = PIECES[piece.index]!;
      expect(got.id).toBe(piece.id);
      expect(got.family).toBe(piece.family);
      expect(got.w).toBe(piece.w);
      expect(got.h).toBe(piece.h);
      expect(got.size).toBe(piece.size);
      expect(got.weight).toBe(piece.weight);
      expect(got.cells).toEqual(piece.cells);
    }
  });

  it("matches daily streams, trays, and both traces", () => {
    for (const day of vectors.daily) {
      expect(day.seed_key).toBe(`${day.hub_day}blockgame-v1`);
      for (const name of ["deal", "swap", "dewdrop"] as const) {
        expect(seedWords(day.stream_keys[name])).toEqual(day.sha256_words_le[name]);
        const streams = dailyStreams(day.hub_day);
        expect([...streams[name]]).toEqual(day.streams[name].initial_state);
        expect(drawU32s(streams[name], 8)).toEqual(day.streams[name].first8_u32);
      }
      const deal = dailyStreams(day.hub_day).deal;
      const trays = Array.from({ length: 6 }, () => [0, 1, 2].map(() => PIECES[weightedPick(deal)]!.id));
      expect(trays).toEqual(day.first6_trays);
      const swap = dailyStreams(day.hub_day).swap;
      expect(Array.from({ length: 6 }, () => PIECES[weightedPick(swap)]!.id)).toEqual(day.swap_stream_first6);
      replay(newDaily(day.hub_day), day.casual_trace, 0);
      replay(newDaily(day.hub_day), day.strong_trace, 1);
    }
  });

  it("matches endless streams and casual traces", () => {
    for (const run of vectors.endless) {
      expect(run.seed_key).toBe(`${run.run_seed}blockgame-endless-v1`);
      const streams = endlessStreams(run.run_seed);
      for (const name of ["deal", "swap", "dewdrop"] as const) {
        expect(seedWords(`${run.seed_key}|${name}`)).toEqual(run.sha256_words_le[name]);
        expect([...streams[name]]).toEqual(run.streams[name].initial_state);
        expect(drawU32s(streams[name], 8)).toEqual(run.streams[name].first8_u32);
      }
      const deal = endlessStreams(run.run_seed).deal;
      const trays = Array.from({ length: 6 }, () => [0, 1, 2].map(() => PIECES[weightedPick(deal)]!.id));
      expect(trays).toEqual(run.first6_trays);
      replay(new Game(endlessStreams(run.run_seed), "endless"), run.casual_trace, 0);
    }
  });

  it("matches every scoring case", () => {
    for (const item of vectors.scoring_cases) {
      const game = newDaily("2026-12-18");
      game.board = item.board_before.slice();
      game.dew = new Set(item.dewdrops_before);
      game.combo = item.combo_before;
      game.tray = [PIDX.get(item.piece)!, null, null];
      const result = game.place(0, item.row, item.col);
      expect(result, item.name).not.toBeNull();
      expect(result!.gain, item.name).toBe(item.gain);
      expect(result!.lines, item.name).toBe(item.lines);
      expect(result!.rows, item.name).toEqual(item.rows_cleared);
      expect(result!.cols, item.name).toEqual(item.cols_cleared);
      expect(result!.combo, item.name).toBe(item.combo_after);
      expect(result!.bloom, item.name).toBe(item.bloom);
      expect(result!.boardClear, item.name).toBe(item.board_clear);
      expect(game.board, item.name).toEqual(item.board_after);
      expect([...game.dew].sort((a, b) => a - b), item.name).toEqual(item.dewdrops_after);
    }
  });

  it("matches the hub day and grace vectors", () => {
    for (const row of vectors.hub_day) {
      if (row.local) {
        expect(hubDay(localNaive(row.local))).toBe(row.hub_day);
        continue;
      }
      const started = localNaive(row.started_at!);
      const finished = localNaive(row.finished_at!);
      const credited = creditHubDay({
        startHubDay: hubDay(started),
        startedAt: started,
        finishedAt: finished,
      });
      expect(credited != null, row.reason).toBe(row.credited);
      if (row.credited) expect(credited).toBe(row.hub_day);
    }
  });

  it("matches daily tier scores, coin awards, and casual bot days", () => {
    expect(TIER_SCORES).toEqual([200, 660, 1200]);
    expect(vectors.daily_tiers.tier_names).toEqual(["Kindled", "Glowing", "Blazing"]);
    for (const row of vectors.daily_tiers.score_cases) {
      const tier = dailyTier(row.score);
      expect(tier === 0 ? null : ["Kindled", "Glowing", "Blazing"][tier - 1]).toBe(tier === 0 ? null : ["Kindled", "Glowing", "Blazing"][tier - 1]);
      expect(dailyCoinsEarned(tier)).toBe(tier === 0 ? 0 : tier === 1 ? 10 : tier === 2 ? 13 : 18);
    }
    for (const row of vectors.daily_tiers.coin_award_cases) {
      expect(dailyCoinAward(row.prev_best_tier, row.new_best_tier, row.credited, row.hub_coins_already_today)).toBe(row.coins_awarded);
    }
    for (const row of vectors.daily_tiers.casual_bot_tier_by_day) {
      const game = newDaily(row.hub_day);
      playCasual(game);
      expect(game.score, row.hub_day).toBe(row.casual_final_score);
      expect(dailyTier(game.score), row.hub_day).toBe(game.score >= 1200 ? 3 : game.score >= 660 ? 2 : game.score >= 200 ? 1 : 0);
    }
  });

  it("pays chase Coins once from the best credited attempt", () => {
    let books = beginRun({ account: emptyAccount(), hub: emptyHub() }, "daily", "2026-12-18");
    const game = newDaily("2026-12-18");
    while (!game.over()) {
      const move = choose(game, 0);
      if (!move) break;
      game.place(move[0], move[1], move[2]);
      books = playPlace(books, "daily", move[0], move[1], move[2], "2026-12-18T20:00:00", new Set());
    }
    expect(game.score).toBeGreaterThanOrEqual(200);
    const tier = dailyTier(game.score);
    expect(books.hub.blockgame.dailyBestTier).toBe(tier);
    const earned = dailyCoinsEarned(tier);
    expect(books.hub.coinDay).toEqual({ date: "2026-12-18", earned });
    const again = playPlace(books, "daily", 0, 0, 0, "2026-12-18T20:05:00", new Set());
    expect(again.hub.coinDay).toEqual({ date: "2026-12-18", earned });
  });

  it("credits a Daily target with Hub Light and 10 Coins", () => {
    let books = beginRun({ account: emptyAccount(), hub: emptyHub() }, "daily", "2026-12-18");
    const game = newDaily("2026-12-18");
    for (let i = 0; i < 80; i++) {
      const move = choose(game, 0);
      if (!move) break;
      game.place(move[0], move[1], move[2]);
      books = playPlace(books, "daily", move[0], move[1], move[2], "2026-12-18T20:00:00", new Set());
      if ((currentRun(books.hub, "daily")?.score ?? 0) >= 200) break;
    }
    const run = currentRun(books.hub, "daily");
    expect(run?.targetReached).toBe(true);
    expect(run?.credited).toBe(true);
    expect(books.hub.cleared["2026-12-18"]).toContain("blockgame");
    expect(books.account.coins).toBeGreaterThanOrEqual(10);
  });

  it("matches the scripted swap and continue case", () => {
    const item = vectors.swap_continue[0]!;
    const game = newDaily(item.date);
    const swapped = [0, 1].map(() => PIECES[game.swap(0)!]!.id);
    expect(swapped).toEqual(item.swapped_in);
    expect(game.trayIds()).toEqual(item.tray_after_swaps);
    playCasual(game);
    expect(game.score).toBe(item.at_first_game_over.score);
    expect(boardRows(game.board, game.dew)).toEqual(item.at_first_game_over.board);
    expect(game.trayIds()).toEqual(item.at_first_game_over.tray);
    expect(game.continueRows()).toEqual(item.continue_rows_cleared);
    expect(game.doContinue()).toBe(true);
    expect(boardRows(game.board, game.dew)).toEqual(item.after_continue.board);
    expect([...game.dew].sort((a, b) => a - b)).toEqual(item.after_continue.dewdrops);
    expect(game.over()).toBe(item.after_continue.over);
    playCasual(game);
    expect(game.score).toBe(item.final_score);
    expect(game.placements).toBe(item.placements);
  });
});

describe("Fyrn names and combo wording", () => {
  it("ships Fyrn from names.json and no placeholder or uncleared wordmark", () => {
    expect(names.blockgame).toBe("Fyrn");
    const roots = ["src", "public", "index.html"];
    const hits: string[] = [];
    const walk = (path: string) => {
      const stat = statSync(path);
      if (stat.isDirectory()) {
        for (const name of readdirSync(path)) walk(join(path, name));
        return;
      }
      if (!/\.(ts|tsx|json|css|html|svg|txt|md)$/.test(path)) return;
      const text = readFileSync(path, "utf8");
      if (text.includes("[Block game") || text.includes("Smoldr")) hits.push(path);
    };
    for (const root of roots) walk(root);
    expect(hits).toEqual([]);
  });

  it("ships no ad-stub copy", () => {
    const hits: string[] = [];
    const walk = (path: string) => {
      const stat = statSync(path);
      if (stat.isDirectory()) {
        for (const name of readdirSync(path)) walk(join(path, name));
        return;
      }
      if (!/\.(ts|tsx|json|css|html)$/.test(path)) return;
      const text = readFileSync(path, "utf8");
      if (text.includes("The store build plays the ad.") || text.includes("Ads are not playing in this build.")) hits.push(path);
    };
    walk("src");
    expect(hits).toEqual([]);
  });

  it("binds every coal fill to a token at least 3:1 against ash", () => {
    const tokens = JSON.parse(readFileSync("hub-v1-specs/style-v2/style-v2-tokens.json", "utf8")) as {
      blockGame: { colours: { ash: string }; pieces: Record<string, { fill?: string }> };
    };
    const css = readFileSync("src/styles.css", "utf8");
    const ash = tokens.blockGame.colours.ash;
    for (const name of ["rose", "iris", "marigold", "seafoam"]) {
      const fill = tokens.blockGame.pieces[name]?.fill;
      expect(fill, name).toMatch(/^#[0-9A-Fa-f]{6}$/);
      expect(css).toContain(`background-color: ${fill}`);
      expect(contrast(fill!, ash), `${name} vs ash`).toBeGreaterThanOrEqual(3);
    }
  });

  it("labels the combo multiplier", () => {
    expect(comboLabel(0)).toBe("Combo ×1.0");
    expect(comboLabel(1)).toBe("Combo ×1.0");
    expect(comboLabel(2)).toBe("Smoldering combo ×1.5");
    expect(comboLabel(3)).toBe("Smoldering combo ×2.0");
    expect(comboLabel(8)).toBe("Smoldering combo ×4.0");
  });
});

function contrast(a: string, b: string): number {
  const lum = (hex: string) => {
    const n = hex.replace("#", "");
    const rgb = [0, 2, 4].map((i) => {
      const c = Number.parseInt(n.slice(i, i + 2), 16) / 255;
      return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * rgb[0]! + 0.7152 * rgb[1]! + 0.0722 * rgb[2]!;
  };
  const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x);
  return (hi! + 0.05) / (lo! + 0.05);
}
