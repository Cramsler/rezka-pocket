import { test } from "node:test";
import assert from "node:assert/strict";
import { enterVideoFullscreen } from "../src/playback.js";

test("fullscreen button uses native iPhone video fullscreen when available", async () => {
  let native = 0,
    standard = 0;
  await enterVideoFullscreen({
    webkitEnterFullscreen() {
      native++;
    },
    requestFullscreen() {
      standard++;
    },
  });
  assert.equal(native, 1);
  assert.equal(standard, 0);
});
test("fullscreen button requests standard video fullscreen on other browsers", async () => {
  let calls = 0;
  await enterVideoFullscreen({
    async requestFullscreen() {
      calls++;
    },
  });
  assert.equal(calls, 1);
});
test("fullscreen failures can be reported without interrupting playback", async () => {
  await assert.rejects(enterVideoFullscreen({}), /недоступен/);
  await assert.rejects(
    enterVideoFullscreen({
      requestFullscreen() {
        return Promise.reject(new Error("Denied"));
      },
    }),
    /Denied/,
  );
});
