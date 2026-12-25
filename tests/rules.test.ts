import { describe, expect, it } from "vitest";
import { buildLocalDaily, withReseed } from "../src/core/daily";
import { districtsOffer, largeBoardFits } from "../src/core/districts";
import { boardWidthFor, candlesMetrics, lanternsMetrics, panesMetrics } from "../src/core/layout";
import { emptySave, loadSave, writeSave, type SaveV2 } from "../src/core/persist";
import { hintAllowance, sealsFor } from "../src/core/seals";
import {
  allowPartialTrioShare,
  candleMoons,
  lanternMoons,
  moonFor,
  panesMoons,
  settle,
  shareIsSpoilerFree,
  shareText,
} from "../src/core/share";
import { detectTzSkips, evaluateStreaks, type DayInput } from "../src/core/streaks";
import { THEMES, themeAccess, themeIdFromTokenKey } from "../src/core/themes";
import { addDays, formatLongDate, greetingFor, isoWeek, localSeed, puzzleDateFrom, puzzleNumber } from "../src/core/time";
import { archiveStale, memoryStorage } from "../src/game/store";
import { closureNote } from "../src/game/view";
import { candlesGenerate, candlesHint, candlesValidate } from "../src/mechanics/candles";
import { lanternsGenerate, lanternsHint, lanternsValidate } from "../src/mechanics/lanterns";
import { panesGenerate, panesHint, panesValidate } from "../src/mechanics/panes";
import { freshCandles, freshLanterns, freshPanes, moveCandle, paintPanes, tapLantern, undoProgress } from "../src/game/progress";

function memory(): { getItem(key: string): string | null; setItem(key: string, value: string): void } {
  return memoryStorage();
}

function span(from: string, to: string, miss: string[] = []): DayInput[] {
  const out: DayInput[] = [];
  for (let date = from; date <= to; date = addDays(date, 1)) {
    const missed = miss.includes(date);
    out.push({
      date,
      panes: missed ? "miss" : "solved",
      lanterns: missed ? "miss" : "solved",
      candles: missed ? "miss" : "solved",
    });
  }
  return out;
}

describe("calendar", () => {
  it("numbers puzzles from the launch Sunday and rolls at 03:00", () => {
    expect(puzzleNumber("2026-12-06")).toBe(1);
    expect(puzzleNumber("2026-12-17")).toBe(12);
    expect(formatLongDate("2026-12-06")).toBe("Sunday 6 December");
    expect(puzzleDateFrom(new Date(2026, 10, 4, 2, 30))).toBe("2026-11-03");
    expect(puzzleDateFrom(new Date(2026, 10, 4, 3, 0))).toBe("2026-11-04");
    expect(greetingFor(9)).toBe("Good morning");
    expect(greetingFor(13)).toBe("Good afternoon");
    expect(greetingFor(17)).toBe("Good afternoon");
    expect(greetingFor(18)).toBe("Good evening");
    expect(greetingFor(19)).toBe("Good evening");
    expect(localSeed("panes", "2026-12-17")).toBe(localSeed("panes", "2026-12-17"));
    expect(localSeed("panes", "2026-12-17")).not.toBe(localSeed("lanterns", "2026-12-17"));
  });

  it("archives an unfinished board at 03:00 with no win and no loss", () => {
    const save = emptySave();
    save.progress["2026-11-03:panes"] = freshPanes(
      { n: 2, k: 3, clues: [], sol: [[0, 0], [0, 0]], grade: { rounds: 1, t2: 0, density: 0, score: 0 }, attempts: 1 },
      false,
    );
    archiveStale(save, "2026-11-03");
    expect(save.progress["2026-11-03:panes"]?.status).toBe("in_progress");
    archiveStale(save, "2026-11-04");
    expect(save.progress["2026-11-03:panes"]?.status).toBe("abandoned");
    expect(save.results["2026-11-03"]?.panes?.status).toBe("abandoned");
    expect(save.results["2026-11-03"]?.panes?.seals).toEqual({ solved: false, clean: false, swift: false });
  });
});

