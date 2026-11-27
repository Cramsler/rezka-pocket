import { test } from "node:test";
import assert from "node:assert/strict";
import {
  sourcePath,
  parsePage,
  parseDetail,
  playerInfo,
  streamsFrom,
  episodesFrom,
  sourceMessage,
} from "../server/parse.mjs";

// HTML structure and initializer observed in the live Rezka page. Stream URLs are synthetic.
const episode = (s, e) =>
  `<li class="b-simple_episode__item" data-season_id="${s}" data-episode_id="${e}">Серия ${e}</li>`;
const card = `<div class="b-content__inline_item" data-id="92793" data-url="/series/drama/92793-glubina-2026.html"><a><img src="https://static.hdrezka.ac/cover.jpg"></a><div class="b-content__inline_item-link"><a href="/series/drama/92793-glubina-2026.html">Глубина</a><div class="misc">2026, Канада, Драмы</div></div></div>`;
test("upstream paths stay on the fixed host and allowed sections", () => {
  assert.equal(
    sourcePath("https://rezka.fi/series/?filter=popular"),
    "/series/?filter=popular",
  );
  assert.equal(
    sourcePath("/search/?q=%D0%BA%D0%B8%D0%BD%D0%BE"),
    "/search/?q=%D0%BA%D0%B8%D0%BD%D0%BE",
  );
  for (const bad of [
    "https://evil.test/films/",
    "//evil.test/films/",
    "http://127.0.0.1/films/",
    "/films/../../ajax/login/",
    "https://user@rezka.fi/films/",
    "/ajax/login/",
    "javascript:alert(1)",
  ])
    assert.throws(() => sourcePath(bad));
});
test("catalog removes slider duplicates and finds next page", () => {
  const p = parsePage(
    `<div id="newest-slider-content">${card}</div>${card}<div class="b-navigation"><a href="/page/2/?filter=popular">2</a></div>`,
    "/?filter=popular",
  );
  assert.equal(p.items.length, 1);
  assert.equal(p.featured.length, 1);
  assert.equal(p.items[0].title, "Глубина");
  assert.equal(p.next, "/page/2/?filter=popular");
});
test("detects the login wall instead of presenting an empty catalog", () =>
  assert.deepEqual(
    parsePage('<title>Вход на HDrezka</title><form id="loginForm"></form>'),
    { loginRequired: true },
  ));
test("formats the actual object-shaped login validation response", () => {
  assert.equal(
    sourceMessage({ email: "<b>Недопустимый email или пароль</b>" }),
    "Недопустимый email или пароль",
  );
  assert.equal(sourceMessage(undefined, "Ошибка"), "Ошибка");
});
test("extracts JSON player initializer without executing JavaScript", () => {
  const s = `sof.tv.initCDNSeriesEvents(92793, 56, 1, 2, false, 'rezka.fi', true, false, {"id":"cdnplayer","streams":"[720p]https://cdn.test/a.m3u8","note":"a } brace"},function(){throw 'do not execute';});`;
  assert.equal(playerInfo(s).translator, 56);
  assert.equal(playerInfo(s).episode, 2);
  assert.equal(playerInfo(s).note, "a } brace");
  assert.equal(
    playerInfo(
      `sof.tv.initCDNMoviesEvents(1,2,0,0,0,'rezka.fi',true,false,{ streams: evil() });`,
    ),
    null,
  );
});
test("supports HLS and MP4 qualities and alternate hosts", () => {
  const result = streamsFrom(
    "[360p]https://cdn.test/360.m3u8 or https://alt.test/360.m3u8,[720p]https://cdn.test/720.mp4",
  );
  assert.equal(result.length, 2);
  assert.equal(result[0].urls.length, 2);
  assert.equal(result[1].quality, "720p");
  assert.deepEqual(streamsFrom("[720p]javascript:alert(1)"), []);
  assert.deepEqual(streamsFrom(null), []);
});
test("premium quality labels are plain text without embedded HTML", () => {
  const streams = streamsFrom(
    '[1080p]https://cdn.test/hd.m3u8,[<span class="pjs-prem-quality">1080p Ultra<img src="https://static.hdrezka.ac/prem-icon.svg" alt=""></span>]https://cdn.test/ultra.m3u8',
  );
  assert.deepEqual(
    streams.map((s) => s.quality),
    ["1080p", "1080p Ultra"],
  );
  assert.equal(streams[1].urls[0], "https://cdn.test/ultra.m3u8");
});

test("HTML-escaped premium labels also display as plain quality names", () => {
  const raw =
    '<span class="pjs-prem-quality">1080p Ultra<img src="https://static.hdrezka.ac/prem-icon.svg" alt=""></span>';
  const escape = (value) =>
    value
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;")
      .replaceAll('"', "&quot;");
  for (const label of [escape(raw), escape(escape(raw))]) {
    const streams = streamsFrom(`[${label}]https://cdn.test/ultra.m3u8`);
    assert.equal(streams[0].quality, "1080p Ultra");
  }
});

test("episodes retain season identity and reject invalid entries", () => {
  assert.deepEqual(
    episodesFrom(episode(1, 1) + episode(2, 1) + episode("oops", 1)),
    [
      { season: 1, episode: 1, title: "Серия 1" },
      { season: 2, episode: 1, title: "Серия 1" },
    ],
  );
});
test("detail extracts metadata, text and translator flags safely", () => {
  const html = `<div class="b-post__title"><h1>Глубина</h1></div><div class="b-post__origtitle">Below</div><div class="b-sidecover"><img src="https://static.hdrezka.ac/poster.jpg"></div><table class="b-post__info"><tr><td><h2>Время</h2>:</td><td>50 мин.</td></tr></table><div class="b-post__description_text">Океан &amp; тайны.</div><ul id="translators-list"><li class="b-translator__item" data-translator_id="56" data-director="1">Дубляж</li></ul>${episode(1, 1)}<script>sof.tv.initCDNSeriesEvents(92793,56,1,1,false,'rezka.fi',true,false,{"streams":"[720p]https://cdn.test/a.m3u8"});</script>`;
  const result = parseDetail(html, "/series/drama/92793-glubina-2026.html");
  assert.equal(result.id, "92793");
  assert.equal(result.title, "Глубина");
  assert.equal(result.description, "Океан & тайны.");
  assert.equal(result.translators[0].director, 1);
  assert.equal(result.player.streams[0].quality, "720p");
  assert.equal(result.metadata[0].value, "50 мин.");
});
