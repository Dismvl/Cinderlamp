import type { JSX } from "preact";
import { useSnap } from "./game/store";
import { Achievements } from "./ui/achievements";
import { Customize } from "./ui/customize";
import { GameSoon, Home, Soon } from "./ui/hub";
import { Paywall } from "./ui/paywall";
import { LiveConfirm } from "./ui/play";
import { DistrictsStub, HowTo, Settings, Stats, Toast } from "./ui/shell";
import { AVENUE_NAME } from "./ui/names";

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
      {route.name === "soon" && <Soon avenue={route.avenue} />}
      {route.name === "ember" && <GameSoon title={AVENUE_NAME.ember} body="The lantern board is next. Daily and endless will both open on this route." />}
      {route.name === "ember-result" && <GameSoon title={AVENUE_NAME.ember} body="Results open here after a run." />}
      {route.name === "mirrorwick" && <GameSoon title={AVENUE_NAME.mirrorwick} body="The two boards are next. One pour will move the room and the reflection." />}
      {sheet === "confirm-live" && <LiveConfirm />}
      <Toast />
    </div>
  );
}
