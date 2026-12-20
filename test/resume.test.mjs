import { test } from "node:test";
import assert from "node:assert/strict";
import { positionLabel, resumePosition } from "../src/playback.js";

const saved = {
  time: 882.7,
  duration: 3000,
  translator: 56,
  season: 1,
  episode: 2,
};

test("resume button and video use the same voice track and episode", () => {
  assert.equal(resumePosition(saved, "56", 1, 2), saved);
  assert.equal(resumePosition(saved, 7, 1, 2), null);
  assert.equal(resumePosition(saved, 56, 1, 3), null);
  assert.equal(resumePosition(saved, 56, 2, 2), null);
});

test("finished and imported items with no timestamp offer a fresh start", () => {
  for (const time of [0, undefined, NaN, 2995, 3001]) {
    assert.equal(resumePosition({ ...saved, time }, 56, 1, 2), null);
  }
  assert.equal(resumePosition(undefined, 56, 1, 2), null);
});

test("resume labels use hour and minute boundaries", () => {
  assert.equal(positionLabel(5.8), "0:05");
  assert.equal(positionLabel(saved.time), "14:42");
  assert.equal(positionLabel(3601), "1:00:01");
});
