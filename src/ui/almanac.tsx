import type { JSX } from "preact";
import { useEffect, useRef, useState } from "preact/hooks";
import type { SaveV2 } from "../core/persist";
import { ALMANAC_DAYS, dayForDate } from "../games/almanac/content";
import { beginSprint, type SprintCategory } from "../games/almanac/sprint";
import { filled, shareCard, spelled, type Pip } from "../games/almanac/rules";
import {
  backspaceAlmanac,
  continueAlmanac,
  currentAlmanac,
  hintAlmanac,
  liftAlmanac,
  lightAlmanac,
  placeAlmanac,
  resumeOrBegin,
  teachAlmanac,
  typeAlmanac,
  type AlmanacRun,
} from "../games/almanac/session";
import { go, openPaywall, showToast, updateSave, useSnap } from "../game/store";
import { fly, motionReduced } from "../feel/flight";
import { graceResultLine } from "../feel/grace";
import { buzz } from "../feel/haptics";
import { activeEntry } from "../hub/account";
import { coverageDates, earliestCleared, hubSnapshot } from "../hub/light";
import { AVENUE_NAME } from "./names";
import { TopBar } from "./shell";

export function SprintLobby(): JSX.Element {
  const { save, view } = useSnap();
  const member = save.account.isAllAccessMember;
  const used = save.hub.almanac.sprintDay === view.today ? save.hub.almanac.sprintsToday : 0;
  const left = member ? "Unlimited with All-Access" : used >= 1 ? "Today's free set is done" : "1 free set today";
  return (
    <main class="screen" data-screen="sprint">
      <TopBar title="Theme Sprint" onBack={() => go({ name: "home" })} />
      <p class="help" data-sprint-limit="yes">{left}. Sprints never change the streak or Hub Light.</p>
      <div class="sprint-cats">
        {(["moonlight", "botany", "astronomy", "folklore", "curiosities", "mixed"] as SprintCategory[]).map((category) => (
          <button key={category} class="play-btn wide" type="button" data-hit data-sprint={category} onClick={() => {
            let ok = false;
            updateSave((draft) => {
              const next = beginSprint({ account: draft.account, hub: draft.hub }, view.today, category, draft.account.isAllAccessMember);
              ok = next.ok;
              if (next.ok) {
                draft.account = next.books.account;
                draft.hub = next.books.hub;
              }
            });
            if (ok) go({ name: "almanac", sprint: true });
            else if (!save.account.isAllAccessMember && used >= 1) openPaywall("all-access");
          }}>{category === "mixed" ? "Mixed" : category[0]!.toUpperCase() + category.slice(1)}</button>
        ))}
      </div>
    </main>
  );
}

