import { test } from "node:test";
import assert from "node:assert/strict";
import { shareText } from "../www/lib/share.js";

const nativeEnv = (log) => ({
  Capacitor: {
    isNativePlatform: () => true,
    Plugins: {
      Filesystem: { writeFile: async (opts) => { log.push(["write", opts]); return { uri: "file:///cache/" + opts.path }; } },
      Share: { share: async (opts) => { log.push(["share", opts]); } },
    },
  },
});

test("native: writes the text to the cache and opens the share sheet with that file", async () => {
  const log = [];
  const result = await shareText("devops-notebook-2026-12-07.md", "# hi", nativeEnv(log));
  assert.equal(result, "shared");
  assert.deepEqual(log[0][1], { path: "devops-notebook-2026-12-07.md", data: "# hi", directory: "CACHE", encoding: "utf8" });
  assert.equal(log[1][0], "share");
  assert.equal(log[1][1].url, "file:///cache/devops-notebook-2026-12-07.md");
});

test("native: a failing share sheet rejects so the UI can say so", async () => {
  const env = nativeEnv([]);
  env.Capacitor.Plugins.Share.share = async () => { throw new Error("no app"); };
  await assert.rejects(shareText("a.md", "x", env), /no app/);
});

test("native: a missing plugin is a clear error, not a crash", async () => {
  const env = { Capacitor: { isNativePlatform: () => true, Plugins: {} } };
  await assert.rejects(shareText("a.md", "x", env), /share/i);
});

test("browser: copies the text to the clipboard", async () => {
  let copied = null;
  const env = { navigator: { clipboard: { writeText: async (t) => { copied = t; } } } };
  assert.equal(await shareText("a.md", "some text", env), "copied");
  assert.equal(copied, "some text");
});

test("browser: no clipboard is a clear error", async () => {
  await assert.rejects(shareText("a.md", "x", { navigator: {} }), /clipboard/i);
});
