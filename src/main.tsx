import { render } from "preact";
import { App } from "./app";
import { boot, wake } from "./game/store";
import { registerPwa } from "./pwa";
import "@fontsource-variable/fraunces/full.css";
import "@fontsource-variable/figtree/wght.css";
import "@fontsource/cormorant-garamond/latin-500.css";
import "@fontsource/cormorant-garamond/latin-600.css";
import "@fontsource/nunito-sans/latin-400.css";
import "@fontsource/nunito-sans/latin-600.css";
import "@fontsource/spectral/latin-500.css";
import "@fontsource/spectral/latin-600.css";
import "@fontsource/jost/latin-400.css";
import "@fontsource/jost/latin-500.css";
import "@fontsource/eb-garamond/latin-500.css";
import "@fontsource/eb-garamond/latin-600.css";
import "@fontsource/source-sans-3/latin-400.css";
import "@fontsource/source-sans-3/latin-600.css";
import "./styles.css";

boot();
registerPwa();
document.addEventListener("visibilitychange", () => {
  if (!document.hidden) wake();
});
window.setInterval(() => wake(), 60_000);
const root = document.querySelector("#app");
if (root) render(<App />, root);