export function AlmanacScreen(props: { sprint?: boolean } = {}): JSX.Element {
  const sprint = props.sprint === true;
  const { save, view } = useSnap();
  const today = view.today;
  const run = currentAlmanac(save.hub, sprint);
  const [flash, setFlash] = useState(false);
  const [revealOffer, setRevealOffer] = useState(false);
  const [nextReady, setNextReady] = useState(false);
  const skin = activeEntry(save.account, "almanac", "book-skin")?.id ?? "";

  useEffect(() => {
    if (sprint) return;
    updateSave((draft) => {
      const next = resumeOrBegin({ account: draft.account, hub: draft.hub }, today);
      draft.account = next.account;
      draft.hub = next.hub;
    });
  }, [today]);

  const onKeyRef = useRef<(event: KeyboardEvent) => void>(() => {});
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => onKeyRef.current(event);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  useEffect(() => {
    const clue = run?.clues[run.clueIndex];
    if (clue?.phase !== "fact") {
      setNextReady(false);
      return;
    }
    const timer = window.setTimeout(() => setNextReady(true), 1500);
    return () => window.clearTimeout(timer);
  }, [run?.clueIndex, run?.clues[run?.clueIndex ?? 0]?.phase]);

  const light = () => {
    updateSave((draft) => {
      let next = lightAlmanac({ account: draft.account, hub: draft.hub }, new Date().toISOString(), cover(save, today), sprint);
      const played = currentAlmanac(next.hub);
      const pip = played?.clues[played.clueIndex]?.pip;
      if (pip === "clean" || pip === "hinted") next = teachAlmanac(next);
      draft.account = next.account;
      draft.hub = next.hub;
    });
  };
  onKeyRef.current = (event) => {
    if (!run) return;
    if (event.metaKey || event.ctrlKey || event.altKey) return;
    if (event.key === "Enter") {
      event.preventDefault();
      light();
      return;
    }
    if (event.key === "Backspace") {
      event.preventDefault();
      updateSave((draft) => {
        const next = backspaceAlmanac({ account: draft.account, hub: draft.hub }, sprint);
        draft.account = next.account;
        draft.hub = next.hub;
      });
      return;
    }
    if (/^[a-zA-Z]$/.test(event.key)) {
      event.preventDefault();
      let placed = false;
      updateSave((draft) => {
        const next = typeAlmanac({ account: draft.account, hub: draft.hub }, event.key, sprint);
        placed = next.placed;
        draft.account = next.books.account;
        draft.hub = next.books.hub;
      });
      if (placed) {
        const stone = [...document.querySelectorAll(".stone")].find((node) => node.textContent === event.key.toUpperCase());
        const blank = document.querySelector(".almanac-blanks .blank:not(.locked)");
        if (stone && blank) {
          fly({
            from: stone.getBoundingClientRect(),
            to: blank.getBoundingClientRect(),
            className: "stone-flight",
            ms: 180,
            landMs: 140,
            label: event.key.toUpperCase(),
            reduced: motionReduced(save.settings.reducedMotion),
          });
        }
      }
      if (!placed) {
        setFlash(true);
        window.setTimeout(() => setFlash(false), 220);
      }
    }
  };

  const hint = (viaAd = false) => {
    const outcome = { status: "none" as "free" | "paid" | "broke" | "none" | "plans" | "ad" };
    updateSave((draft) => {
      const next = hintAlmanac({ account: draft.account, hub: draft.hub }, new Date().toISOString(), viaAd, sprint);
      outcome.status = next.status;
      draft.account = next.books.account;
      draft.hub = next.books.hub;
    });
    if (outcome.status === "broke") showToast("Not enough Coins for that hint.");
    if (outcome.status === "broke") showToast((run?.clues[run.clueIndex]?.ladder ?? 0) >= 2 ? "Not enough Coins to reveal." : "Not enough Coins for a hint.");
    if (outcome.status === "plans") go({ name: "paywall", reason: "hints" });
  };

  const advance = () => {
    updateSave((draft) => {
      const next = continueAlmanac({ account: draft.account, hub: draft.hub }, new Date().toISOString(), cover(save, today), sprint);
      draft.account = next.account;
      draft.hub = next.hub;
    });
  };

  if (!run) {
    return (
      <main class="screen" data-screen="almanac">
        <TopBar title={AVENUE_NAME.almanac} onBack={() => go({ name: "home" })} />
      </main>
    );
  }

  if (run.finished) return <AlmanacResult run={run} />;

  const day = run.sprint ? (ALMANAC_DAYS[run.dayIndex - 1] ?? dayForDate(run.date)) : dayForDate(run.date);
  const source = day.clues[run.clueIndex]!;
  const clue = run.clues[run.clueIndex]!;
  const bank = source.letter_bank;
  const columns = bank.length <= 10 ? 5 : 6;
  const step = clue.ladder ?? 0;
  const hintSpent = clue.phase !== "play";
  const hintLabel = hintSpent
    ? "Light · used"
    : step >= 2
      ? (save.account.coins < 60 ? `Reveal · 60 · ${save.account.coins}` : "Reveal · 60")
      : step === 1 ? "Hint · light the stones" : "Hint · first letter";
  const lit = new Set<number>();
  if (clue.lit) {
    const need = new Map<string, number>();
    for (const letter of source.answer) need.set(letter, (need.get(letter) ?? 0) + 1);
    bank.forEach((letter, index) => {
      const left = need.get(letter) ?? 0;
      const lockedOrPlaced = clue.placed.includes(index);
      if (left > 0 && !lockedOrPlaced) {
        lit.add(index);
        need.set(letter, left - 1);
      } else if (left > 0) {
        need.set(letter, left - 1);
      }
    });
  }
  return (
    <main class="screen almanac-play" data-screen="almanac" data-clue={run.clueIndex + 1} data-theme={run.theme} data-n={run.n} data-skin={skin}>
      <TopBar title={`${AVENUE_NAME.almanac} #${run.n}`} onBack={() => go({ name: "home" })} />
      <p class="almanac-theme">{run.theme}</p>
      <div class="almanac-pips" aria-label={`${run.clueIndex + 1} of 5`}>
        {run.clues.map((item, index) => (
          <span key={index} class={index === run.clueIndex ? "pip now" : item.pip ? "pip done" : "pip"}>{item.pip ? <PipMark pip={item.pip} /> : index === run.clueIndex ? <i class="pip-dot" /> : ""}</span>
        ))}
        <span>{run.clueIndex + 1} of 5</span>
      </div>
      <article class="almanac-page" data-book={skin}>
        <p>{source.clue}</p>
      </article>
      <div class="board-well almanac-well">
      <div class={`almanac-blanks ${clue.phase === "play" && clue.misses > 0 && !filled(clue) ? "amber" : ""} ${clue.phase === "reveal" ? "moonlit" : ""}`}>
        {clue.phase === "reveal"
          ? source.answer.split("").map((letter, index) => (
            <span key={index} class="blank locked" aria-label={`Blank ${index + 1} of ${source.answer.length}, ${letter}, revealed`}>{letter}</span>
          ))
          : clue.placed.map((socket, index) => (
            <button
              key={index}
              type="button"
              class={`blank ${clue.locked[index] ? "locked" : ""}`}
              data-blank={index}
              aria-label={socket == null ? `Blank ${index + 1} of ${clue.placed.length}, empty` : `Blank ${index + 1} of ${clue.placed.length}, ${bank[socket]}, ${clue.locked[index] ? "hint locked" : "placed"}`}
              onClick={() => updateSave((draft) => {
                const next = liftAlmanac({ account: draft.account, hub: draft.hub }, index, sprint);
                draft.account = next.account;
                draft.hub = next.hub;
              })}
            >
              {socket == null ? "" : bank[socket]}
              {clue.locked[index] && <i aria-hidden="true" />}
            </button>
          ))}
      </div>
      {!save.hub.almanac.taught && <p class="help">Tap stones to spell the answer.</p>}
      {clue.phase === "play" && clue.misses > 0 && (
        <p class="help">{clue.repeated ? "You tried that word. " : ""}{3 - clue.misses} tries left</p>
      )}
      {clue.phase === "reveal" && <p class="help">The answer was <strong>{source.answer}</strong>. {source.fact_note}</p>}
      <div class={`stone-bank ${flash ? "flash" : ""}`} style={{ gridTemplateColumns: `repeat(${columns}, minmax(48px, 1fr))` }} data-bank={bank.join("")} data-lit={clue.lit ? "yes" : "no"}>
        {bank.map((letter, index) => {
          const used = clue.placed.includes(index);
          return (
            <button
              key={index}
              type="button"
              class={`stone ${used ? "used" : ""} ${lit.has(index) ? "lit" : ""}`}
              data-stone={index}
              disabled={used || clue.phase !== "play"}
              aria-label={`Letter stone ${letter}`}
              onClick={(event) => {
                buzz(save.settings.haptics !== false, "select");
                const from = event.currentTarget.getBoundingClientRect();
                const blank = document.querySelector(".almanac-blanks .blank:not(.locked)");
                updateSave((draft) => {
                  const next = placeAlmanac({ account: draft.account, hub: draft.hub }, index, sprint);
                  draft.account = next.account;
                  draft.hub = next.hub;
                });
                if (blank) {
                  fly({
                    from,
                    to: blank.getBoundingClientRect(),
                    className: "stone-flight",
                    ms: 180,
                    landMs: 140,
                    label: letter,
                    reduced: motionReduced(save.settings.reducedMotion),
                  });
                }
                buzz(save.settings.haptics !== false, "softLand");
              }}
            >
              {used ? "" : letter}
            </button>
          );
        })}
      </div>
      </div>
      <div class="almanac-actions">
        <button class="play-btn ghost" type="button" data-hit aria-label="Backspace" disabled={clue.phase !== "play"} onClick={() => updateSave((draft) => {
          const next = backspaceAlmanac({ account: draft.account, hub: draft.hub }, sprint);
          draft.account = next.account;
          draft.hub = next.hub;
        })}>⌫</button>
        <button class={`play-btn ghost ${hintSpent ? "hint-used" : ""}`} type="button" data-hit data-hint-step={step + 1} disabled={hintSpent || (step >= 2 && save.account.coins < 60)} aria-disabled={hintSpent || (step >= 2 && save.account.coins < 60)} aria-label={hintSpent ? "Light · used" : hintLabel} onClick={() => { if (step >= 2) setRevealOffer(true); else hint(); }}>{hintLabel}</button>
        <button class="play-btn" type="button" data-hit disabled={clue.phase !== "play" || !filled(clue)} onClick={light}>Light</button>
      </div>
      {revealOffer && (
        <div class="scrim" role="presentation">
          <div class="sheet" role="dialog" aria-labelledby="almanac-reveal" data-reveal-offer="yes">
            <h2 id="almanac-reveal">Reveal · 60 Coins</h2>
            <p>Show this answer for 60 Coins. The clue counts as revealed.</p>
            <button class="play-btn wide" type="button" data-hit onClick={() => { hint(); setRevealOffer(false); }}>Reveal · 60 Coins</button>
            <button class="play-btn wide ghost" type="button" data-hit onClick={() => setRevealOffer(false)}>Not now</button>
          </div>
        </div>
      )}
      {clue.phase === "fact" && (
        <div class="scrim" role="presentation">
          <div class="sheet" role="dialog" aria-labelledby="almanac-fact">
            <h2 id="almanac-fact"><PipMark pip={clue.pip ?? "clean"} /> {spelled(clue, bank)}</h2>
            <p>{source.fact_note}</p>
            <button class="play-btn wide" type="button" data-hit disabled={!nextReady} onClick={advance}>{run.clueIndex === 4 ? "See the page" : "Next"}</button>
          </div>
        </div>
      )}
      {clue.phase === "reveal" && (
        <button class="play-btn wide" type="button" data-hit onClick={advance}>Reveal & continue</button>
      )}
    </main>
  );
}

