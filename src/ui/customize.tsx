import type { JSX } from "preact";
import { chooseCustomization, go, useSnap } from "../game/store";
import { accessLabel, activeId, CATALOG, type CustomizationKind } from "../hub/catalog";
import { usd } from "../hub/pricing";
import { AVENUE_NAME, customizationName } from "./names";
import { TopBar } from "./shell";

const GROUPS: { kind: CustomizationKind; title: string }[] = [
  { kind: "theme", title: "Themes" },
  { kind: "tile-skin", title: "Ember 2048 tiles" },
  { kind: "vial-style", title: "Mirrorwick vials" },
  { kind: "card-back", title: "Starpeaks backs" },
];

export function Customize(): JSX.Element {
  const { save } = useSnap();
  const preview = import.meta.env.DEV && save.settings.previewLockedThemes;
  return (
    <main class="screen" data-screen="customize">
      <TopBar title="Customization" onBack={() => go({ name: "home" })} />
      <p class="help">Defaults are yours. All-Access unlocks the rest of the catalog, including skins added later. Cathedral Glass is also included with annual.</p>
      {GROUPS.map((group) => (
        <section class="panel" key={group.kind}>
          <h2 class="kicker">{group.title}</h2>
          {CATALOG.filter((item) => item.kind === group.kind).map((item) => {
            const on = activeId(save.account.active, item.gameId, item.kind) === item.id;
            const label = accessLabel(save.account, item.id, { previewLocked: preview });
            const chip = on ? "In use" : label === "yours" ? "Yours" : label === "included" ? "Included" : label === "members" ? "Members" : label === "pack" ? "Pack" : item.priceUsd != null ? usd(item.priceUsd) : "Locked";
            const game = item.gameId === "hub" ? "Hub" : AVENUE_NAME[item.gameId as keyof typeof AVENUE_NAME];
            return (
              <button key={item.id} type="button" class={`theme-row ${on ? "on" : ""}`} data-hit data-item={item.id} onClick={() => chooseCustomization(item.id)}>
                <span>
                  {customizationName(item.nameKey)}
                  <span class="meta"> {game}</span>
                </span>
                <span class="chip">{chip}</span>
              </button>
            );
          })}
        </section>
      ))}
    </main>
  );
}
