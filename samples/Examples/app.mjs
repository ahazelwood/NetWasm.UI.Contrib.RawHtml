import { open } from "./browser/Examples.mjs";

const app = await open();
app.start();
document.documentElement.dataset.ready = "";