describe("streaks", () => {
  it("covers the worked rest-day cases", () => {
    const free = () => "free" as const;
    const kept = evaluateStreaks({ days: span("2026-11-01", "2026-11-30", ["2026-11-03"]), planOn: free });
    expect(kept.rests).toEqual(["2026-11-03"]);
    expect(kept.breaks).toEqual([]);
    expect(kept.current.trio).toBe(29);

    const broke = evaluateStreaks({ days: span("2026-11-01", "2026-11-30", ["2026-11-03", "2026-11-20"]), planOn: free });
    expect(broke.rests).toEqual(["2026-11-03"]);
    expect(broke.breaks.map((item) => item.date)).toEqual(["2026-11-20"]);
    expect(broke.current.trio).toBe(10);

    const months = evaluateStreaks({ days: span("2026-10-30", "2026-11-02", ["2026-10-31", "2026-11-01"]), planOn: free });
    expect(months.rests).toEqual(["2026-10-31", "2026-11-01"]);
    expect(months.breaks).toEqual([]);
    expect(months.current.trio).toBe(2);

    expect(isoWeek("2026-11-01")).not.toBe(isoWeek("2026-11-02"));
    const member = () => "member" as const;
    const weeks = evaluateStreaks({
      days: span("2026-10-30", "2026-11-02", ["2026-11-01", "2026-11-02"]),
      planOn: member,
    });
    expect(weeks.rests).toEqual(["2026-11-01", "2026-11-02"]);
    expect(weeks.breaks).toEqual([]);
    expect(weeks.current.trio).toBe(2);

    const sameWeek = evaluateStreaks({
      days: [
        { date: "2026-11-02", panes: "miss", lanterns: "miss", candles: "miss" },
        { date: "2026-11-03", panes: "solved", lanterns: "solved", candles: "solved" },
        { date: "2026-11-04", panes: "miss", lanterns: "miss", candles: "miss" },
      ],
      planOn: member,
    });
    expect(sameWeek.rests).toEqual(["2026-11-02"]);
    expect(sameWeek.breaks.map((item) => item.date)).toEqual(["2026-11-04"]);
    expect(sameWeek.current.trio).toBe(0);

    const partial = evaluateStreaks({
      days: [{ date: "2026-11-05", panes: "solved", lanterns: "solved", candles: "miss" }],
      planOn: free,
    });
    expect(partial.rests).toEqual(["2026-11-05"]);
    expect(partial.current.panes).toBe(1);
    expect(partial.current.lanterns).toBe(1);
    expect(partial.current.candles).toBe(0);
    expect(partial.current.trio).toBe(0);

    const upgraded = evaluateStreaks({
      days: [
        { date: "2026-11-02", panes: "miss", lanterns: "miss", candles: "miss" },
        { date: "2026-11-04", panes: "miss", lanterns: "miss", candles: "miss" },
      ],
      planOn: (date) => (date < "2026-11-04" ? "free" : "member"),
    });
    expect(upgraded.rests).toEqual(["2026-11-02"]);
    expect(upgraded.breaks.map((item) => item.date)).toEqual(["2026-11-04"]);
  });

  it("does not spend a rest on a one-day timezone skip, and never covers Districts", () => {
    expect(detectTzSkips([{ date: "2026-11-01", offset: 0 }, { date: "2026-11-03", offset: -60 }])).toEqual(["2026-11-02"]);
    expect(detectTzSkips([{ date: "2026-11-01", offset: 0 }, { date: "2026-11-03", offset: 0 }])).toEqual([]);
    expect(detectTzSkips([{ date: "2026-11-01", offset: 0 }, { date: "2026-11-04", offset: 120 }])).toEqual([]);
    const skipped = evaluateStreaks({
      days: span("2026-11-01", "2026-11-03"),
      planOn: () => "free",
      tzSkips: ["2026-11-02"],
    });
    expect(skipped.rests).toEqual([]);
    expect(skipped.current.trio).toBe(2);
    expect(skipped.calendar["2026-11-02"]).toBe("tz_skip");

    const weekend = evaluateStreaks({
      days: [
        { date: "2026-10-25", panes: "solved", lanterns: "solved", candles: "solved", districts: "solved" },
        { date: "2026-11-01", panes: "miss", lanterns: "miss", candles: "miss", districts: "solved" },
      ],
      planOn: () => "free",
    });
    expect(weekend.rests).toContain("2026-11-01");
    expect(weekend.current.trio).toBe(1);
    expect(weekend.current.districtsWeekend).toBe(2);
    const dropped = evaluateStreaks({
      days: [
        { date: "2026-10-25", panes: "solved", lanterns: "solved", candles: "solved", districts: "solved" },
        { date: "2026-11-01", panes: "miss", lanterns: "miss", candles: "miss", districts: "miss" },
      ],
      planOn: () => "free",
    });
    expect(dropped.current.districtsWeekend).toBe(0);
    expect(closureNote(dropped.calendar, "2026-11-01", null)).toBe("Rest day used, streak kept");
    expect(closureNote({ "2026-11-20": "miss" }, "2026-11-20", null)).toBe("A fresh start");
  });
});

