import { describe, expect, it } from "vitest";
import { creditHubDay, formatLongDate, greetingFor, heldMissDay, hubDay, isoWeekDates, moodFor } from "../src/core/time";
import { emptySave } from "../src/core/persist";
import { archiveHubDailies } from "../src/game/store";
import { hubSnapshot } from "../src/hub/light";
import { dailyBand, storyBand, storyTier } from "../src/games/mirrorwick/daily";
import { packedDaily } from "../src/games/starpeaks/content";

function local(y: number, m: number, d: number, hh: number, mm: number, ss = 0): Date {
  return new Date(y, m - 1, d, hh, mm, ss, 0);
}

describe("hub greeting and date", () => {
  it("uses an evening greeting at 22:00 on the current Hub day", () => {
    const at = local(2026, 12, 24, 22, 0);
    expect(hubDay(at)).toBe("2026-12-24");
    expect(formatLongDate(hubDay(at))).toBe("Thursday 24 December");
    expect(greetingFor(at.getHours())).toBe("Good evening");
  });

  it("uses local boundaries: afternoon at 17:59, evening at 18:00 and 02:59, morning at 03:00", () => {
    expect(greetingFor(local(2026, 12, 24, 17, 59).getHours())).toBe("Good afternoon");
    expect(greetingFor(local(2026, 12, 24, 18, 0).getHours())).toBe("Good evening");
    expect(greetingFor(local(2026, 12, 25, 2, 59).getHours())).toBe("Good evening");
    expect(greetingFor(local(2026, 12, 25, 3, 0).getHours())).toBe("Good morning");
    expect(moodFor(18)).toBe("evening");
    expect(moodFor(2)).toBe("evening");
    expect(moodFor(3)).toBe("morning");
  });

  it("keeps the previous Hub day and an evening greeting at 02:30", () => {
    const at = local(2026, 12, 25, 2, 30);
    expect(hubDay(at)).toBe("2026-12-24");
    expect(formatLongDate(hubDay(at))).toBe("Thursday 24 December");
    expect(greetingFor(at.getHours())).toBe("Good evening");
  });
});

describe("hub day 03:00", () => {
  it("maps the forge vectors", () => {
    expect(hubDay(local(2026, 12, 15, 2, 59))).toBe("2026-12-14");
    expect(hubDay(local(2026, 12, 15, 3, 0))).toBe("2026-12-15");
    expect(hubDay(local(2026, 12, 16, 0, 30))).toBe("2026-12-15");
    expect(hubDay(local(2026, 12, 16, 2, 59, 59))).toBe("2026-12-15");
    expect(hubDay(local(2026, 12, 16, 3, 0))).toBe("2026-12-16");
    expect(hubDay(local(2027, 1, 1, 1, 0))).toBe("2026-12-31");
  });

  it("keeps the grace vectors", () => {
    const start = "2026-12-15";
    const rows: [Date, Date, string | null][] = [
      [local(2026, 12, 16, 2, 50), local(2026, 12, 16, 2, 58), "2026-12-15"],
      [local(2026, 12, 16, 2, 50), local(2026, 12, 16, 3, 20), "2026-12-15"],
      [local(2026, 12, 16, 2, 50), local(2026, 12, 16, 3, 29, 59), "2026-12-15"],
      [local(2026, 12, 16, 2, 50), local(2026, 12, 16, 3, 30, 0), "2026-12-15"],
      [local(2026, 12, 16, 2, 50), local(2026, 12, 16, 3, 30, 1), null],
      [local(2026, 12, 16, 2, 50), local(2026, 12, 16, 3, 40), null],
      [local(2026, 12, 16, 3, 0, 0), local(2026, 12, 16, 3, 10), "2026-12-16"],
      [local(2026, 12, 16, 3, 5), local(2026, 12, 16, 3, 25), "2026-12-16"],
    ];
    for (const [startedAt, finishedAt, want] of rows) {
      expect(creditHubDay({ startHubDay: start, startedAt, finishedAt }), `${startedAt.toISOString()} ${finishedAt.toISOString()}`).toBe(want);
    }
  });

  it("uses the opening zone for the grace end", () => {
    const opened = local(2026, 12, 16, 2, 50);
    const offset = opened.getTimezoneOffset();
    const late = local(2026, 12, 16, 3, 40);
    expect(creditHubDay({ startHubDay: "2026-12-15", startedAt: opened, finishedAt: late, zoneOffset: offset })).toBeNull();
    expect(creditHubDay({
      startHubDay: "2026-12-15",
      startedAt: opened,
      finishedAt: local(2026, 12, 16, 3, 20),
      zoneOffset: offset,
    })).toBe("2026-12-15");
  });

  it("starts the Hub day at the first local 03:00 after a spring gap", () => {
    // US spring-forward 2026-03-08 skips 02:00-03:00. 03:00 still exists.
    const before = new Date(2026, 2, 8, 1, 59, 0);
    const at = new Date(2026, 2, 8, 3, 0, 0);
    expect(hubDay(before)).toBe("2026-03-07");
    expect(hubDay(at)).toBe("2026-03-08");
  });
});

