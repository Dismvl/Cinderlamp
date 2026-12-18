import type { JSX } from "preact";
import { useState } from "preact/hooks";
import { addDays, formatLongDate } from "../core/time";
import { closePaywall, showToast, useSnap, type PaywallReason } from "../game/store";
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
  "mirrorwick-iap": "All-Access",
};

export function Paywall(props: { reason: PaywallReason }): JSX.Element {
  const { view } = useSnap();
  const [plan, setPlan] = useState<"year" | "founding" | "month">("year");
  const firstCharge = formatLongDate(addDays(view.today, PRICING.trialDays));
  const month = (PRICING.allAccessYearly / 12).toFixed(2);
  return (
    <main class="screen paywall" data-screen="paywall" data-reason={props.reason}>
      <TopBar title={TITLES[props.reason]} onBack={closePaywall} />
      <section class="plan-cards" aria-label="All-Access plan">
        <button type="button" class={`plan-card ${plan === "year" ? "on" : ""}`} aria-pressed={plan === "year"} onClick={() => setPlan("year")}>
          <strong>{usd(PRICING.allAccessYearly)}/year · about ${month}/month</strong>
          <span>7-day free trial, then {usd(PRICING.allAccessYearly)} a year. First charge {firstCharge}. Cancel anytime in Settings.</span>
        </button>
        <button type="button" class={`plan-card ${plan === "founding" ? "on" : ""}`} aria-pressed={plan === "founding"} onClick={() => setPlan("founding")}>
          <strong>{usd(PRICING.foundingYear)} for your first year, then {usd(PRICING.allAccessYearly)} a year.</strong>
        </button>
        <button type="button" class={`plan-card ${plan === "month" ? "on" : ""}`} aria-pressed={plan === "month"} onClick={() => setPlan("month")}>
          <strong>{usd(PRICING.allAccessMonthly)}/month · no trial.</strong>
        </button>
      </section>
      <p>All-Access unlocks every theme and skin in the catalog, including ones added later. Cathedral Glass is included with All-Access.</p>
      <section class="panel">
        <h2>No Ads, per game</h2>
        <ul class="price-list">
          <li>{AVENUE_NAME.mirrorwick} {usd(PRICING.noAds.mirrorwick)}</li>
          <li>{AVENUE_NAME.starpeaks} {usd(PRICING.noAds.starpeaks)}</li>
          <li>{AVENUE_NAME.ember} {usd(PRICING.noAds.ember)}</li>
          <li>{AVENUE_NAME.almanac} {usd(PRICING.noAds.almanac)}</li>
        </ul>
      </section>
      <section class="panel">
        <h2>Themes and skins</h2>
        <p>Themes are {usd(PRICING.themeMin)} to {usd(PRICING.themeMax)}. Cathedral Glass is {usd(PRICING.cathedral)}, and All-Access includes it too. Lamplit Cabinet and Dusk Almanac are {usd(PRICING.themeMin)} each.</p>
      </section>
      <p class="free-path">Free forever: every daily game, streaks, sharing and every accessibility setting.</p>
      <div class="pay-actions">
        <button class="play-btn wide" data-hit type="button" onClick={() => showToast("The store build takes the payment.")}>
          {plan === "month" ? "Subscribe monthly" : plan === "founding" ? "Start founding year" : `Start ${PRICING.trialDays}-day trial`}
        </button>
        <button class="play-btn wide ghost" data-hit type="button" onClick={closePaywall}>
          Keep playing free
        </button>
      </div>
    </main>
  );
}
