import { test } from "node:test";
import assert from "node:assert/strict";
import { parsePage, parseDetail } from "../server/parse.mjs";
import { catalogPath, emptyFilters } from "../src/catalog.js";

test("reads source navigation, year options and studio links without accepting external destinations", () => {
  const page = parsePage(
    `<ul id="topnav-menu"><li><a href="/animation/">Аниме</a><ul class="left"><li><a href="/animation/adventures/">Приключения</a></li><li><a href="https://evil.test/films/">Внешний</a></li></ul><ul class="right"><li><a href="/collections/1242-anime-netflix/" title="Аниме Netflix"></a></li></ul><select class="select-year"><option value="0">Все</option><option value="2026">2026</option></select></li></ul>`,
  );
  assert.deepEqual(page.navigation, [
    {
      kind: "animation",
      genres: [{ title: "Приключения", path: "/animation/adventures/" }],
      studios: [
        { title: "Аниме Netflix", path: "/collections/1242-anime-netflix/" },
      ],
      years: [2026],
    },
  ]);
});

test("collection directory reads tile covers and pagination, excluding hidden studio navigation", () => {
  const page = parsePage(
    `<nav><a href="/collections/640-serialy-netflix/">Netflix</a></nav><div class="b-content__collections_item"><img src="https://static.hdrezka.ac/cover.jpg"><div class="title-layer"><a href="/collections/4768-filmy-xyz-films/">Фильмы XYZ Films</a></div></div><div class="b-navigation"><a href="/collections/page/2/">2</a></div>`,
    "/collections/?filter=last",
  );
  assert.deepEqual(page.collections, [
    {
      title: "Фильмы XYZ Films",
      path: "/collections/4768-filmy-xyz-films/",
      poster: "https://static.hdrezka.ac/cover.jpg",
    },
  ]);
  assert.equal(page.next, "/collections/page/2/");
});

test("ratings catalog reads actual score and metadata even without misc class", () => {
  const page = parsePage(
    `<div class="b-content__inline_item" data-id="1" data-url="/films/drama/1-example.html"><img src="https://static.hdrezka.ac/x.jpg"><i class="b-category-bestrating">(8.75)</i><div class="b-content__inline_item-link"><a href="/films/drama/1-example.html">Пример</a><div>2026, США, Драмы</div></div></div>`,
  );
  assert.equal(page.items[0].rating, 8.75);
  assert.equal(page.items[0].meta, "2026, США, Драмы");
});

test("detail separates ratings and all franchise parts, retaining current part without a link", () => {
  const path = "/animation/adventures/50075-doktor-stoun-ryusuy-2022.html";
  const page = parseDetail(
    `<div class="b-post__info_rates imdb"><a>IMDb</a>: <span class="bold">8.5</span><i>(852)</i></div><div class="b-post__info_rates kp"><a>Кинопоиск</a>: <span class="bold">7.83</span></div><div class="b-post__rating"><span itemprop="average">8.93</span><span itemprop="votes">831</span></div><a class="b-post__franchise_link_title">Все части Доктор Стоун</a><div class="b-post__partcontent_item" data-url="/animation/adventures/36430-doktor-stoun-tv-2-2021.html"><div class="td title"><a>Доктор Стоун [ТВ-2]</a></div><div class="td year">2021 год</div><div class="td rating">8.17</div></div><div class="b-post__partcontent_item current"><div class="td title">Доктор Стоун: Рюсуй</div><div class="td year">2022 год</div><div class="td rating">7.82</div></div><div class="b-post__partcontent_item" data-url="https://evil.test/films/1-bad.html"><div class="td title">Bad</div></div>`,
    path,
  );
  assert.deepEqual(
    page.ratings.map((r) => [r.label, r.value]),
    [
      ["IMDb", 8.5],
      ["Кинопоиск", 7.83],
      ["Rezka", 8.93],
    ],
  );
  assert.equal(page.parts.length, 2);
  assert.equal(page.parts[1].path, path);
  assert.equal(page.parts[1].current, true);
  assert.equal(page.parts[0].rating, 8.17);
});

test("catalog parameters use original source routes across name search, genres, years, best lists and studios", () => {
  const options = {
    tab: "search",
    mode: "browse",
    kind: "animation",
    sort: "last",
    section: "",
    filters: emptyFilters,
  };
  assert.equal(
    catalogPath({
      ...options,
      filters: {
        ...emptyFilters,
        genre: "adventures",
        year: "2022",
        rating: "best",
      },
    }),
    "/animation/best/adventures/2022/",
  );
  assert.equal(
    catalogPath({
      ...options,
      filters: { ...emptyFilters, genre: "adventures" },
    }),
    "/animation/adventures/?filter=last",
  );
  assert.equal(
    catalogPath({
      ...options,
      filters: { ...emptyFilters, studio: "/collections/1242-anime-netflix/" },
    }),
    "/collections/1242-anime-netflix/?filter=last",
  );
  assert.equal(
    catalogPath({ ...options, mode: "name", search: "Доктор Стоун" }),
    "/search/?do=search&subaction=search&q=" +
      encodeURIComponent("Доктор Стоун"),
  );
  assert.equal(
    catalogPath({ ...options, section: "announce" }),
    "/announce/?filter=last",
  );
  assert.equal(
    catalogPath({
      ...options,
      collection: { path: "/collections/4768-filmy-xyz-films/" },
    }),
    "/collections/4768-filmy-xyz-films/?filter=last",
  );
});
