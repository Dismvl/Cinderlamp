import { buildLocalDaily } from "../src/core/daily";
import { puzzleDateFrom } from "../src/core/time";

const date = process.argv[2] ?? puzzleDateFrom(new Date());
const daily = buildLocalDaily(date);
console.log(JSON.stringify({
  date,
  panes: daily.panes.sol,
  lanterns: daily.lanterns.sol,
  candles: daily.candles.sol,
}));
