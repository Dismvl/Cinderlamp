import type { JSX } from "preact";
import { PlayScreen } from "./ui/play";
import { DistrictsStub, Home, HowTo, Paywall, Settings, Stats, Toast } from "./ui/shell";
import { useSnap } from "./game/store";

export function App(): JSX.Element {
  const { route } = useSnap();
  return (
    <div class="app">
      {route.name === "home" && <Home />}
      {route.name === "settings" && <Settings />}
      {route.name === "howto" && <HowTo />}
      {route.name === "stats" && <Stats />}
      {route.name === "paywall" && <Paywall reason={route.reason} />}
      {route.name === "districts" && <DistrictsStub />}
      {route.name === "play" && <PlayScreen puzzle={route.puzzle} />}
      {route.name === "result" && <PlayScreen puzzle={route.puzzle} />}
      {route.name === "trio" && <Home />}
      <Toast />
    </div>
  );
}
