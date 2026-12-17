import type { JSX } from "preact";
import { go, updateSave, useSnap } from "../game/store";
import { claim, progressOf, visibleAchievements } from "../hub/account";
import { achievementCopy, AVENUE_NAME } from "./names";
import { TopBar } from "./shell";

export function Achievements(): JSX.Element {
  const { save } = useSnap();
  const rows = visibleAchievements(save.account);
  return (
    <main class="screen" data-screen="achievements">
      <TopBar title="Achievements" onBack={() => go({ name: "home" })} />
      <p class="credit-line">{save.account.credits} credits</p>
      <p class="help">Credits come from achievements and from finishing a daily. They aren't bought.</p>
      <section class="panel">
        {rows.map((def) => {
          const state = progressOf(save.account, def.id);
          const copy = achievementCopy(def.nameKey);
          const game = def.gameId === "hub" ? "Hub" : AVENUE_NAME[def.gameId as keyof typeof AVENUE_NAME] ?? def.gameId;
          return (
            <article key={def.id} class="achieve" data-achievement={def.id} data-status={state.status}>
              <div>
                <h2>{copy.name}</h2>
                <p>{copy.detail}</p>
                <p class="meta">{game} · {Math.min(state.progress, def.target)} / {def.target} · {def.reward} credits</p>
              </div>
              {state.status === "unlocked" && (
                <button
                  class="play-btn"
                  type="button"
                  data-hit
                  onClick={() => updateSave((draft) => {
                    const result = claim(draft.account, def.id, new Date().toISOString());
                    if (result.ok) draft.account = result.account;
                  })}
                >
                  Claim
                </button>
              )}
              {state.status === "claimed" && <span class="chip">Claimed</span>}
              {state.status === "locked" && <span class="chip">Locked</span>}
            </article>
          );
        })}
      </section>
    </main>
  );
}
