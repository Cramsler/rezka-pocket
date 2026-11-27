import express from "express";
import { CookieJar } from "tough-cookie";
import { randomBytes, createCipheriv, createDecipheriv } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import {
  parsePage,
  parseDetail,
  sourcePath,
  streamsFrom,
  episodesFrom,
  sourceMessage,
  parseHistory,
  cardsFrom,
} from "./parse.mjs";
import { load } from "cheerio";
import { accountIdentity } from "./account.mjs";

const app = express(),
  production = process.argv.includes("--production");
const port = Number(process.env.PORT || 5173),
  host = process.env.HOST || "127.0.0.1";
const dataDir = process.env.DATA_DIR || ".data";
await mkdir(dataDir, { recursive: true });
let key;
try {
  key = await readFile(path.join(dataDir, "session-key"));
} catch {
  key = randomBytes(32);
  await writeFile(path.join(dataDir, "session-key"), key, { mode: 0o600 });
}
const sessions = new Map();
try {
  for (const [id, s] of JSON.parse(
    await readFile(path.join(dataDir, "sessions"), "utf8"),
  ))
    if (s.expires > Date.now()) sessions.set(id, s);
} catch {
  /* First launch. */
}
const seal = (s) => {
  const iv = randomBytes(12),
    c = createCipheriv("aes-256-gcm", key, iv);
  return Buffer.concat([
    iv,
    c.update(s, "utf8"),
    c.final(),
    c.getAuthTag(),
  ]).toString("base64");
};
const unseal = (s) => {
  const b = Buffer.from(s, "base64"),
    d = createDecipheriv("aes-256-gcm", key, b.subarray(0, 12));
  d.setAuthTag(b.subarray(-16));
  return Buffer.concat([d.update(b.subarray(12, -16)), d.final()]).toString();
};
let saving = Promise.resolve();
function persist() {
  saving = saving
    .catch(() => {})
    .then(() =>
      writeFile(path.join(dataDir, "sessions"), JSON.stringify([...sessions]), {
        mode: 0o600,
      }),
    );
  return saving;
}
app.disable("x-powered-by");
app.set("trust proxy", production ? 1 : "loopback");
app.use(express.json({ limit: "20kb" }));
app.use("/api", (req, res, next) => {
  res.set("Cache-Control", "no-store");
  const origin = req.get("origin");
  if (origin && origin !== `${req.protocol}://${req.get("host")}`)
    return res.status(403).json({ error: "Запрос с другого сайта запрещён" });
  const sid = req.headers.cookie?.match(
    /(?:^|;\s*)pocket_session=([a-f0-9]{64})(?:;|$)/,
  )?.[1];
  req.sid = sid;
  req.session = sessions.get(sid);
  if (req.session?.expires < Date.now()) {
    sessions.delete(sid);
    req.session = null;
  }
  next();
});
const fail = (message, status = 502) =>
  Object.assign(new Error(message), { status });
