import type { JSX } from "preact";
import { formatLongDate } from "../core/time";
import { go, openPaywall, updateSave, useSnap } from "../game/store";
import { archiveDates, startArchiveReplay } from "../hub/archive";
import type { AvenueId } from "../hub/avenues";
import { AVENUE_NAME } from "./names";
import { TopBar } from "./shell";

const GAMES: AvenueId[] = ["mirrorwick", "starpeaks", "ember", "almanac", "blockgame"];

export function ArchiveScreen(): JSX.Element {
  const { save, view } = useSnap();
  const member = save.account.isAllAccessMember;
  const dates = archiveDates(view.today);
  return (
    <main class="screen" data-screen="archive">
      <TopBar title="Past dailies" onBack={() => go({ name: "stats" })} />
      <p class="help">
        {member
          ? "Replay a past daily. Archive plays do not change streaks, Hub Light, or Coins."
          : "Your own past results stay free to view. Replaying a past daily is part of All-Access."}
      </p>
      {dates.length === 0 && <p class="help">The archive opens after the first Hub day.</p>}
      <ol class="archive-list" data-archive="yes">
        {dates.map((date) => (
          <li key={date} class="panel archive-day">
            <p class="archive-date">{formatLongDate(date)}</p>
            <div class="archive-games">
              {GAMES.map((avenue) => (
                <button
                  key={avenue}
                  type="button"
                  data-hit
                  data-archive-game={avenue}
                  data-archive-date={date}
                  onClick={() => {
                    if (!member) {
                      openPaywall("archive");
                      return;
                    }
                    let ok = false;
                    updateSave((draft) => {
                      ok = startArchiveReplay(draft, avenue, date, view.today);
                    });
                    if (!ok) return;
                    if (avenue === "blockgame") go({ name: "blockgame", mode: "daily" });
                    else if (avenue === "almanac") go({ name: "almanac" });
                    else if (avenue === "starpeaks") go({ name: "starpeaks", mode: "daily" });
                    else if (avenue === "ember") go({ name: "ember", mode: "daily" });
                    else go({ name: "mirrorwick", mode: "daily" });
                  }}
                >
                  {AVENUE_NAME[avenue]}
                  {!member && <span class="help"> All-Access</span>}
                </button>
              ))}
            </div>
          </li>
        ))}
      </ol>
    </main>
  );
}
