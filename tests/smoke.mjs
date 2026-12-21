import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const html = await readFile(new URL("../index.html", import.meta.url), "utf8");
const scripts = [...html.matchAll(/<script>([\\s\\S]*?)<\\/script>/g)];
assert.equal(scripts.length, 1, "Expected one inline application script");
assert.doesNotThrow(() => new Function(scripts[0][1]), "Inline JavaScript must parse");

for (const id of [
  "globe", "search", "place-list", "cities", "cables", "landing",
  "centers", "exchanges", "detail-title", "detail-lat", "detail-lon",
  "zoom-in", "zoom-out", "reset-view"
]) {
  assert.match(html, new RegExp('id="' + id + '"'), "Missing required UI element: " + id);
}

assert.match(html, /pointerdown/);
assert.match(html, /pointermove/);
assert.match(html, /pointerup/);
assert.match(html, /addEventListener\("wheel"/);
assert.match(html, /prefers-reduced-motion/);
assert.match(html, /City-level/);
assert.match(html, /not a facility or cable landing location/i);
assert.doesNotMatch(html, /fonts\\.googleapis\\.com|fonts\\.gstatic\\.com/i);
assert.doesNotMatch(scripts[0][1], /\\b(fetch|XMLHttpRequest|WebSocket)\\b/);
console.log("WorldTrace source checks passed.");