async function upstream(route, jar, data) {
  const url = new URL(route, "https://rezka.fi");
  if (url.origin !== "https://rezka.fi") throw fail("Недопустимый адрес", 400);
  const r = await fetch(url, {
    method: data ? "POST" : "GET",
    headers: {
      "User-Agent": "Mozilla/5.0",
      Referer: "https://rezka.fi/",
      Cookie: await jar.getCookieString(url.href),
      ...(data
        ? {
            "Content-Type": "application/x-www-form-urlencoded; charset=UTF-8",
            Origin: "https://rezka.fi",
            "X-Requested-With": "XMLHttpRequest",
          }
        : {}),
    },
    body: data ? new URLSearchParams(data) : undefined,
    redirect: "manual",
    signal: AbortSignal.timeout(25000),
  });
  for (const cookie of r.headers.getSetCookie())
    await jar.setCookie(cookie, url.href);
  if (r.status >= 300 && r.status < 400) {
    const target = new URL(r.headers.get("location"), url);
    if (/login/.test(target.pathname)) throw fail("Войди в аккаунт Rezka", 401);
    throw fail(
      "Rezka перенаправляет запрос. Открой оригинальный сайт и проверь доступ.",
    );
  }
  if (!r.ok)
    throw fail(
      `Rezka отвечает ${r.status}. Попробуй позже.`,
      r.status === 403 ? 403 : 502,
    );
  return r.text();
}
async function authenticated(req) {
  if (!req.session) throw fail("Войди в свой аккаунт Rezka", 401);
  return CookieJar.deserializeSync(JSON.parse(unseal(req.session.jar)));
}
async function saveJar(req, jar) {
  req.session.jar = seal(JSON.stringify(jar.serializeSync()));
  await persist();
}
app.get("/api/session", async (req, res) => {
  if (!req.session) return res.json({ authenticated: false });
  if (!req.session.accountId) {
    const jar = await authenticated(req);
    req.session.accountId = accountIdentity(jar, key);
    if (!req.session.accountId) return res.json({ authenticated: false });
    await persist();
  }
  res.json({ authenticated: true, accountId: req.session.accountId });
});
const attempts = new Map();
app.post("/api/login", async (req, res) => {
  const ip = req.ip,
    now = Date.now(),
    recent = (attempts.get(ip) || []).filter((t) => t > now - 600000);
  if (recent.length >= 10)
    throw fail("Слишком много попыток. Подожди 10 минут.", 429);
  attempts.set(ip, [...recent, now]);
  const { email, password } = req.body;
  if (
    typeof email !== "string" ||
    typeof password !== "string" ||
    !email.trim() ||
    !password ||
    email.length > 254 ||
    password.length > 1024
  )
    throw fail("Укажи email и пароль", 400);
  const jar = new CookieJar();
  await upstream("/", jar);
  const raw = await upstream("/ajax/login/", jar, {
    login_name: email.trim(),
    login_password: password,
    login_not_save: "0",
  });
  let result;
  try {
    result = JSON.parse(raw);
  } catch {
    throw fail("Сайт не принял вход. Проверь доступ к rezka.fi.");
  }
  if (!result.success)
    throw fail(sourceMessage(result.message, "Не удалось войти"), 401);
  const check = parsePage(await upstream("/", jar));
  if (check.loginRequired)
    throw fail("Rezka не сохранила вход. Попробуй снова.", 401);
  if (req.sid) sessions.delete(req.sid);
  const sid = randomBytes(32).toString("hex");
  const accountId = accountIdentity(
    jar,
    key,
    `rezka-email:${email.trim().toLowerCase()}`,
  );
  sessions.set(sid, {
    accountId,
    expires: Date.now() + 30 * 86400000,
    jar: seal(JSON.stringify(jar.serializeSync())),
  });
  await persist();
  res
    .cookie("pocket_session", sid, {
      httpOnly: true,
      sameSite: "strict",
      secure: req.secure,
      maxAge: 30 * 86400000,
      path: "/",
    })
    .json({ authenticated: true, accountId });
});
app.post("/api/logout", async (req, res) => {
  sessions.delete(req.sid);
  await persist();
  res.clearCookie("pocket_session", { path: "/" }).json({ ok: true });
});
app.get("/api/history", async (req, res) => {
  const jar = await authenticated(req),
    html = await upstream("/continue/", jar);
  await saveJar(req, jar);
  if (parsePage(html).loginRequired)
    throw fail("Сессия Rezka истекла. Войди снова.", 401);
  const result = parseHistory(html);
  if (!result.recognized)
    throw fail(
      "Не удалось прочитать раздел «Досмотреть» на Rezka. Попробуй позже.",
    );
  res.json({ items: result.items });
});