describe("share rows", () => {
  it("matches the settle window, undo, and the published moon rows", () => {
    const five = panesMoons(5, 5, [
      { item: "1,0", state: "1", t: 0 },
      { item: "1,0", state: "2", t: 5000 },
      { item: "2,0", state: "0", t: 0 },
      { item: "2,0", state: "1", t: 10000 },
      { item: "2,1", state: "0", t: 0 },
      { item: "2,1", state: "1", t: 10000 },
      { item: "3,0", state: "0", t: 0 },
      { item: "3,0", state: "1", t: 400 },
      { item: "3,0", state: "2", t: 800 },
    ], ["4,0"]);
    expect(five).toEqual(["🌕", "🌗", "🌒", "🌕", "💡"]);

    expect(panesMoons(1, 1, [
      { item: "0,0", state: "0", t: 0 },
      { item: "0,0", state: "", t: 60000 },
      { item: "0,0", state: "1", t: 120000 },
    ], [])).toEqual(["🌗"]);

    expect(lanternMoons(4, [
      { item: "0,0", state: "w", t: 0 },
      { item: "0,0", state: "", t: 10000 },
      { item: "1,1", state: "w", t: 20000 },
      { item: "2,2", state: "w", t: 30000 },
      { item: "2,2", state: "", t: 30400 },
    ], [])).toEqual(["🌗", "🌕", "🌕", "🌕"]);
    const many = Array.from({ length: 5 }, (_, i) => [
      { item: `${i},0`, state: "w", t: i * 3000 },
      { item: `${i},0`, state: "", t: i * 3000 + 1500 },
    ]).flat();
    expect(lanternMoons(4, many, [])).toEqual(["🌒", "🌗", "🌗", "🌗"]);
    expect(lanternMoons(3, [
      { item: "0,1", state: "w", t: 0 },
      { item: "0,1", state: "", t: 2000 },
      { item: "0,2", state: "w", t: 4000 },
      { item: "0,2", state: "", t: 6000 },
      { item: "0,3", state: "w", t: 8000 },
      { item: "0,3", state: "", t: 10000 },
    ], ["9,9"])).toEqual(["💡", "🌒", "🌗"]);

    expect(candleMoons(["A", "B", "C", "D", "E"], [
      { item: "A", state: "3", t: 0 },
      { item: "A", state: "5", t: 5000 },
      { item: "B", state: "0", t: 0 },
      { item: "C", state: "1", t: 0 },
      { item: "C", state: "", t: 5000 },
      { item: "C", state: "1", t: 10000 },
      { item: "D", state: "2", t: 0 },
      { item: "E", state: "4", t: 0 },
    ], [])).toEqual(["🌗", "🌕", "🌗", "🌕", "🌕"]);

    const board = panesGenerate("mon", 1);
    expect(board).not.toBeNull();
    let prog = freshPanes(board!, false);
    prog = paintPanes(board!, prog, 0, 0, 0, 0);
    prog = paintPanes(board!, prog, 0, 0, 1, 5000);
    expect(panesMoons(board!.n, board!.n, prog.edits, [])[0]).toBe("🌗");
    prog = undoProgress(prog);
    expect(panesMoons(board!.n, board!.n, prog.edits, [])[0]).toBe("🌕");
    expect(settle([{ item: "0,0", state: "0", t: 0 }, { item: "0,0", state: "1", t: 400 }]).changes).toEqual([]);
    expect(moonFor(0)).toBe("🌕");
    expect(moonFor(1)).toBe("🌗");
    expect(moonFor(2)).toBe("🌒");
  });

  it("writes a spoiler-free trio line and keeps partial share behind the dev flag", () => {
    const text = shareText({
      product: "Cinderlamp",
      number: 42,
      dateLabel: "Thu 10 Dec",
      rows: [
        { icon: "◇", label: "Pondstones", moons: ["🌕", "🌕", "🌗", "🌕", "🌕"] },
        { icon: "🏮", label: "Wispfind", moons: ["🌕", "🌕", "🌕", "🌗"] },
        { icon: "🕯", label: "Lily Lights", moons: ["🌕", "🌕", "🌕", "🌕", "🌕"] },
      ],
      streak: 12,
      hints: 0,
      showTime: false,
      totalMs: 161000,
    });
    expect(text).toBe(
      [
        "Cinderlamp #42 · Thu 10 Dec",
        "◇ Pondstones  🌕🌕🌗🌕🌕",
        "🏮 Wispfind    🌕🌕🌕🌗",
        "🕯 Lily Lights 🌕🌕🌕🌕🌕",
        "12-day streak · no hints",
      ].join("\n"),
    );
    expect(shareIsSpoilerFree(text)).toBe(true);
    expect(shareIsSpoilerFree(`${text}\nrose`)).toBe(false);
    const timed = shareText({
      product: "Cinderlamp",
      number: 1,
      dateLabel: "Sun 6 Dec",
      rows: [],
      streak: 1,
      hints: 2,
      showTime: true,
      totalMs: 161000,
    });
    expect(timed).toContain("1-day streak · 2:41 · 2 hints");
    expect(allowPartialTrioShare(false, true, 1)).toBe(false);
    expect(allowPartialTrioShare(true, true, 1)).toBe(true);
    expect(allowPartialTrioShare(false, false, 3)).toBe(true);
  });
});

