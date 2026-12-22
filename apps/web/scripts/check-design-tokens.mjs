import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const css = readFileSync("app/globals.css", "utf8");

function token(name) {
  const match = css.match(new RegExp("--" + name + ":\\s*(#[0-9a-fA-F]{6})\\s*;"));
  assert.ok(match, "Missing design token --" + name);
  return match[1];
}

function luminance(hex) {
  const channels = [1, 3, 5].map((index) => parseInt(hex.slice(index, index + 2), 16) / 255);
  const linear = channels.map((channel) => channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4);
  return 0.2126 * linear[0] + 0.7152 * linear[1] + 0.0722 * linear[2];
}

function contrast(first, second) {
  const values = [luminance(first), luminance(second)].sort((a, b) => b - a);
  return (values[0] + 0.05) / (values[1] + 0.05);
}

const ground = token("qam-ground");
for (const name of ["qam-ink", "qam-cobalt", "qam-ruby", "qam-emerald"]) {
  const ratio = contrast(token(name), ground);
  assert.ok(ratio >= 4.5, "--" + name + " contrast is " + ratio.toFixed(2) + ":1; expected at least 4.5:1 on --qam-ground");
}

function allRules(selector) {
  const escaped = selector.replaceAll(".", "\\.");
  const matches = [...css.matchAll(new RegExp("(?:^|\\n|})\\s*" + escaped + "\\s*(?:,[^{]*)?\\{([^}]*)\\}", "g"))];
  assert.ok(matches.length, "Missing CSS rule for " + selector);
  return matches.map((match) => match[1]).join("\n");
}

const menu = allRules(".qam-menu-toggle");
assert.match(menu, /min-width:\s*44px/, "mobile menu target should be at least 44px wide");
assert.match(menu, /min-height:\s*44px/, "mobile menu target should be at least 44px tall");
const language = allRules(".qam-languages button");
assert.match(language, /min-width:\s*44px/, "language controls should be at least 44px wide");
assert.match(language, /min-height:\s*44px/, "language controls should be at least 44px tall");
const nav = allRules(".qam-nav a");
assert.match(nav, /min-height:\s*44px/, "navigation links should have at least 44px height");
const aiAction = allRules(".qam-ai-footer button");
assert.match(aiAction, /min-height:\s*44px/, "AI control actions should meet the 44px touch target");
const aiSelect = allRules(".qam-ai-route-grid select");
assert.match(aiSelect, /min-height:\s*44px/, "AI routing controls should meet the 44px touch target");
const mediaPicker = allRules(".qam-media-picker");
assert.match(mediaPicker, /min-height:\s*44px/, "media file picker should meet the 44px touch target");
const mediaAction = allRules(".qam-media-upload,.qam-media-reset");
assert.match(mediaAction, /min-height:\s*44px/, "media upload action should meet the 44px touch target");
const cmsPagination = allRules(".qam-cms .qam-cms-pagination button");
assert.match(cmsPagination, /min-height:\s*44px/, "CMS pagination controls should meet the 44px touch target");
const editorActions = allRules(".qam-editor .qam-editor-toolbar button");
assert.match(editorActions, /min-height:\s*44px/, "visual editor toolbar controls should meet the 44px touch target");
const editorImport = allRules(".qam-editor-file-import");
assert.match(editorImport, /min-height:\s*44px/, "visual editor import control should meet the 44px touch target");
const cmsHistoryActions = allRules(".qam-cms-history li button");
assert.match(cmsHistoryActions, /min-height:\s*44px/, "CMS history restore actions should meet the 44px touch target");

console.log("QAMARIYA design checks passed: text contrast and 44px touch targets.");