app.get("/api/discover", async (req, res) => {
  const jar = await authenticated(req);
  const page = parsePage(await upstream("/", jar));
  if (page.loginRequired) throw fail("Сессия Rezka истекла. Войди снова.", 401);
  if (!page.featured.length) {
    try {
      page.featured = cardsFrom(
        load(
          await upstream("/engine/ajax/get_newest_slider_content.php", jar, {
            id: "0",
          }),
        ),
      );
    } catch {
      /* Navigation remains available if the source slider fails. */
    }
  }
  let popular = [];
  try {
    popular = parsePage(await upstream("/?filter=popular", jar)).items;
  } catch {
    /* Keep new releases available if the popular catalog fails. */
  }
  await saveJar(req, jar);
  res.json({ featured: page.featured, popular, navigation: page.navigation });
});

app.get("/api/catalog", async (req, res) => {
  const jar = await authenticated(req),
    route = sourcePath(String(req.query.path || "/"));
  const html = await upstream(route, jar);
  await saveJar(req, jar);
  const data = parsePage(html, route);
  if (data.loginRequired) throw fail("Сессия Rezka истекла. Войди снова.", 401);
  res.json(data);
});
app.get("/api/detail", async (req, res) => {
  const route = sourcePath(String(req.query.path || ""));
  if (
    !/^\/(films|series|cartoons|animation)\/[^/]+\/\d+-[^/]+\.html$/.test(route)
  )
    throw fail("Некорректная карточка", 400);
  const jar = await authenticated(req),
    html = await upstream(route, jar);
  await saveJar(req, jar);
  if (parsePage(html).loginRequired)
    throw fail("Сессия истекла. Войди снова.", 401);
  const data = parseDetail(html, route);
  if (!data.title) throw fail("Не удалось прочитать карточку на Rezka");
  res.json(data);
});
app.post("/api/stream", async (req, res) => {
  const jar = await authenticated(req),
    { id, translator, season, episode, action, favs, camrip, ads, director } =
      req.body;
  if (
    ![id, translator].every((n) => /^\d{1,10}$/.test(String(n))) ||
    !["get_stream", "get_movie", "get_episodes"].includes(action) ||
    ![season || 0, episode || 0].every((n) => /^\d{1,5}$/.test(String(n)))
  )
    throw fail("Некорректные параметры плеера", 400);
  const raw = await upstream(`/ajax/get_cdn_series/?t=${Date.now()}`, jar, {
    id,
    translator_id: translator,
    season: season || 0,
    episode: episode || 0,
    action,
    favs: typeof favs === "string" ? favs.slice(0, 2000) : "",
    is_camrip: camrip ? 1 : 0,
    is_ads: ads ? 1 : 0,
    is_director: director ? 1 : 0,
  });
  await saveJar(req, jar);
  let r;
  try {
    r = JSON.parse(raw);
  } catch {
    throw fail("Rezka вернула неожиданный ответ плеера");
  }
  if (!r.success) throw fail(sourceMessage(r.message, "Видео пока недоступно"));
  if (r.premium_content)
    throw fail("Эта озвучка требует Premium на Rezka", 403);
  const streams = streamsFrom(r.url);
  if (!streams.length)
    throw fail("Сайт не вернул прямой поток. Открой видео на Rezka.");
  res.json({
    streams,
    subtitle: r.subtitle || "",
    episodes: episodesFrom(r.episodes),
    quality: r.quality,
  });
});
app.use("/api", (err, req, res, next) => {
  res.status(err.status || 502).json({
    error: err.status
      ? err.message
      : "Не удалось связаться с Rezka. Проверь соединение и повтори.",
  });
});
if (production) {
  app.use(express.static("dist", { index: false }));
  app.get("/{*path}", (req, res) =>
    res.sendFile(path.resolve("dist/index.html")),
  );
} else {
  const { createServer } = await import("vite");
  const vite = await createServer({
    server: { middlewareMode: true },
    appType: "spa",
  });
  app.use(vite.middlewares);
}
const server = app.listen(port, host, () =>
  console.log(`Rezka Pocket: http://${host}:${server.address().port}`),
);
