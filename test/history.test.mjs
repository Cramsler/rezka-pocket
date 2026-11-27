import { test } from "node:test";
import assert from "node:assert/strict";
import { CookieJar } from "tough-cookie";
import { accountIdentity } from "../server/account.mjs";
import { parseHistory } from "../server/parse.mjs";
import { mergeHistory, libraryKey, readLibrary } from "../src/library.js";
import { write } from "../src/storage.js";
import { selectTranslator } from "../src/playback.js";

const row = (id, date, info) =>
  `<div id="videosave-${id}" class="b-videosaves__list_item"><div class="td date">${date}</div><div class="td title"><a href="https://rezka.fi/series/drama/${id}-serial-2026.html" data-cover_url="https://static.hdrezka.ac/poster.jpg">Сериал ${id}</a><small>(2026)</small></div><div class="td info">${info}<span class="info-holder"><a href="#continue">смотреть ещё 4 серии в 1 сезоне</a></span></div></div>`;
test("imports observed continue markup, ignoring recommendations and the header row", () => {
  const result = parseHistory(
    `<h1>Продолжить просмотр</h1><div id="videosaves-list"><div class="b-videosaves__list_item">Название</div>${row(101, "сегодня", "1 сезон 6 серия (Coldfilm)")}${row(102, "вчера", "2 сезон 24 серия (HDrezka Studio)")}${row(103, "03-10-2025", "Дубляж")}</div>`,
    new Date("2026-11-27T12:00:00Z"),
  );
  assert.equal(result.recognized, true);
  assert.equal(result.items.length, 3);
  assert.equal(result.items[0].episode, 6);
  assert.equal(result.items[0].season, 1);
  assert.equal(result.items[0].translatorName, "Coldfilm");
  assert.equal(result.items[0].time, null);
  assert.equal(result.items[0].poster, "https://static.hdrezka.ac/poster.jpg");
  assert.equal(result.items[1].updated, Date.parse("2026-11-26T00:00:00Z"));
  assert.equal(result.items[2].updated, Date.parse("2025-10-03T00:00:00Z"));
});
test("distinguishes an empty history from an unexpected source page", () => {
  assert.deepEqual(parseHistory('<div id="videosaves-list"></div>'), {
    recognized: true,
    items: [],
  });
  assert.equal(parseHistory("<h1>Something went wrong</h1>").recognized, false);
});
test("merging imports preserves PWA progress and deduplicates titles", () => {
  const local = { id: "101", episode: 7, time: 1234, updated: 1 };
  const imported = {
    id: "101",
    episode: 6,
    time: null,
    updated: 999,
    source: "rezka",
  };
  const other = { id: "102", episode: 2, updated: 8, source: "rezka" };
  const result = mergeHistory([local], [imported, other, other]);
  assert.equal(result.length, 2);
  assert.deepEqual(
    result.find((x) => x.id === "101"),
    local,
  );
  assert.equal(
    mergeHistory([other], [{ ...other, episode: 3, updated: 9 }])[0].episode,
    3,
  );
  assert.equal(mergeHistory([other], [{ ...other, episode: 4 }])[0].episode, 4);
});
test("libraries are separated by account and do not silently claim legacy data", () => {
  const saved = globalThis.localStorage,
    values = new Map();
  globalThis.localStorage = {
    getItem: (k) => values.get(k) ?? null,
    setItem: (k, v) => values.set(k, v),
  };
  try {
    write("history", [{ id: "legacy" }]);
    write(libraryKey("alice", "history"), [{ id: "a" }]);
    write(libraryKey("bob", "history"), [{ id: "b" }]);
    assert.deepEqual(readLibrary("alice").history, [{ id: "a" }]);
    assert.deepEqual(readLibrary("bob").history, [{ id: "b" }]);
    assert.deepEqual(readLibrary("new-user").history, []);
  } finally {
    if (saved === undefined) delete globalThis.localStorage;
    else globalThis.localStorage = saved;
  }
});
test("account identity remains stable when source session cookies rotate", () => {
  const first = new CookieJar(),
    second = new CookieJar(),
    other = new CookieJar(),
    key = Buffer.alloc(32, 42);
  first.setCookieSync("dle_user_id=123; Path=/", "https://rezka.fi/");
  second.setCookieSync("dle_user_id=123; Path=/", "https://rezka.fi/");
  other.setCookieSync("dle_user_id=456; Path=/", "https://rezka.fi/");
  first.setCookieSync("session=old; Path=/", "https://rezka.fi/");
  second.setCookieSync("session=new; Path=/", "https://rezka.fi/");
  assert.equal(
    accountIdentity(first, key, "old-login"),
    accountIdentity(second, key, "new-login"),
  );
  assert.notEqual(
    accountIdentity(first, key, "fallback"),
    accountIdentity(other, key, "fallback"),
  );
  assert.equal(accountIdentity(new CookieJar(), key), null);
  assert.equal(
    accountIdentity(new CookieJar(), key, "rezka-email:user@example.com"),
    accountIdentity(new CookieJar(), key, "rezka-email:user@example.com"),
  );
});
test("restores the source voice by name when history has no translator ID", () => {
  const voices = [
    { id: 56, title: "Дубляж" },
    { id: 565, title: "колдфильм (Coldfilm)" },
  ];
  assert.equal(
    selectTranslator(voices, { translatorName: "Coldfilm" }, 56),
    565,
  );
  assert.equal(selectTranslator(voices, { translatorName: "Unknown" }, 56), 56);
});
