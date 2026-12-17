import type { JSX } from "preact";
import { useState } from "preact/hooks";
import { applyTheme } from "../core/themes";
import { chooseCustomization, go, useSnap } from "../game/store";
import { accessLabel, activeId, QUIET_SLOT, slotNeedsQuietLine, themeIdOf, visibleItems, type Customization, type CustomizationKind } from "../hub/catalog";
import { usd } from "../hub/pricing";
import { TopBar } from "./shell";

const GROUPS: { kind: CustomizationKind; title: string; gameId: string }[] = [
  { kind: "theme", title: "Hub themes", gameId: "hub" },
  { kind: "card-back", title: "Card backs", gameId: "starpeaks" },
  { kind: "tile-skin", title: "Tile skins", gameId: "ember" },
  { kind: "vial-style", title: "Vial styles", gameId: "mirrorwick" },
  { kind: "book-skin", title: "Book skins", gameId: "almanac" },
];

export function Customize(): JSX.Element {
  const { save } = useSnap();
  const debug = save.settings.debugWardrobe;
  const [trying, setTrying] = useState<Customization | null>(null);
  const exit = () => {
    setTrying(null);
    applyTheme(document.documentElement, save.settings.theme, {
      highContrast: save.settings.highContrast,
      symbol: save.settings.symbolMode,
      reducedMotion: save.settings.reducedMotion === "on",
      marks: save.settings.colourMarks,
    });
  };
  const tryOn = (item: Customization) => {
    setTrying(item);
    const theme = themeIdOf(item.id);
    if (theme) {
      applyTheme(document.documentElement, theme, {
        highContrast: save.settings.highContrast,
        symbol: save.settings.symbolMode,
        reducedMotion: save.settings.reducedMotion === "on",
        marks: save.settings.colourMarks,
      });
    }
  };
  return (
    <main class="screen" data-screen="customize" data-debug-wardrobe={debug ? "yes" : "no"}>
      <TopBar title="Wardrobe" onBack={() => { exit(); go({ name: "home" }); }} />
      {trying && (
        <p class="preview-banner" role="status">
          Previewing {trying.name} · not applied. Leaving returns to Mistlit Garden.
          <button type="button" class="try-link" onClick={exit}>Exit preview</button>
        </p>
      )}
      <p class="help">Defaults are yours. A signed-off style can be tried before you buy it.</p>
      {GROUPS.map((group) => {
        const items = visibleItems(group.kind, group.gameId, debug);
        return (
          <section class="panel" key={group.kind} data-slot={group.kind}>
            <h2 class="kicker">{group.title}</h2>
            {items.map((item) => {
              const on = activeId(save.account.active, item.gameId, item.kind) === item.id;
              const label = accessLabel(save.account, item.id);
              const quietHouse = item.id.endsWith("quiet_house");
              return (
                <article key={item.id} class="wardrobe-row" data-item={item.id}>
                  <span class={`wardrobe-swatch swatch-${item.id.replace(/\./g, "-")}`} aria-hidden="true" />
                  <span class="wardrobe-copy">
                    <strong>{item.name}</strong>
                    {item.priceUsd != null && !item.default && <span class="lantern-line">Included with All-Access</span>}
                  </span>
                  <button type="button" class="try-link" data-hit onClick={() => tryOn(item)}>Try</button>
                  <StatusChip on={on} label={label} price={item.priceUsd} quietHouse={quietHouse} />
                  {!on && label !== "locked" && (item.default || label === "yours" || label === "included") && (
                    <button type="button" class="equip-link" data-hit onClick={() => chooseCustomization(item.id)}>Equip</button>
                  )}
                </article>
              );
            })}
            {slotNeedsQuietLine(group.kind, group.gameId) && <p class="more-styles">{QUIET_SLOT}</p>}
          </section>
        );
      })}
    </main>
  );
}

function StatusChip(props: { on: boolean; label: string; price: number | null; quietHouse: boolean }): JSX.Element {
  if (props.quietHouse) return <span class="status-chip perk">Mirrorwick No Ads</span>;
  if (props.on) return <span class="status-chip equipped">✓ Equipped</span>;
  if (props.label === "yours" || props.label === "included") return <span class="status-chip owned">✓ Owned</span>;
  if (props.price != null) return <span class="status-chip price">{usd(props.price)}</span>;
  return <span class="status-chip owned">✓ Owned</span>;
}