describe("weekly forgiveness on the Hub day", () => {
  it("covers one missed Starpeaks and Ember day in the same ISO week", () => {
    const cleared = {
      "2026-12-14": ["starpeaks", "ember"],
      "2026-12-16": ["starpeaks", "ember"],
    };
    const snap = hubSnapshot({ today: "2026-12-17", cleared, covered: new Set() });
    expect(snap.streaks.starpeaks.current).toBe(2);
    expect(snap.streaks.ember.current).toBe(2);
  });

  it("does not carry a second miss in the same week", () => {
    const cleared = {
      "2026-12-14": ["starpeaks"],
      "2026-12-17": ["starpeaks"],
    };
    const snap = hubSnapshot({ today: "2026-12-18", cleared, covered: new Set() });
    expect(snap.streaks.starpeaks.current).toBe(1);
  });

  it("uses the weekday Daily tier and the gentler story ramp", () => {
    expect(dailyBand("2026-12-14").band).toBe("E");
    expect(dailyBand("2026-12-16").band).toBe("F");
    expect(dailyBand("2026-12-19").tier).toBe("BOSS");
    expect(dailyBand("2026-12-20").band).toBe("D");
    expect(storyTier(7)).toBe("CALM");
    expect(storyTier(25)).toBe("TENSE");
    expect(storyTier(40)).toBe("BOSS");
    expect(storyTier(31)).toBe("CALM");
    expect(storyTier(40)).toBe("BOSS");
    expect(storyBand(41).c).toBe(4);
    expect(storyBand(56).k).toBe(4);
    expect(storyBand(83).band).toBe("H");
  });

  it("ships the new Daily par and streak par", () => {
    expect(packedDaily("2026-12-17")?.par_left).toBe(9);
    expect(packedDaily("2026-12-17")?.streak_par).toBe(14);
    expect(packedDaily("2026-12-18")?.par_left).toBe(11);
    expect(packedDaily("2026-12-18")?.streak_par).toBe(10);
  });

  it("drops a stale hub daily off Home and keeps it in history", () => {
    const save = emptySave();
    save.hub.ember.daily = { date: "2026-12-14", moves: 3 };
    archiveHubDailies(save, "2026-12-16");
    expect(save.hub.ember.daily).toBeNull();
    expect(save.hub.history).toEqual([{ date: "2026-12-14", avenue: "ember", board: { date: "2026-12-14", moves: 3 } }]);
  });

  it("holds a missed-day check while yesterday's board stays open until 03:30", () => {
    const open = ["2026-12-15"];
    expect(heldMissDay(local(2026, 12, 16, 3, 10), open)).toBe("2026-12-15");
    expect(heldMissDay(local(2026, 12, 16, 3, 29, 59), open)).toBe("2026-12-15");
    expect(heldMissDay(local(2026, 12, 16, 3, 30), open)).toBeNull();
    const cleared = {
      "2026-12-14": ["ember"],
      "2026-12-16": ["ember"],
      "2026-12-18": ["ember"],
    };
    const held = hubSnapshot({ today: "2026-12-18", cleared, covered: new Set(), heldDay: "2026-12-17" });
    const closed = hubSnapshot({ today: "2026-12-18", cleared, covered: new Set() });
    expect(held.streaks.ember.current).toBeGreaterThan(closed.streaks.ember.current);
  });

  it("lists the week Monday first", () => {
    expect(isoWeekDates("2026-12-17")).toEqual([
      "2026-12-14", "2026-12-15", "2026-12-16", "2026-12-17", "2026-12-18", "2026-12-19", "2026-12-20",
    ]);
  });
});
