import type { JSX } from "preact";
import { useEffect, useRef } from "preact/hooks";
import { showToast, useSnap } from "./game/store";
import { achievementById } from "./hub/account";
import { Achievements } from "./ui/achievements";
import { Customize } from "./ui/customize";
import { EmberScreen } from "./ui/ember";
import { AlmanacScreen, SprintLobby } from "./ui/almanac";
import { ArchiveScreen } from "./ui/archive";
import { CoinsScreen, Home, StoryScreen } from "./ui/hub";
import { StarpeaksScreen } from "./ui/starpeaks";
import { MirrorwickScreen } from "./ui/mirrorwick";
import { BLOCKGAME_ENABLED } from "./games/blockgame/flag";
import { BlockgameScreen } from "./ui/blockgame";
import { Paywall } from "./ui/paywall";
import { LiveConfirm } from "./ui/play";
import { DistrictsStub, HowTo, Settings, Stats, Toast } from "./ui/shell";

export function App(): JSX.Element {
  const { route, sheet, save } = useSnap();
  const seen = useRef<Set<string> | null>(null);
  useEffect(() => {
    const claimed = new Set(
      Object.entries(save.account.achievements).filter(([, progress]) => progress.status === "claimed").map(([id]) => id),
    );
    if (seen.current) {
      const fresh = [...claimed].filter((id) => !seen.current?.has(id));
      const pick = fresh.find((id) => id === "hub_first_light") ?? fresh[0];
      if (pick) {
        const def = achievementById(pick);
        const title = def?.title ?? pick;
        const reward = def?.reward ?? 0;
        showToast(reward > 0 ? `Achievement: ${title}, +${reward} Coins` : `Achievement: ${title}`);
      }
    }
    seen.current = claimed;
  }, [save.account.achievements]);
  return (
    <div class="app">
      {route.name === "home" && <Home />}
      {route.name === "coins" && <CoinsScreen />}
      {route.name === "story" && <StoryScreen />}
      {route.name === "archive" && <ArchiveScreen />}
      {route.name === "settings" && <Settings />}
      {route.name === "howto" && <HowTo />}
      {route.name === "stats" && <Stats />}
      {route.name === "paywall" && <Paywall reason={route.reason} />}
      {route.name === "districts" && <DistrictsStub />}
      {route.name === "achievements" && <Achievements />}
      {route.name === "customize" && <Customize />}
      {route.name === "starpeaks" && <StarpeaksScreen mode={route.mode} />}
      {route.name === "almanac" && <AlmanacScreen sprint={route.sprint === true} />}
      {route.name === "sprint" && <SprintLobby />}
      {route.name === "ember" && <EmberScreen mode={route.mode} />}
      {route.name === "ember-result" && <EmberScreen mode={route.mode} result />}
      {route.name === "mirrorwick" && <MirrorwickScreen mode={route.mode} level={route.level} />}
      {route.name === "blockgame" && BLOCKGAME_ENABLED && <BlockgameScreen mode={route.mode} />}
      {sheet === "confirm-live" && <LiveConfirm />}
      <Toast />
    </div>
  );
}
