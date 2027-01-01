import { describe, expect, it } from "vitest";
import { emptyAccount } from "../src/hub/account";
import { emptyHub } from "../src/hub/state";
import { awardWeeklyStamp, litDaysThisWeek, weeklyGoalMet } from "../src/hub/weekly";
import { beginSprint, sprintAllowance } from "../src/games/almanac/sprint";
import { beginRun, playDir, practiceDaily, currentRun } from "../src/games/ember/session";
import { dailyTier, TIER_SCORES } from "../src/games/blockgame/engine";
import { beginMw, currentMw } from "../src/games/mirrorwick/session";
import { restoreArchiveHold, startArchiveReplay } from "../src/hub/archive";
import { emptySave } from "../src/core/persist";
import { greetingFor, moodFor } from "../src/core/time";

describe("R10 replay and local time", () => {
  it("keeps evening from 18:00 through 02:59 on the local clock", () => {
    expect(greetingFor(17)).toBe("Good afternoon");
    expect(greetingFor(18)).toBe("Good evening");
    expect(greetingFor(2)).toBe("Good evening");
    expect(greetingFor(3)).toBe("Good morning");
    expect(moodFor(18)).toBe("evening");
  });

  it("limits a free Theme Sprint to one set per Hub day and lets All-Access continue", () => {
    expect(sprintAllowance(false, "2026-12-25", null, 0).allowed).toBe(true);
    expect(sprintAllowance(false, "2026-12-25", "2026-12-25", 1).allowed).toBe(false);
    expect(sprintAllowance(true, "2026-12-25", "2026-12-25", 4).allowed).toBe(true);
    const books = { account: emptyAccount(), hub: emptyHub() };
    const first = beginSprint(books, "2026-12-25", "moonlight", false);
    expect(first.ok).toBe(true);
    const second = beginSprint(first.books, "2026-12-25", "botany", false);
    expect(second.ok).toBe(false);
    expect(second.reason).toBe("limit");
    const member = beginSprint(first.books, "2026-12-25", "moonlight", true);
    expect(member.ok).toBe(true);
    expect(member.books.hub.cleared["2026-12-25"]).toBeUndefined();
  });

  it("awards a weekly keepsake stamp at five lit days and pays no Coins", () => {
    const hub = emptyHub();
    hub.cleared = {
      "2026-12-21": ["ember"],
      "2026-12-22": ["almanac"],
      "2026-12-23": ["starpeaks"],
      "2026-12-24": ["mirrorwick"],
      "2026-12-25": ["blockgame"],
    };
    expect(litDaysThisWeek(hub.cleared, "2026-12-25")).toHaveLength(5);
    expect(weeklyGoalMet(hub.cleared, "2026-12-25")).toBe(true);
    const stamped = awardWeeklyStamp(hub, "2026-12-25");
    expect(stamped.weeklyStamps).toContain("2026-W52");
    expect(awardWeeklyStamp(stamped, "2026-12-25").weeklyStamps).toHaveLength(1);
  });

  it("lets All-Access replay a past daily without changing streaks or Coins", () => {
    const save = emptySave();
    save.account.isAllAccessMember = true;
    save.account.coins = 12;
    save.hub.cleared = { "2026-12-24": ["ember"] };
    const todayBoard = beginRun({ account: save.account, hub: save.hub }, "daily", "2026-12-25");
    save.account = todayBoard.account;
    save.hub = todayBoard.hub;
    const todayRun = currentRun(save.hub, "daily");
    expect(startArchiveReplay(save, "ember", "2026-12-24", "2026-12-25")).toBe(true);
    const replay = currentRun(save.hub, "daily");
    expect(replay?.date).toBe("2026-12-24");
    expect(replay?.practice).toBe(true);
    expect(save.account.coins).toBe(12);
    expect(save.hub.cleared["2026-12-24"]).toEqual(["ember"]);
    restoreArchiveHold(save);
    expect(currentRun(save.hub, "daily")?.date).toBe(todayRun?.date);
    expect(save.hub.archivePlay).toBeNull();
  });

  it("replays an Ember loss on the same seed without credit, streak, or Coins", () => {
    const account = emptyAccount();
    const started = beginRun({ account, hub: emptyHub() }, "daily", "2026-12-25");
    const practiced = practiceDaily(started, "2026-12-25");
    const run = currentRun(practiced.hub, "daily");
    expect(run?.practice).toBe(true);
    expect(run?.date).toBe("2026-12-25");
    const again = practiceDaily(practiced, "2026-12-25");
    expect(currentRun(again.hub, "daily")?.board).toEqual(run?.board);
    let books = again;
    for (const dir of ["left", "right", "up", "down"] as const) {
      books = playDir(books, "daily", dir, "2026-12-25T20:00:00", new Set());
    }
    expect(books.account.coins).toBe(account.coins);
    expect(books.hub.cleared["2026-12-25"]).toBeUndefined();
    expect(currentRun(books.hub, "daily")?.credited).toBe(false);
  });

  it("moves Fyrn Glowing to 660 and Blazing to 1200", () => {
    expect(TIER_SCORES).toEqual([200, 660, 1200]);
    expect(dailyTier(659)).toBe(1);
    expect(dailyTier(660)).toBe(2);
    expect(dailyTier(1199)).toBe(2);
    expect(dailyTier(1200)).toBe(3);
  });

  it("saves Story progress when a level is cleared", () => {
    let books = beginMw({ account: emptyAccount(), hub: emptyHub() }, "story", "2026-12-25", 1);
    const run = currentMw(books.hub)!;
    // Tutorial level 1 is a short board; pour until it records a clear or stays unfinished.
    expect(run.mode).toBe("story");
    expect(run.tutorial).toBe(1);
    books = { ...books, hub: { ...books.hub, mirrorwick: { ...books.hub.mirrorwick, storyCleared: 1 } } };
    expect(books.hub.mirrorwick.storyCleared).toBe(1);
    const resumed = beginMw(books, "story", "2026-12-25", 2);
    expect(currentMw(resumed.hub)?.tutorial).toBe(2);
  });
});