function AlmanacResult(props: { run: AlmanacRun }): JSX.Element {
  const { save, view } = useSnap();
  const day = props.run.sprint ? (ALMANAC_DAYS[props.run.dayIndex - 1] ?? dayForDate(props.run.date)) : dayForDate(props.run.date);
  const pips = props.run.clues.map((clue) => clue.pip ?? "revealed");
  const card = shareCard(props.run.n, props.run.theme, pips);
  const streak = hubSnapshot({ today: view.today, cleared: save.hub.cleared, covered: cover(save, view.today) }).streaks.almanac.current;
  return (
    <main class="screen almanac-result" data-screen="almanac-result" data-solved={props.run.solved} data-seals={props.run.seals}>
      <TopBar title={`${AVENUE_NAME.almanac} #${props.run.n}`} onBack={() => go({ name: "home" })} />
      <h1 class="greeting">{props.run.solved > 0 ? `${props.run.solved} of 5 solved` : "Tomorrow's Almanac is waiting."}</h1>
      {graceResultLine(props.run) && <p class="help" data-grace="yes">{graceResultLine(props.run)}</p>}
      {props.run.solved > 0 && <span class="motes" aria-hidden="true">{Array.from({ length: 12 }, (_, index) => <i key={index} style={{ ["--i" as string]: String(index) }} />)}</span>}
      <p class="almanac-pips done-row" aria-label={card.fallback}>{pips.map((pip, index) => <PipMark key={index} pip={pip} />)}</p>
      <p class="result-meta">Streak {streak}</p>
      {props.run.seals > 0 && <p class="seal-row" aria-label={`${props.run.seals} seals`}>{Array.from({ length: props.run.seals }, (_, index) => <svg key={index} viewBox="0 0 24 24" width="24" height="24" aria-hidden="true"><path d="M12 2.5 14.2 8.2 20.2 9 15.6 13.2 16.8 19.2 12 16.2 7.2 19.2 8.4 13.2 3.8 9 9.8 8.2Z" fill="#F3A97A" /></svg>)}</p>}
      <ul class="learn">
        {day.clues.map((clue, index) => (
          <li key={clue.order} data-clue={index + 1}><strong>{clue.answer}</strong> {clue.fact_note} <span class="meta">{pips[index] === "clean" ? "Clean" : pips[index] === "hinted" ? "Hinted" : "Revealed"}</span></li>
        ))}
      </ul>
      <div class="results-keepsake" data-keepsake="yes"><img class="keepsake-art" src="/art/v1/cards/card-almanac@2x.webp" alt="" width="160" height="120" /></div>
      <pre class="share-card share-card-offscreen" data-share-card="text" aria-label={card.fallback}>{card.text}</pre>
      <div class="result-actions result-enter" data-actions>
        <button class="play-btn wide" type="button" data-hit onClick={() => { void navigator.clipboard?.writeText(card.text); }}>Share</button>
        <button class="play-btn wide ghost" type="button" data-hit onClick={() => go({ name: "home" })}>Back to Hub</button>
      </div>
    </main>
  );
}

function PipMark(props: { pip: Pip }): JSX.Element {
  if (props.pip === "clean") {
    return <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path d="M12 4c1.6 2.4 1.6 3.4 0 6 1.8-.8 3.4.2 3.4 2.6a3.4 3.4 0 0 1-6.8 0c0-2.4 1.6-3.4 3.4-2.6C10.4 7.4 10.4 6.4 12 4z" fill="#F3A97A" /></svg>;
  }
  if (props.pip === "hinted") {
    return <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path d="M12 3.2 13.6 8.4 19 10 13.6 11.6 12 16.8 10.4 11.6 5 10 10.4 8.4Z" fill="#F3A97A" /></svg>;
  }
  return <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path d="M14 4.2a7 7 0 1 0 5 11.2A6 6 0 0 1 14 4.2z" fill="#F3A97A" /></svg>;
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
