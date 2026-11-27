import { load } from "cheerio";

const clean = (s) => (s || "").replace(/\s+/g, " ").trim();
export function sourceMessage(value, fallback = "Не удалось выполнить запрос") {
  const parts =
    typeof value === "string"
      ? [value]
      : value && typeof value === "object"
        ? Object.values(value).filter((v) => typeof v === "string")
        : [];
  return clean(parts.join(" ").replace(/<[^>]*>/g, "")) || fallback;
}
export function sourcePath(value) {
  const u = new URL(value, "https://rezka.fi");
  if (u.origin !== "https://rezka.fi" || u.username || u.password)
    throw Object.assign(new Error("Недопустимый адрес Rezka"), { status: 400 });
  if (
    !/^\/(?:$|(?:films|series|cartoons|animation|new|announce|collections|page|search|continue|favorites|year|country|person)(?:\/|$))/.test(
      u.pathname,
    )
  )
    throw Object.assign(new Error("Недопустимый раздел"), { status: 400 });
  return u.pathname + u.search;
}
export function imageUrl(value) {
  try {
    const u = new URL(value, "https://rezka.fi");
    return u.protocol === "https:" ? u.href : "";
  } catch {
    return "";
  }
}
export function cardsFrom($, selector = ".b-content__inline_item") {
  const seen = new Set();
  return $(selector)
    .toArray()
    .flatMap((el) => {
      const e = $(el),
        a = e.find(".b-content__inline_item-link a").first();
      let path;
      try {
        path = sourcePath(e.attr("data-url") || a.attr("href"));
      } catch {
        return [];
      }
      const id = e.attr("data-id") || path.match(/\/(\d+)-/)?.[1];
      if (!id || seen.has(id) || !a.text().trim()) return [];
      seen.add(id);
      return [
        {
          id,
          path,
          title: clean(a.text()),
          poster: imageUrl(e.find("img").first().attr("src")),
          meta: clean(
            e.find(".misc").first().text() ||
              e.find(".b-content__inline_item-link > div").first().text(),
          ),
          rating: score(e.find(".b-category-bestrating").first().text()),
          badge: clean(e.find(".info").text()),
          kind: path.split("/")[1],
        },
      ];
    });
}
export function episodesFrom(html) {
  const $ = load(html || "");
  return $(".b-simple_episode__item")
    .toArray()
    .map((el) => ({
      season: Number($(el).attr("data-season_id")),
      episode: Number($(el).attr("data-episode_id")),
      title: clean($(el).text()),
    }))
    .filter((e) => e.season > 0 && e.episode > 0);
}
export function parsePage(html, path = "/") {
  const $ = load(html);
  if ($("#loginForm").length || /Вход на HDrezka/.test($("title").text()))
    return { loginRequired: true };
  const items = cardsFrom($);
  let next = null;
  const page = Number(path.match(/\/page\/(\d+)/)?.[1] || 1);
  $(".b-navigation a").each((_, e) => {
    try {
      const p = sourcePath($(e).attr("href"));
      if (Number(p.match(/\/page\/(\d+)/)?.[1]) === page + 1) next = p;
    } catch {
      /* Ignore external navigation. */
    }
  });
  const collections = [];
  const collectionSelector = /^\/collections\/(?:page\/\d+\/)?(?:\?|$)/.test(
    path,
  )
    ? '.b-content__collections_item a[href*="/collections/"]'
    : 'a[href*="/collections/"]';
  $(collectionSelector).each((_, e) => {
    const a = $(e),
      title = clean(a.text());
    let p;
    try {
      p = sourcePath(a.attr("href"));
    } catch {
      return;
    }
    if (
      title &&
      /\/collections\/\d+/.test(p) &&
      !collections.some((c) => c.path === p)
    )
      collections.push({
        title,
        path: p,
        poster: imageUrl(
          a.find("img").attr("src") ||
            a.closest(".b-content__collections_item").find("img").attr("src"),
        ),
      });
  });
  const updates = [];
  $(".b-seriesupdate__block_list li").each((_, e) => {
    const a = $(e).find("a").first();
    try {
      if (a.text().trim())
        updates.push({
          title: clean(a.text()),
          path: sourcePath(a.attr("href")),
          meta: clean($(e).text()).replace(clean(a.text()), "").trim(),
        });
    } catch {
      /* Ignore malformed links. */
    }
  });
  return {
    title: clean($("h1").first().text()),
    items,
    featured: cardsFrom($, "#newest-slider-content .b-content__inline_item"),
    next,
    collections,
    updates,
    navigation: navigationFrom($),
  };
}
function score(value) {
  const number = Number(
    String(value || "")
      .replace(/[^\d.,]/g, "")
      .replace(",", "."),
  );
  return number > 0 && number <= 10 ? number : null;
}

