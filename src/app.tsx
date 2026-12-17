import type { JSX } from "preact";
import { useSnap } from "./game/store";
import { Achievements } from "./ui/achievements";
import { Customize } from "./ui/customize";
import { EmberScreen } from "./ui/ember";
import { AlmanacScreen } from "./ui/almanac";
import { Home } from "./ui/hub";
import { StarpeaksScreen } from "./ui/starpeaks";
import { MirrorwickScreen } from "./ui/mirrorwick";
import { Paywall } from "./ui/paywall";
import { LiveConfirm } from "./ui/play";
import { DistrictsStub, HowTo, Settings, Stats, Toast } from "./ui/shell";

export function App(): JSX.Element {
  const { route, sheet } = useSnap();
  return (
    <div class="app">
      {route.name === "home" && <Home />}
      {route.name === "settings" && <Settings />}
      {route.name === "howto" && <HowTo />}
      {route.name === "stats" && <Stats />}
      {route.name === "paywall" && <Paywall reason={route.reason} />}
      {route.name === "districts" && <DistrictsStub />}
      {route.name === "achievements" && <Achievements />}
      {route.name === "customize" && <Customize />}
      {route.name === "starpeaks" && <StarpeaksScreen mode={route.mode} />}
      {route.name === "almanac" && <AlmanacScreen />}
      {route.name === "ember" && <EmberScreen mode={route.mode} />}
      {route.name === "ember-result" && <EmberScreen mode={route.mode} result />}
      {route.name === "mirrorwick" && <MirrorwickScreen />}
      {sheet === "confirm-live" && <LiveConfirm />}
      <Toast />
    </div>
  );
}