describe("themes, districts, layout, seals", () => {
  it("maps token keys onto the dark rims and the three picker states", () => {
    expect(themeIdFromTokenKey("mistlitGarden")).toBe("mistlit-garden");
    expect(themeIdFromTokenKey("lamplitCabinet")).toBe("lamplit-cabinet");
    expect(themeIdFromTokenKey("duskAlmanac")).toBe("dusk-almanac");
    expect(themeIdFromTokenKey("cathedralGlass")).toBe("cathedral-glass");
    expect(THEMES["mistlit-garden"].rim).toBe("#0E1A22");
    expect(THEMES["lamplit-cabinet"].rim).toBe("#1D1527");
    expect(THEMES["dusk-almanac"].rim).toBe("#2B1D35");
    expect(THEMES["cathedral-glass"].rim).toBe("#0C0C10");
    expect(themeAccess("lamplit-cabinet", { member: false, ownsPack: false, previewLocked: false })).toBe("members");
    expect(themeAccess("cathedral-glass", { member: true, ownsPack: false, previewLocked: false })).toBe("pack");
    expect(themeAccess("cathedral-glass", { member: false, ownsPack: false, previewLocked: true })).toBe("open");
    expect(themeAccess("mistlit-garden", { member: false, ownsPack: false, previewLocked: false })).toBe("open");
  });

  it("hides weekday Wingplots from free players and keeps large boards off narrow screens", () => {
    expect(districtsOffer("2026-12-17", "free").show).toBe(false);
    expect(districtsOffer("2026-12-16", "member").show).toBe(true);
    expect(districtsOffer("2026-12-12", "free")).toMatchObject({ show: true, tier: "medium", membersOnly: false });
    expect(districtsOffer("2026-12-13", "free")).toMatchObject({ show: true, tier: "hard" });
    expect(districtsOffer("2026-12-14", "member")).toMatchObject({ show: true, tier: "easy", membersOnly: true });
    expect(largeBoardFits("lanterns8", 403)).toBe(false);
    expect(largeBoardFits("lanterns8", 404)).toBe(true);
    expect(boardWidthFor(390)).toBe(358);
    expect(boardWidthFor(360)).toBe(328);
    expect(panesMetrics(358, 6).cell).toBeGreaterThanOrEqual(44);
    expect(panesMetrics(328, 6).cell).toBeGreaterThanOrEqual(44);
    expect(lanternsMetrics(358, 7).cell).toBeGreaterThan(44);
    expect(lanternsMetrics(328, 7).cell).toBeLessThan(44);
    expect(Math.max(lanternsMetrics(328, 7).cell, 44)).toBe(44);
    expect(candlesMetrics(358, 7).slot).toBeGreaterThan(44);
    expect(candlesMetrics(328, 7).slot).toBeLessThan(44);
  });

  it("awards Clean and Swift only on the documented terms", () => {
    expect(sealsFor({ solved: true, revealed: false, hints: 0, mistakes: 0, reveals: 0, liveCheckUsed: false, activeMs: 1000, parMs: 60000, kind: "panes" })).toEqual({ solved: true, clean: true, swift: true });
    expect(sealsFor({ solved: true, revealed: false, hints: 0, mistakes: 0, reveals: 0, liveCheckUsed: true, activeMs: 1000, parMs: 60000, kind: "panes" }).clean).toBe(false);
    expect(sealsFor({ solved: true, revealed: false, hints: 1, mistakes: 0, reveals: 0, liveCheckUsed: false, activeMs: 1000, parMs: 60000, kind: "lanterns" }).clean).toBe(false);
    expect(sealsFor({ solved: true, revealed: false, hints: 0, mistakes: 0, reveals: 1, liveCheckUsed: false, activeMs: 1000, parMs: 60000, kind: "candles" }).swift).toBe(false);
    expect(sealsFor({ solved: true, revealed: false, hints: 0, mistakes: 0, reveals: 0, liveCheckUsed: false, activeMs: 1000, parMs: 0, kind: "lanterns" }).swift).toBe(false);
    expect(sealsFor({ solved: false, revealed: true, hints: 0, mistakes: 0, reveals: 0, liveCheckUsed: false, activeMs: 1000, parMs: 60000, kind: "panes" }).solved).toBe(false);
    expect(hintAllowance({ member: false, adsWatchedOnBoard: 0 })).toBe(1);
    expect(hintAllowance({ member: false, adsWatchedOnBoard: 9 })).toBe(3);
    expect(hintAllowance({ member: true, adsWatchedOnBoard: 0 })).toBe(Number.POSITIVE_INFINITY);
  });

  it("round-trips the save and keeps the timer hidden", () => {
    const storage = memory();
    const save = emptySave();
    expect(save.settings.timerVisible).toBe(false);
    expect(save.settings.panesLiveCheck).toBe(false);
    expect(save.settings.colourMarks).toBe(true);
    save.settings.theme = "dusk-almanac";
    writeSave(storage, save);
    expect(loadSave(storage).settings.theme).toBe("dusk-almanac");
    expect(loadSave(storage).settings.timerVisible).toBe(false);
    storage.setItem("cinderlamp.v1", "{");
    expect(loadSave(storage).version).toBe(3);
    const typed = loadSave(memory()) satisfies SaveV2;
    expect(typed.howToSeen).toBe(false);
    expect(typed.account.coins).toBe(0);
  });
});

