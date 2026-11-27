import { test } from "node:test";
import assert from "node:assert/strict";
import { selectStream } from "../src/playback.js";

const streams = ["360p", "720p", "1080p", "1080p Ultra"].map((quality) => ({
  quality,
  urls: [`https://cdn.test/${encodeURIComponent(quality)}.m3u8`],
}));
test("the quality chosen before playback determines the selected source", () => {
  assert.equal(
    selectStream(streams, "1080p Ultra").urls[0],
    "https://cdn.test/1080p%20Ultra.m3u8",
  );
  assert.equal(selectStream(streams, "360p"), streams[0]);
});
test("a different episode falls back to an available quality", () => {
  assert.equal(
    selectStream(streams.slice(0, 2), "1080p Ultra").quality,
    "720p",
  );
  assert.equal(selectStream([streams[0]], "720p").quality, "360p");
  assert.equal(selectStream([], "720p"), undefined);
});
