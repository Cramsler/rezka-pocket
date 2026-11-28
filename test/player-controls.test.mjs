import { test } from "node:test";
import assert from "node:assert/strict";
import {
  playbackSpeed,
  episodeNeighbors,
  isWatchedEpisode,
} from "../src/playback.js";
import { read, write } from "../src/storage.js";

test("playback speed survives a new player and invalid stored values fall back to normal", () => {
  const original = globalThis.localStorage,
    values = new Map();
  globalThis.localStorage = {
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, value),
  };
  try {
    write("speed", 1.5);
    assert.equal(playbackSpeed(read("speed", 1)), 1.5);
    assert.equal(playbackSpeed("1.75"), 1.75);
    for (const bad of [null, 0, -1, 100, "broken", {}])
      assert.equal(playbackSpeed(bad), 1);
    assert.equal(values.size, 1);
  } finally {
    if (original === undefined) delete globalThis.localStorage;
    else globalThis.localStorage = original;
  }
});
test("episode navigation respects season boundaries even when source order is reversed", () => {
  const list = [
    { season: 2, episode: 2 },
    { season: 2, episode: 1 },
    { season: 1, episode: 2 },
    { season: 1, episode: 1 },
  ];
  assert.deepEqual(episodeNeighbors(list, 1, 2), {
    previous: { season: 1, episode: 1 },
    next: { season: 2, episode: 1 },
  });
  assert.equal(episodeNeighbors(list, 1, 1).previous, null);
  assert.equal(episodeNeighbors(list, 2, 2).next, null);
  assert.deepEqual(episodeNeighbors([], 0, 0), { previous: null, next: null });
  assert.deepEqual(episodeNeighbors(list, 9, 9), {
    previous: null,
    next: null,
  });
  assert.equal(list[0].season, 2);
});
test("watched marks are derived from existing saved position, without per-episode storage", () => {
  const saved = { season: 2, episode: 4, time: 80 };
  assert.equal(isWatchedEpisode({ season: 1, episode: 20 }, saved), true);
  assert.equal(isWatchedEpisode({ season: 2, episode: 3 }, saved), true);
  assert.equal(isWatchedEpisode({ season: 2, episode: 4 }, saved), false);
  assert.equal(isWatchedEpisode({ season: 2, episode: 5 }, saved), false);
  assert.equal(isWatchedEpisode({ season: 3, episode: 1 }, saved), false);
  assert.equal(isWatchedEpisode({ season: 1, episode: 1 }, undefined), false);
});