describe("hints and a solved board", () => {
  it("names the four Pondstones hint outcomes", () => {
    const single = panesHint(
      { n: 2, k: 3, clues: [{ r: 1, c: 1, set: [0] }], sol: [[0, 0], [0, 0]], grade: { rounds: 1, t2: 0, density: 0, score: 0 }, attempts: 1 },
      [[null, null], [null, null]],
    );
    expect(single.kind).toBe("single");
    expect(single.text).toContain("rose");
    const exclude = panesHint(
      { n: 2, k: 3, clues: [{ r: 1, c: 1, set: [0, 1] }], sol: [[0, 0], [0, 0]], grade: { rounds: 1, t2: 0, density: 0, score: 0 }, attempts: 1 },
      [[null, null], [null, null]],
    );
    expect(exclude.kind).toBe("exclude");
    const last = panesHint(
      { n: 2, k: 3, clues: [{ r: 1, c: 1, set: [0, 1] }], sol: [[0, 0], [0, 1]], grade: { rounds: 1, t2: 0, density: 0, score: 0 }, attempts: 1 },
      [[0, 0], [0, null]],
    );
    expect(last.kind).toBe("last_supplier");
    const wrong = panesHint(
      { n: 2, k: 3, clues: [{ r: 1, c: 1, set: [0] }], sol: [[0, 0], [0, 0]], grade: { rounds: 1, t2: 0, density: 0, score: 0 }, attempts: 1 },
      [[2, null], [null, null]],
    );
    expect(wrong.kind).toBe("wrong");
    expect(wrong.text).toBe("Something's off: run Check.");
  });

  it("solves a generated trio from the reference placement", () => {
    const panes = panesGenerate("mon", 1)!;
    let panesProg = freshPanes(panes, false);
    for (let r = 0; r < panes.n; r++) for (let c = 0; c < panes.n; c++) panesProg = paintPanes(panes, panesProg, r, c, panes.sol[r]![c]!, r * 10 + c);
    expect(panesProg.solved).toBe(true);
    expect(panesValidate(panes, "mon").unique).toBe(true);
    expect(panesHint(panes, panesProg.fills).kind).not.toBe("wrong");

    const lanterns = lanternsGenerate("mon", 1)!;
    let lanternProg = freshLanterns(lanterns);
    expect(lanternsHint(lanterns, lanternProg.cells).kind).not.toBe("wrong");
    for (const [r, c] of lanterns.sol) lanternProg = tapLantern(lanterns, lanternProg, r, c, r * 10 + c);
    expect(lanternProg.solved).toBe(true);
    expect(lanternsValidate(lanterns, "mon").unique).toBe(true);

    const candles = candlesGenerate("mon", 1)!;
    let candleProg = freshCandles(candles);
    expect(candlesHint(candles, candleProg.placed).kind).not.toBe("wrong");
    for (const candle of candles.candles) candleProg = moveCandle(candles, candleProg, candle.id, candles.sol[candle.id]!, 0, false);
    expect(candleProg.solved).toBe(true);
    expect(candlesValidate(candles, "mon").unique).toBe(true);
    expect(withReseed(panesGenerate, "mon", 1)?.seedUsed).toBe(1);
  });

  it("builds the same daily twice", () => {
    const a = buildLocalDaily("2026-12-06");
    const b = buildLocalDaily("2026-12-06");
    expect(a.number).toBe(1);
    expect(a.panes.sol).toEqual(b.panes.sol);
    expect(a.lanterns.sol).toEqual(b.lanterns.sol);
    expect(a.candles.sol).toEqual(b.candles.sol);
  });
});
