import { puzzleDateFrom } from "../src/core/time";
import { emptyAccount } from "../src/hub/account";
import { emptyHub } from "../src/hub/state";
import { layoutByKey, winningMove } from "../src/games/starpeaks/generate";
import { beginStarpeaks, currentRun, playStarpeaks } from "../src/games/starpeaks/session";

const date = puzzleDateFrom(new Date());
let books = beginStarpeaks({ account: emptyAccount(), hub: emptyHub() }, "daily", date);
let card = -1;
for (let step = 0; step < 80; step++) {
  const run = currentRun(books.hub, "daily");
  if (!run) throw new Error("missing starpeaks run");
  const layout = layoutByKey(run.layout);
  const move = winningMove(layout, run.tableau, run.stock, run.removed, run.drawn, run.topRank);
  if (!move) throw new Error("no winning line");
  if (move.kind === "play" && run.removed.length + 1 >= layout.n) {
    card = move.id;
    break;
  }
  const played = playStarpeaks(books, "daily", move, "t", new Set());
  if (played.status !== "ok") throw new Error("starpeaks line stalled");
  books = played.books;
}
if (card < 0) throw new Error("the last action was not a play");
process.stdout.write(JSON.stringify({ card, hub: books.hub, account: books.account }));
