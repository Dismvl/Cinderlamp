import type { JSX } from "preact";
import { useState } from "preact/hooks";
import { closePaywall, showToast, type PaywallReason } from "../game/store";
import { PRICING, usd } from "../hub/pricing";
import { AVENUE_NAME } from "./names";
import { TopBar } from "./shell";

const TITLES: Record<PaywallReason, string> = {
  members: "All-Access",
  pack: "Cathedral Glass",
  archive: "Archive",
  hints: "Hints",
  "all-access": "All-Access",
  "no-ads": "No Ads",
  theme: "Themes",
  skin: "Skins",
  "mirrorwick-iap": "Mirrorwick",
};

export function Paywall(props: { reason: PaywallReason }): JSX.Element {
  const [plan, setPlan] = useState<"year" | "month">("year");
  const yearly = plan === "year";
  return (
    <main class="screen paywall" data-screen="paywall" data-reason={props.reason}>
      <TopBar title={TITLES[props.reason]} onBack={closePaywall} />
      <p class="help">Payments aren't on yet. These are the prices the gates use. Nothing is charged.</p>
      <section class={`panel ${props.reason === "all-access" || props.reason === "members" ? "focus-plan" : ""}`}>
        <h2>All-Access</h2>
        <div class="segmented" role="radiogroup" aria-label="All-Access plan">
          <button type="button" role="radio" data-hit aria-checked={yearly} class={yearly ? "on" : ""} onClick={() => setPlan("year")}>
            Yearly
          </button>
          <button type="button" role="radio" data-hit aria-checked={!yearly} class={!yearly ? "on" : ""} onClick={() => setPlan("month")}>
            Monthly
          </button>
        </div>
        <p class="price">{yearly ? `${usd(PRICING.allAccessYearly)} / year` : `${usd(PRICING.allAccessMonthly)} / month`}</p>
        <p>{usd(PRICING.allAccessMonthly)} a month, or {usd(PRICING.allAccessYearly)} a year.</p>
        {yearly && <p>Includes a {PRICING.trialDays}-day trial. Annual is selected to start.</p>}
        <p>Founding first year {usd(PRICING.foundingYear)}, while the launch offer is up.</p>
        <p>All-Access unlocks every theme and skin in the catalog, including ones added later, except where a price says otherwise. Cathedral Glass is included with annual.</p>
      </section>
      <section class="panel">
        <h2>No Ads, per game</h2>
        <ul class="price-list">
          <li>{AVENUE_NAME.mirrorwick} {usd(PRICING.noAds.mirrorwick)}</li>
          <li>{AVENUE_NAME.starpeaks} {usd(PRICING.noAds.starpeaks)}</li>
          <li>{AVENUE_NAME.ember} {usd(PRICING.noAds.ember)}</li>
          <li>{AVENUE_NAME.almanac} {usd(PRICING.noAds.almanac)}</li>
        </ul>
      </section>
      <section class={`panel ${props.reason === "theme" || props.reason === "pack" || props.reason === "skin" ? "focus-plan" : ""}`}>
        <h2>Themes and skins</h2>
        <p>Themes are {usd(PRICING.themeMin)} to {usd(PRICING.themeMax)}. Cathedral Glass is {usd(PRICING.cathedral)} and included with annual.</p>
      </section>
      <section class={`panel ${props.reason === "mirrorwick-iap" ? "focus-plan" : ""}`}>
        <h2>{AVENUE_NAME.mirrorwick}</h2>
        <p>Starter pack and boosters aren't for sale yet. This is the placeholder those buttons open.</p>
      </section>
      <div class="pay-actions">
        <button
          class="play-btn wide"
          data-hit
          type="button"
          onClick={() => showToast("Payments aren't on yet.")}
        >
          {yearly ? `Start ${PRICING.trialDays}-day trial` : "Subscribe monthly"}
        </button>
        <button class="play-btn wide ghost" data-hit type="button" onClick={closePaywall}>
          Not now
        </button>
      </div>
    </main>
  );
}
