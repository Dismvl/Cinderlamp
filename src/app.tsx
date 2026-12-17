import type { JSX } from "preact";
import { useSnap } from "./game/store";
import { LiveConfirm, PlayScreen } from "./ui/play";
import { ResultScreen, TrioScreen } from "./ui/results";
import { DistrictsStub, Home, HowTo, Paywall, Settings, Stats, Toast } from "./ui/shell";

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
      {route.name === "play" && <PlayScreen puzzle={route.puzzle} />}
      {route.name === "result" && <ResultScreen puzzle={route.puzzle} />}
      {route.name === "trio" && <TrioScreen />}
      {sheet === "confirm-live" && route.name !== "play" && <LiveConfirm />}
      <Toast />
    </div>
  );
}