function navigationFrom($) {
  const navigation = [];
  $("#topnav-menu > li").each((_, el) => {
    const item = $(el),
      kind = item.children("a").first().attr("href")?.split("/")[1];
    if (!["films", "series", "cartoons", "animation"].includes(kind)) return;
    const links = (selector) => {
      const entries = new Map();
      item.find(selector).each((_, e) => {
        const a = $(e);
        try {
          const path = sourcePath(a.attr("href")),
            title = clean(a.text() || a.attr("title"));
          if (title) entries.set(path, { path, title });
        } catch {
          /* Skip external menu links. */
        }
      });
      return [...entries.values()];
    };
    navigation.push({
      kind,
      genres: links(".left a"),
      studios: links('.right a[href*="/collections/"]'),
      years: item
        .find(".select-year option")
        .toArray()
        .map((e) => Number($(e).attr("value")))
        .filter((y) => y >= 1890 && y <= 2100),
    });
  });
  return navigation;
}

function partsFrom($, currentPath) {
  return $(".b-post__partcontent_item")
    .toArray()
    .flatMap((el) => {
      const row = $(el),
        current = row.hasClass("current");
      try {
        const path = sourcePath(
          current
            ? currentPath
            : row.attr("data-url") || row.find("a").attr("href"),
        );
        const id = path.match(/\/(\d+)-/)?.[1],
          title = clean(row.find(".td.title").text());
        return id && title
          ? [
              {
                id,
                path,
                title,
                current,
                year: clean(row.find(".td.year").text()),
                rating: score(row.find(".td.rating").text()),
                kind: path.split("/")[1],
              },
            ]
          : [];
      } catch {
        return [];
      }
    });
}
// Parse only JSON literals from the player initializer; never execute upstream JavaScript.
export function playerInfo(html) {
  const marker = /sof\.tv\.initCDN(Movies|Series)Events\s*\(/g;
  const m = marker.exec(html);
  if (!m) return null;
  const rest = html.slice(marker.lastIndex),
    brace = rest.indexOf("{");
  if (brace < 0) return null;
  let depth = 0,
    quoted = false,
    escape = false;
  for (let i = brace; i < rest.length; i++) {
    const c = rest[i];
    if (quoted) {
      if (escape) escape = false;
      else if (c === "\\") escape = true;
      else if (c === '"') quoted = false;
    } else if (c === '"') quoted = true;
    else if (c === "{") depth++;
    else if (c === "}" && --depth === 0) {
      try {
        const data = JSON.parse(rest.slice(brace, i + 1));
        const args = rest
          .slice(0, brace)
          .split(",")
          .map((s) => s.trim());
        return {
          ...data,
          type: m[1],
          translator: Number(args[1]),
          season: m[1] === "Series" ? Number(args[2]) : 0,
          episode: m[1] === "Series" ? Number(args[3]) : 0,
        };
      } catch {
        return null;
      }
    }
  }
  return null;
}
export function streamsFrom(value) {
  if (typeof value !== "string") return [];
  const out = [];
  for (const m of value.matchAll(/\[([^\]]+)\]([^\[]+)/g)) {
    const urls = m[2]
      .split(/\s+or\s+/)
      .map((s) => s.trim().replace(/,+$/, ""))
      .filter((s) => /^https:\/\//.test(s));
    let label = m[1];
    // AJAX responses may escape the premium markup more than once.
    for (let pass = 0; pass < 4; pass++) {
      const text = load(label, null, false).text();
      if (text === label) break;
      label = text;
    }
    const quality = clean(label);
    if (urls.length && quality) out.push({ quality, urls });
  }
  return out;
}
export function parseHistory(html, now = new Date()) {
  const $ = load(html);
  const recognized =
    $("#videosaves-list").length > 0 ||
    /Продолжить просмотр/.test($("h1").text());
  const seen = new Set();
  const today = Date.UTC(
    now.getUTCFullYear(),
    now.getUTCMonth(),
    now.getUTCDate(),
  );
  const items = $(".b-videosaves__list_item[id]")
    .toArray()
    .flatMap((el) => {
      const row = $(el),
        link = row.find(".td.title a").first();
      let path;
      try {
        path = sourcePath(link.attr("href"));
      } catch {
        return [];
      }
      const id = path.match(/\/(\d+)-/)?.[1],
        title = clean(link.text());
      if (!id || !title || seen.has(id)) return [];
      seen.add(id);
      const info = row.find(".td.info").clone();
      info.find(".info-holder").remove();
      const text = clean(info.text()),
        episode = text.match(
          /^(\d+)\s+сезон\s+(\d+)\s+серия\s*(?:\((.*?)\))?/i,
        );
      const date = clean(row.find(".td.date").text()),
        parts = date.match(/^(\d{2})-(\d{2})-(\d{4})$/);
      const updated = /^сегодня$/i.test(date)
        ? today
        : /^вчера$/i.test(date)
          ? today - 86400000
          : parts
            ? Date.UTC(+parts[3], +parts[2] - 1, +parts[1])
            : 0;
      return [
        {
          id,
          path,
          title,
          kind: path.split("/")[1],
          poster: imageUrl(link.attr("data-cover_url")),
          meta: [clean(row.find(".td.title small").text()), text]
            .filter(Boolean)
            .join(" · "),
          season: episode ? Number(episode[1]) : 0,
          episode: episode ? Number(episode[2]) : 0,
          translatorName: episode ? clean(episode[3]) : text,
          time: null,
          duration: null,
          updated,
          source: "rezka",
          sourceDate: date,
        },
      ];
    });
  return { recognized, items };
}

export function parseDetail(html, path) {
  const $ = load(html),
    info = playerInfo(html);
  const metadata = $(".b-post__info tr")
    .toArray()
    .flatMap((e) => {
      const cells = $(e).find("td");
      return cells.length === 2
        ? [
            {
              label: clean(cells.eq(0).text()).replace(/:$/, ""),
              value: clean(cells.eq(1).text()),
            },
          ]
        : [];
    });
  return {
    id: path.match(/\/(\d+)-/)?.[1],
    path,
    kind: path.split("/")[1],
    meta: metadata
      .filter((m) => ["Дата выхода", "Страна", "Жанр"].includes(m.label))
      .map((m) => m.value)
      .join(" · "),
    title: clean($(".b-post__title h1").text()),
    original: clean($(".b-post__origtitle").text()),
    poster: imageUrl($(".b-sidecover img").attr("src")),
    description: clean($(".b-post__description_text").text()),
    ratings: [
      ...$(".b-post__info_rates")
        .toArray()
        .map((el) => ({
          label: clean($(el).find("a").first().text()),
          value: score($(el).find(".bold").text()),
          votes: clean($(el).find("i").text()).replace(/[()]/g, ""),
        })),
      {
        label: "Rezka",
        value: score($('.b-post__rating [itemprop="average"]').first().text()),
        votes: clean($('.b-post__rating [itemprop="votes"]').first().text()),
      },
    ].filter((r) => r.label && r.value),
    partsTitle: clean($(".b-post__franchise_link_title").first().text()),
    parts: partsFrom($, path),
    metadata,
    translators: $(".b-translator__item[data-translator_id]")
      .toArray()
      .filter((e) => e.tagName !== "a")
      .map((e) => ({
        id: Number($(e).attr("data-translator_id")),
        title: clean($(e).text()),
        camrip: Number($(e).attr("data-camrip") || 0),
        ads: Number($(e).attr("data-ads") || 0),
        director: Number($(e).attr("data-director") || 0),
      })),
    episodes: episodesFrom(html),
    player: info ? { ...info, streams: streamsFrom(info.streams) } : null,
    related: cardsFrom($),
    comments: $(".b-comment")
      .toArray()
      .slice(0, 20)
      .map((e) => ({
        author: clean($(e).find(".b-comment__user").text()),
        text: clean($(e).find(".b-comment__text").text()),
      }))
      .filter((c) => c.text),
    favs: $("#ctrl_favs").attr("value") || "",
  };
}
