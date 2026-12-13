import React, { useState, useEffect, useRef, useLayoutEffect } from "react";
import { createRoot } from "react-dom/client";
import {
  Home,
  Search,
  Bookmark,
  Clock3,
  UserRound,
  Sun,
  Moon,
  Play,
  X,
  ChevronLeft,
  SlidersHorizontal,
  Download,
  LogOut,
  Check,
  Film,
  WifiOff,
  RotateCcw,
  ExternalLink,
  Plus,
  Compass,
  Maximize,
  SkipBack,
  SkipForward,
} from "lucide-react";
import { snapshot, below } from "./snapshot";
import { read, write, compact, historyKey } from "./storage";
import {
  selectStream,
  selectTranslator,
  enterVideoFullscreen,
  playbackSpeeds,
  playbackSpeed,
  episodeNeighbors,
  isWatchedEpisode,
} from "./playback";
import { libraryKey, readLibrary, mergeHistory } from "./library";
import { catalogPath, emptyFilters } from "./catalog";
import { FeaturedSlider, CatalogFilters } from "./Discovery";
import "./style.css";

const kinds = [
  ["", "Всё"],
  ["films", "Фильмы"],
  ["series", "Сериалы"],
  ["cartoons", "Мультфильмы"],
  ["animation", "Аниме"],
];
const sorts = [
  ["last", "Недавно добавили"],
  ["popular", "Популярное"],
  ["watching", "Сейчас смотрят"],
  ["soon", "Скоро"],
];
async function api(url, body, signal) {
  const r = await fetch("/api/" + url, {
    method: body ? "POST" : "GET",
    headers: body ? { "Content-Type": "application/json" } : undefined,
    body: body ? JSON.stringify(body) : undefined,
    signal,
  });
  const data = await r.json();
  if (!r.ok)
    throw Object.assign(new Error(data.error || "Не удалось загрузить"), {
      status: r.status,
    });
  return data;
}
function Pocket() {
  const [session, setSession] = useState(null);
  function changeSession(value) {
    write("lastAccount", value.authenticated ? value.accountId : null);
    setSession(value);
  }
  useEffect(() => {
    api("session")
      .then(changeSession)
      .catch(() =>
        setSession({
          authenticated: false,
          accountId: !navigator.onLine ? read("lastAccount", null) : null,
        }),
      );
  }, []);
  return (
    <App
      key={session?.accountId || "anonymous"}
      session={session}
      setSession={changeSession}
    />
  );
}

function App({ session, setSession }) {
  const scope = session?.accountId || "preview";
  const [theme, setTheme] = useState(() => {
    const saved = read("theme", "dark");
    return saved === "light" ? "light" : "dark";
  });
  const navRef = useRef(null);
  const searchModesRef = useRef(null);
  const [navIndicator, setNavIndicator] = useState({ x: 0, width: 0 });
  const [searchModeIndicator, setSearchModeIndicator] = useState({ x: 0, width: 0 });
  const [preview, setPreview] = useState(false),
    [tab, setTab] = useState("home"),
    [kind, setKind] = useState(""),
    [sort, setSort] = useState("last"),
    [query, setQuery] = useState(""),
    [search, setSearch] = useState(""),
    [collection, setCollection] = useState(null),
    [section, setSection] = useState(""),
    [filters, setFilters] = useState(emptyFilters),
    [filtersOpen, setFiltersOpen] = useState(false),
    [searchMode, setSearchMode] = useState("name"),
    [discovery, setDiscovery] = useState(() =>
      read(libraryKey(scope, "discovery"), null),
    ),
    [data, setData] = useState(null),
    [loading, setLoading] = useState(false),
    [error, setError] = useState(""),
    [detail, setDetail] = useState(null),
    [detailBusy, setDetailBusy] = useState(false),
    [favorites, setFavorites] = useState(() => readLibrary(scope).favorites),
    [history, setHistory] = useState(() => readLibrary(scope).history),
    [importing, setImporting] = useState(false),
    [legacyAvailable, setLegacyAvailable] = useState(
      () =>
        !!session?.accountId &&
        !read("legacyAssignedTo", null) &&
        (read("history", []).length > 0 || read("favorites", []).length > 0),
    ),
    [toast, setToast] = useState(""),
    [online, setOnline] = useState(navigator.onLine),
    [install, setInstall] = useState(null),
    [retry, setRetry] = useState(0);
  const active = session?.authenticated || preview || !online;
  useEffect(() => {
    // Safari's visual viewport changes as its browser bars expand and collapse.
    const updateViewport = () => {
      const height = window.visualViewport?.height || window.innerHeight;
      document.documentElement.style.setProperty("--visual-viewport-height", `${height}px`);
    };
    updateViewport();
    window.addEventListener("resize", updateViewport);
    window.visualViewport?.addEventListener("resize", updateViewport);
    window.visualViewport?.addEventListener("scroll", updateViewport);
    return () => {
      window.removeEventListener("resize", updateViewport);
      window.visualViewport?.removeEventListener("resize", updateViewport);
      window.visualViewport?.removeEventListener("scroll", updateViewport);
    };
  }, []);
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    write("theme", theme);
  }, [theme]);
  const detailRequest = useRef(0),
    lastFocus = useRef(null),
    importRequest = useRef(null);
  useLayoutEffect(() => {
    const nav = navRef.current;
    if (!nav) return;
    const measure = () => {
      const selected = nav.querySelector('[aria-current="page"]');
      if (selected)
        setNavIndicator({ x: selected.offsetLeft, width: selected.offsetWidth });
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(nav);
    return () => observer.disconnect();
  }, [tab, active]);
  useLayoutEffect(() => {
    const group = searchModesRef.current;
    if (!group || tab !== "search") return;
    const measure = () => {
      const selected = group.querySelector('button[aria-pressed="true"]');
      if (!selected) return;
      const groupRect = group.getBoundingClientRect();
      const selectedRect = selected.getBoundingClientRect();
      setSearchModeIndicator({
        x: selectedRect.left - groupRect.left,
        width: selectedRect.width,
      });
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(group);
    return () => observer.disconnect();
  }, [searchMode, tab]);
  useEffect(() => {
    const on = () => setOnline(navigator.onLine),
      prompt = (e) => {
        e.preventDefault();
        setInstall(e);
      };
    addEventListener("online", on);
    addEventListener("offline", on);
    addEventListener("beforeinstallprompt", prompt);
    return () => {
      removeEventListener("online", on);
      removeEventListener("offline", on);
      removeEventListener("beforeinstallprompt", prompt);
    };
  }, []);
  useEffect(() => {
    function searchShortcut(event) {
      const target = event.target;
      if (
        event.key !== "/" ||
        event.altKey ||
        event.ctrlKey ||
        event.metaKey ||
        detail ||
        !active ||
        (target instanceof HTMLElement &&
          target.closest("input, textarea, select, [contenteditable='true']"))
      ) {
        return;
      }
      event.preventDefault();
      setSearchMode("name");
      navigate("search");
    }
    document.addEventListener("keydown", searchShortcut);
    return () => document.removeEventListener("keydown", searchShortcut);
  }, [active, detail]);
  async function importHistory() {
    if (!session?.authenticated || !session.accountId || importRequest.current)
      return;
    const controller = new AbortController();
    importRequest.current = controller;
    setImporting(true);
    try {
      const result = await api("history", null, controller.signal);
      if (controller.signal.aborted) return;
      setHistory((current) => {
        const next = mergeHistory(current, result.items);
        if (write(libraryKey(scope, "history"), next)) {
          write(libraryKey(scope, "historyImported"), true);
          setToast(
            `История Rezka загружена: ${result.items.length} сохранений`,
          );
        } else setToast("Не хватает места для сохранения истории");
        return next;
      });
    } catch (e) {
      if (e.name !== "AbortError") setToast(e.message);
    } finally {
      if (importRequest.current === controller) {
        setImporting(false);
        importRequest.current = null;
      }
    }
  }
  useEffect(() => {
    if (
      session?.authenticated &&
      online &&
      !history.length &&
      !read(libraryKey(scope, "historyImported"), false)
    )
      importHistory();
    return () => {
      importRequest.current?.abort();
      importRequest.current = null;
      setImporting(false);
    };
  }, [scope, session?.authenticated, online]);
  function claimLegacy() {
    const nextHistory = mergeHistory(history, read("history", []));
    const nextFavorites = [
      ...new Map(
        [...favorites, ...read("favorites", [])].map((item) => [item.id, item]),
      ).values(),
    ];
    if (
      !write(libraryKey(scope, "history"), nextHistory) ||
      !write(libraryKey(scope, "favorites"), nextFavorites)
    ) {
      setToast("Не удалось сохранить библиотеку");
      return;
    }
    write("legacyAssignedTo", scope);
    setHistory(nextHistory);
    setFavorites(nextFavorites);
    setLegacyAvailable(false);
    setToast("Прежняя библиотека перенесена в этот аккаунт");
  }
  useEffect(() => {
    const t = setTimeout(() => setSearch(query.trim()), 350);
    return () => clearTimeout(t);
  }, [query]);
  useEffect(() => {
    if (toast) {
      const t = setTimeout(() => setToast(""), 3500);
      return () => clearTimeout(t);
    }
  }, [toast]);
  useEffect(() => {
    if (preview) {
      setDiscovery({ featured: snapshot, navigation: [] });
      return;
    }
    if (!session?.authenticated) return;
    const controller = new AbortController();
    api("discover", null, controller.signal)
      .then((d) => {
        setDiscovery(d);
        write(libraryKey(scope, "discovery"), d);
      })
      .catch((e) => {
        if (e.name !== "AbortError")
          setToast(
            "Не удалось загрузить витрину и фильтры. Обнови страницу, чтобы повторить.",
          );
      });
    return () => controller.abort();
  }, [session?.authenticated, preview]);
  useEffect(() => {
    if (!session?.authenticated && !preview) return;
    if (["saved", "history", "profile"].includes(tab)) return;
    const controller = new AbortController();
    setLoading(true);
    setError("");
    if (preview) {
      const list = snapshot.filter(
        (c) =>
          (!kind || c.kind === kind) &&
          (tab !== "search" ||
            !search ||
            c.title.toLowerCase().includes(search.toLowerCase())),
      );
      setData({
        items: list,
        featured: snapshot,
        collections: [],
        updates: [],
        next: null,
      });
      setLoading(false);
      return;
    }
    const path = catalogPath({
      tab,
      search,
      mode: searchMode,
      kind,
      sort,
      section,
      filters,
      collection,
    });
    api("catalog?path=" + encodeURIComponent(path), null, controller.signal)
      .then((d) => {
        setData(d);
        write(libraryKey(scope, "catalog:" + path), d);
      })
      .catch((e) => {
        if (e.name === "AbortError") return;
        const cached = read(libraryKey(scope, "catalog:" + path), null);
        if (cached) setData(cached);
        setError(e.message);
        if (e.status === 401) setSession({ authenticated: false });
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [
    session?.authenticated,
    preview,
    tab,
    kind,
    sort,
    search,
    collection,
    filters,
    section,
    searchMode,
    retry,
  ]);
  useEffect(() => {
    function pop() {
      const path = new URL(location.href).searchParams.get("title");
      if (path && session?.authenticated && !preview) restoreDetail(path);
      else {
        detailRequest.current++;
        setDetail(null);
        setDetailBusy(false);
      }
    }
    addEventListener("popstate", pop);
    return () => removeEventListener("popstate", pop);
  }, [session?.authenticated, preview, scope]);
  useEffect(() => {
    const path = new URL(location.href).searchParams.get("title");
    if (path && session?.authenticated && !preview && !detail && !detailBusy)
      restoreDetail(path);
  }, [session?.authenticated, preview]);
  useEffect(() => {
    document.body.style.overflow = detail || detailBusy ? "hidden" : "";
    return () => {
      document.body.style.overflow = "";
    };
  }, [detail, detailBusy]);
  async function open(item) {
    lastFocus.current = document.activeElement;
    const request = ++detailRequest.current;
    setDetailBusy(true);
    setError("");
    const url = new URL(location.href);
    url.searchParams.set("title", item.path);
    const alreadyOpen =
      !!detail ||
      detailBusy ||
      !!window.history.state?.detail ||
      new URL(location.href).searchParams.has("title");
    const state = {
      detail: true,
      modalEntry: window.history.state?.modalEntry || !alreadyOpen,
      path: item.path,
    };
    if (alreadyOpen)
      window.history.replaceState(
        state,
        "",
        url.pathname + url.search + url.hash,
      );
    else
      window.history.pushState(
        state,
        "",
        url.pathname + url.search + url.hash,
      );
    try {
      const d = preview
        ? item.id === below.id
          ? below
          : {
              ...item,
              original: "",
              description:
                "Карточка из снимка каталога Rezka. Войди в аккаунт, чтобы загрузить описание, доступные озвучки и видео.",
              metadata: [],
              translators: [],
              episodes: [],
              related: snapshot.filter((c) => c.id !== item.id),
              player: null,
              comments: [],
            }
        : await api("detail?path=" + encodeURIComponent(item.path));
      if (request !== detailRequest.current) return;
      setDetail(d);
      write(libraryKey(scope, "detail:" + item.id), d);
    } catch (e) {
      if (request !== detailRequest.current) return;
      const cached = read(libraryKey(scope, "detail:" + item.id), null);
      if (cached && !online) setDetail(cached);
      else {
        setToast(e.message);
        window.history.back();
      }
    } finally {
      if (request === detailRequest.current) setDetailBusy(false);
    }
  }
  async function restoreDetail(path) {
    const request = ++detailRequest.current;
    setDetailBusy(true);
    setDetail(null);
    try {
      const d = await api("detail?path=" + encodeURIComponent(path));
      if (request !== detailRequest.current) return;
      setDetail(d);
      write(libraryKey(scope, "detail:" + d.id), d);
    } catch (e) {
      if (request !== detailRequest.current) return;
      if (e.status === 401) setSession({ authenticated: false });
      else {
        setToast(e.message);
        const url = new URL(location.href);
        url.searchParams.delete("title");
        window.history.replaceState(
          {},
          "",
          url.pathname + url.search + url.hash,
        );
      }
    } finally {
      if (request === detailRequest.current) setDetailBusy(false);
    }
  }
  function close() {
    if (window.history.state?.modalEntry) window.history.back();
    else {
      const url = new URL(location.href);
      url.searchParams.delete("title");
      window.history.replaceState({}, "", url.pathname + url.search + url.hash);
      setDetail(null);
      setDetailBusy(false);
    }
    navigate("home");
    setTimeout(() => lastFocus.current?.focus(), 0);
  }
  function favorite(item) {
    const exists = favorites.some((c) => c.id === item.id);
    const next = exists
      ? favorites.filter((c) => c.id !== item.id)
      : [compact(item), ...favorites];
    if (!write(libraryKey(scope, "favorites"), next))
      setToast("Не хватает места для сохранения");
    setFavorites(next);
    setToast(exists ? "Убрано из закладок" : "Добавлено в закладки");
  }
  function progress(item, state) {
    setHistory((prev) => {
      const next = [
        { ...compact(item), ...state, updated: Date.now() },
        ...prev.filter((c) => c.id !== item.id),
      ];
      write(libraryKey(scope, "history"), next);
      return next;
    });
  }
  function navigate(t) {
    setTab(t);
    setCollection(null);
    if (t === "home" || t === "search") {
      setSection("");
      setFilters(emptyFilters);
    }
    setError("");
    window.scrollTo({ top: 0, behavior: "instant" });
  }
  async function more() {
    if (!data?.next || loading) return;
    setLoading(true);
    try {
      const d = await api("catalog?path=" + encodeURIComponent(data.next));
      setData((prev) => ({
        ...d,
        featured: prev.featured,
        collections: [
          ...(prev.collections || []),
          ...(d.collections || []).filter(
            (c) => !prev.collections?.some((p) => p.path === c.path),
          ),
        ],
        items: [
          ...prev.items,
          ...d.items.filter((x) => !prev.items.some((y) => y.id === x.id)),
        ],
      }));
    } catch (e) {
      setToast(e.message);
    } finally {
      setLoading(false);
    }
  }
  return (
    <>
      <header className="topbar">
        <button
          className="brand"
          onClick={() => navigate("home")}
          aria-label="На главную"
        >
          <span className="brand-icon">
            <Play size={17} fill="currentColor" />
          </span>
          rezka<span className="brand-pocket">pocket</span>
        </button>
        {active && (
          <nav
            ref={navRef}
            className="bottom-nav"
            aria-label="Основная навигация"
            style={{
              "--nav-marker-x": `${navIndicator.x}px`,
              "--nav-marker-width": `${navIndicator.width}px`,
            }}
          >
            <span className="nav-indicator" aria-hidden="true" />
            {[
              ["home", "Главная", Home],
              ["search", "Поиск", Search],
              ["saved", "Закладки", Bookmark],
              ["history", "История", Clock3],
            ].map(([v, t, Icon]) => (
              <button
                key={v}
                className={tab === v ? "selected" : ""}
                onClick={() => navigate(v)}
                aria-current={tab === v ? "page" : undefined}
              >
                <Icon size={20} />
                <span>{t}</span>
              </button>
            ))}
          </nav>
        )}
        <div className="top-actions">
          {preview && <span className="preview-tag">ПРЕВЬЮ</span>}
          <button
            className="icon-button theme-toggle"
            aria-label={theme === "dark" ? "Включить светлую тему" : "Включить тёмную тему"}
            title={theme === "dark" ? "Светлая тема" : "Тёмная тема"}
            aria-pressed={theme === "light"}
            onClick={() => setTheme((current) => current === "dark" ? "light" : "dark")}
          >
            {theme === "dark" ? <Sun size={20} /> : <Moon size={20} />}
          </button>
          <button
            className="icon-button"
            aria-label="Профиль"
            onClick={() => navigate("profile")}
          >
            <UserRound size={21} />
          </button>
        </div>
      </header>
      {!online && (
        <div className="offline">
          <WifiOff size={16} /> Нет сети. Закладки и история доступны.
        </div>
      )}
      {session === null ? (
        <main>
          <Skeleton />
        </main>
      ) : !active ? (
        <Login
          onLogin={(s) => {
            setSession(s);
            setPreview(false);
          }}
          onPreview={() => {
            setPreview(true);
            window.scrollTo(0, 0);
          }}
        />
      ) : (
        <main key={tab} className="app-view">
          {preview && (
            <div className="preview-notice">
              Снимок каталога · 27 ноября 2026{" "}
              <button
                onClick={() => {
                  setPreview(false);
                  setSession({ authenticated: false });
                }}
              >
                Войти в Rezka
              </button>
            </div>
          )}
          {tab === "profile" ? (
            <section className="profile">
              <p className="eyebrow">ТВОЁ ПРОСТРАНСТВО</p>
              <h1>Приятного просмотра.</h1>
              <p className="muted">
                Личный кинотеатр, который всегда под рукой.
              </p>
              <div className="settings-card">
                <UserRound />
                <div>
                  <strong>
                    {preview
                      ? "Знакомство с приложением"
                      : "Аккаунт Rezka подключён"}
                  </strong>
                  <p>
                    Твоя сессия хранится на сервере приложения отдельно от
                    других. Пароль не сохраняется.
                  </p>
                </div>
              </div>
              <div className="settings-card">
                <Bookmark />
                <div>
                  <strong>Твоя библиотека</strong>
                  <p>
                    {favorites.length} в закладках · {history.length} в истории.
                    Сохраняются на этом устройстве.
                  </p>
                </div>
              </div>
              <div className="settings-card">
                <Download />
                <div>
                  <strong>Установить приложение</strong>
                  <p>
                    {install
                      ? "Добавь Pocket на главный экран."
                      : "Android: меню браузера → «Установить приложение». iPhone: Safari → «Поделиться» → «На экран Домой». Нужен HTTPS."}
                  </p>
                  {install && (
                    <button
                      className="primary small"
                      onClick={async () => {
                        await install.prompt();
                        setInstall(null);
                      }}
                    >
                      Установить
                    </button>
                  )}
                </div>
              </div>
              <button
                className="secondary"
                onClick={() => {
                  const blob = new Blob(
                    [JSON.stringify({ favorites, history }, null, 2)],
                    { type: "application/json" },
                  );
                  const a = document.createElement("a");
                  a.href = URL.createObjectURL(blob);
                  a.download = "rezka-pocket-library.json";
                  a.click();
                  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
                }}
              >
                Скачать библиотеку
              </button>
              <button
                className="secondary"
                onClick={async () => {
                  try {
                    await api("logout", {});
                    setPreview(false);
                    setSession({ authenticated: false });
                    setTab("home");
                  } catch (e) {
                    setToast(e.message);
                  }
                }}
              >
                <LogOut size={18} /> Выйти
              </button>
              <p className="footnote">Личный неофициальный клиент rezka.fi</p>
            </section>
          ) : tab === "saved" || tab === "history" ? (
            <section>
              <p className="eyebrow">ТВОЯ БИБЛИОТЕКА</p>
              <h1>{tab === "saved" ? "На потом." : "Продолжим?"}</h1>
              <p className="muted">
                {tab === "saved"
                  ? "Всё, что хочется посмотреть."
                  : "Возвращайся к тому самому моменту."}
              </p>
              {tab === "history" && session?.authenticated && (
                <div className="history-import">
                  <button
                    className="secondary"
                    disabled={importing || !online}
                    onClick={importHistory}
                  >
                    <Download size={17} />
                    {importing
                      ? "Импортируем историю…"
                      : "Импортировать из Rezka"}
                  </button>
                  <p className="muted">
                    Из раздела «Досмотреть». Просмотры в Pocket сохраняются.
                  </p>
                </div>
              )}
              {legacyAvailable && (
                <div className="legacy-library">
                  <p>
                    В этом браузере есть библиотека прежней версии. Перенеси её,
                    если это твои просмотры и закладки.
                  </p>
                  <button className="text-button" onClick={claimLegacy}>
                    Перенести в этот аккаунт
                  </button>
                </div>
              )}
              {(tab === "saved" ? favorites : history).length ? (
                <div className="grid">
                  {(tab === "saved" ? favorites : history).map((c) => (
                    <Card
                      key={c.id}
                      item={c}
                      open={open}
                      favorite={favorite}
                      saved={favorites.some((f) => f.id === c.id)}
                      progress={tab === "history" ? c : null}
                    />
                  ))}
                </div>
              ) : (
                <Empty
                  icon={tab === "saved" ? Bookmark : Clock3}
                  title={
                    tab === "saved"
                      ? "Здесь будут твои находки"
                      : "История начинается с первого кадра"
                  }
                  text={
                    tab === "saved"
                      ? "Нажми на закладку у фильма или сериала."
                      : "Начни смотреть — мы запомним, где ты остановился."
                  }
                />
              )}
            </section>
          ) : (
            <>
              {tab === "search" ? (
                <section className="search-section">
                  <p className="eyebrow">НАЙДИ СВОЮ ИСТОРИЮ</p>
                  <h1>Что посмотрим?</h1>
                  <div
                    ref={searchModesRef}
                    className="segmented search-modes"
                    role="group"
                    aria-label="Способ поиска"
                    style={{
                      "--mode-marker-x": `${searchModeIndicator.x}px`,
                      "--mode-marker-width": `${searchModeIndicator.width}px`,
                    }}
                  >
                    <span
                      className="search-mode-indicator"
                      aria-hidden="true"
                    />
                    <button
                      aria-pressed={searchMode === "name"}
                      onClick={() => {
                        setSearchMode("name");
                        setCollection(null);
                        setSection("");
                      }}
                    >
                      По названию
                    </button>
                    <button
                      aria-pressed={searchMode === "browse"}
                      onClick={() => {
                        setSearchMode("browse");
                        setFiltersOpen(true);
                        setCollection(null);
                      }}
                    >
                      Подбор по параметрам
                    </button>
                  </div>
                  {searchMode === "name" && (
                    <div className="search-input">
                      <Search size={21} />
                      <input
                        aria-label="Поиск фильмов и сериалов"
                        placeholder="Название фильма или сериала"
                        value={query}
                        onChange={(e) => setQuery(e.target.value)}
                      />
                      {query && (
                        <button
                          className="icon-button"
                          onClick={() => setQuery("")}
                          aria-label="Очистить поиск"
                        >
                          <X size={18} />
                        </button>
                      )}
                    </div>
                  )}
                </section>
              ) : null}
              {tab === "home" && !collection && (
                <>
                  <div className="greeting">
                    <span className="eyebrow">КИНО ДЛЯ ТВОЕГО ВЕЧЕРА</span>
                    <span className="quiet-label">Твой личный кинотеатр</span>
                  </div>
                  <button
                    className="home-search"
                    onClick={() => navigate("search")}
                  >
                    <Search size={19} />
                    <span>Найти фильм или сериал</span>
                    <kbd>/</kbd>
                  </button>
                  {!discovery && loading ? (
                    <Skeleton />
                  ) : (
                    <FeaturedSlider
                      paused={!!detail || detailBusy}
                      discovery={discovery}
                      renderItem={(item) => (
                        <Card
                          inlineKind
                          item={item}
                          open={open}
                          saved={favorites.some((c) => c.id === item.id)}
                          favorite={favorite}
                        />
                      )}
                    />
                  )}
                  {history.length > 0 && (
                    <section className="section">
                      <div className="section-title">
                        <h2>Продолжить просмотр</h2>
                        <button
                          className="text-button"
                          onClick={() => navigate("history")}
                        >
                          Вся история
                        </button>
                      </div>
                      <div className="continue-row">
                        {history.slice(0, 6).map((c) => (
                          <button
                            key={c.id}
                            className="continue-card"
                            onClick={() => open(c)}
                          >
                            <img src={c.poster} alt="" />
                            <span>
                              <strong>{c.title}</strong>
                              <small>
                                {c.season
                                  ? `${c.season} сезон · ${c.episode} серия`
                                  : "Фильм"}{" "}
                                {Number.isFinite(c.time)
                                  ? `· ${Math.floor(c.time / 60)} мин.`
                                  : c.source === "rezka"
                                    ? "· Из Rezka"
                                    : ""}
                              </small>
                              <i
                                style={{
                                  "--progress": `${Math.min(100, (c.time / c.duration) * 100 || 0)}%`,
                                }}
                              />
                            </span>
                            <Play size={19} />
                          </button>
                        ))}
                      </div>
                    </section>
                  )}
                </>
              )}
              {collection && (
                <button
                  className="text-button back-collection"
                  onClick={() => setCollection(null)}
                >
                  <ChevronLeft size={18} />{" "}
                  {section === "collections"
                    ? "Все подборки"
                    : "Все фильмы и сериалы"}
                </button>
              )}
              <section
                className={"section catalog" + (loading ? " is-loading" : "")}
              >
                <div className="section-title">
                  <div>
                    <p className="eyebrow">ВЫБИРАЙ ПОД НАСТРОЕНИЕ</p>
                    <h2>
                      {collection?.title ||
                        {
                          new: "Новинки",
                          announce: "Скоро на экранах",
                          collections: "Подборки",
                        }[section] ||
                        (tab === "search" && searchMode === "name" && search
                          ? `Результаты поиска`
                          : "Что посмотреть")}
                    </h2>
                  </div>
                  {!(section === "collections" && !collection) && (
                    <label className="sort">
                      <SlidersHorizontal size={16} />
                      <select aria-label="Сортировка" value={sort} disabled={preview || !!filters.rating || !!filters.year || (tab === "search" && searchMode === "name" && !!search)} onChange={(e) => setSort(e.target.value)}>
                        {(filters.rating || filters.year ? [[sort, "По рейтингу Rezka"]] : sorts).map(([value, title]) => (
                          <option key={value} value={value}>{title}</option>
                        ))}
                      </select>
                    </label>
                  )}
                </div>
                {(tab !== "search" || searchMode === "browse") && (
                  <>
                    <div
                      className="chips catalog-sections"
                      role="group"
                      aria-label="Раздел каталога"
                    >
                      {[
                        ["", "Каталог"],
                        ["new", "Новинки"],
                        ["announce", "Анонсы"],
                        ["collections", "Подборки"],
                      ].map(([value, title]) => (
                        <button
                          key={value}
                          className={
                            section === value && !collection
                              ? "chip active"
                              : "chip"
                          }
                          onClick={() => {
                            setSection(value);
                            setCollection(null);
                            setFilters(emptyFilters);
                            setKind("");
                          }}
                        >
                          {title}
                        </button>
                      ))}
                    </div>
                  </>
                )}
                {section !== "collections" && (
                  <div className="chips" role="group" aria-label="Тип контента">
                    {kinds.map(([v, t]) => (
                      <button
                        key={v}
                        className={kind === v ? "chip active" : "chip"}
                        onClick={() => {
                          setKind(v);
                          setCollection(null);
                          setFilters(emptyFilters);
                        }}
                      >
                        {t}
                      </button>
                    ))}
                  </div>
                )}
                {!section &&
                  !collection &&
                  (tab !== "search" || searchMode === "browse") && (
                    <CatalogFilters
                      navigation={discovery?.navigation}
                      kind={kind}
                      filters={filters}
                      onChange={(next) => {
                        if (!kind && Object.values(next).some(Boolean))
                          setKind("films");
                        setFilters(next);
                      }}
                      expanded={filtersOpen}
                      onToggle={() => setFiltersOpen((x) => !x)}
                      disabled={preview || !discovery?.navigation?.length}
                    />
                  )}
                {error && (
                  <div className="error-box" role="alert">
                    {error}
                    <button onClick={() => setRetry((x) => x + 1)}>
                      <RotateCcw size={16} /> Повторить
                    </button>
                  </div>
                )}
                <div className="catalog-results" aria-busy={loading}>
                {loading && !data ? (
                  <Skeleton />
                ) : section === "collections" && !collection ? (
                  <div className="collection-grid">
                    {data?.collections?.map((c) => (
                      <button
                        key={c.path}
                        className="collection-tile"
                        onClick={() => {
                          setCollection(c);
                          window.scrollTo({ top: 0, behavior: "smooth" });
                        }}
                      >
                        {c.poster && (
                          <img src={c.poster} alt="" loading="lazy" />
                        )}
                        <strong>{c.title}</strong>
                      </button>
                    ))}
                  </div>
                ) : data?.items?.length ? (
                  <div className="grid">
                    {data.items
                      .filter((c) => !kind || c.kind === kind)
                      .map((c) => (
                        <Card
                          key={c.id}
                          item={c}
                          open={open}
                          favorite={favorite}
                          saved={favorites.some((f) => f.id === c.id)}
                        />
                      ))}
                  </div>
                ) : (
                  !loading && (
                    <Empty
                      icon={Search}
                      title="Ничего не нашлось"
                      text={
                        preview
                          ? "В превью доступен небольшой снимок каталога. Войди для полного поиска."
                          : "Попробуй другое название или категорию."
                      }
                    />
                  )
                )}
                </div>
                {data?.next && (
                  <button
                    className="secondary load-more"
                    onClick={more}
                    disabled={loading}
                  >
                    {loading ? "Загружаем…" : "Показать ещё"}
                  </button>
                )}
              </section>
              {!!data?.updates?.length && (
                <section className="section">
                  <h2>Свежие серии</h2>
                  <div className="updates">
                    {data.updates.slice(0, 15).map((u, i) => (
                      <button key={u.path + i} onClick={() => open(u)}>
                        <span>
                          <strong>{u.title}</strong>
                          <small>{u.meta}</small>
                        </span>
                        <Play size={17} />
                      </button>
                    ))}
                  </div>
                </section>
              )}
            </>
          )}
          <footer>
            <span className="footer-mark">rezka pocket</span>
            <span>
              Для больших историй.
              <br />
              На маленьком экране.
            </span>
          </footer>
        </main>
      )}
      {(detail || detailBusy) && (
        <Detail
          key={detail?.id || "loading"}
          item={detail}
          close={close}
          saved={favorites.some((c) => c.id === detail?.id)}
          favorite={favorite}
          preview={preview}
          progress={progress}
          history={history}
          open={open}
          notify={setToast}
        />
      )}
      {toast && (
        <div className="toast" role="status">
          {toast}
        </div>
      )}
    </>
  );
}
function Login({ onLogin, onPreview }) {
  const [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  return (
    <main className="login">
      <div className="login-art">
        <span>
          <Play size={42} fill="currentColor" />
        </span>
        <p>
          Только ты
          <br />и хорошее кино.
        </p>
      </div>
      <section>
        <p className="eyebrow">ДОБРО ПОЖАЛОВАТЬ В POCKET</p>
        <h1>Кино ближе.</h1>
        <p className="muted">
          Войди в свой аккаунт Rezka.
          <br />
          Любимые истории — в новом формате.
        </p>
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            setBusy(true);
            setError("");
            const f = new FormData(e.currentTarget);
            try {
              onLogin(
                await api("login", {
                  email: f.get("email"),
                  password: f.get("password"),
                }),
              );
            } catch (err) {
              setError(err.message);
            } finally {
              setBusy(false);
            }
          }}
        >
          <label>
            Email
            <input
              name="email"
              type="email"
              autoComplete="username"
              required
              placeholder="you@example.com"
            />
          </label>
          <label>
            Пароль
            <input
              name="password"
              type="password"
              autoComplete="current-password"
              required
              placeholder="Пароль от Rezka"
            />
          </label>
          {error && (
            <p role="alert" className="form-error">
              {error}
            </p>
          )}
          <button className="primary" disabled={busy}>
            {busy ? "Подключаемся…" : "Войти и смотреть"}
            <Play size={17} fill="currentColor" />
          </button>
        </form>
        <button className="text-button preview-button" onClick={onPreview}>
          Сначала посмотреть интерфейс
        </button>
        <p className="footnote">
          Вход выполняется на rezka.fi через сервер приложения.
          <br />
          Приложение не сохраняет пароль.
        </p>
      </section>
    </main>
  );
}
function Card({ item, open, favorite, saved, progress, inlineKind = false }) {
  const kindLabel =
    {
      series: "Сериал",
      animation: "Аниме",
      cartoons: "Мультфильм",
      films: "Фильм",
    }[item.kind] || "Фильм";
  return (
    <article className="card">
      <div className="poster">
        <button
          className="poster-open"
          onClick={() => open(item)}
          aria-label={"Открыть " + item.title}
        >
          <img
            src={item.poster}
            loading="lazy"
            alt=""
            onError={(e) => {
              e.currentTarget.style.opacity = ".15";
            }}
          />
          <span className="poster-play">
            <Play size={24} fill="currentColor" />
          </span>
        </button>
        {!inlineKind && (
          <span className="kind-label">{kindLabel.toUpperCase()}</span>
        )}
        {item.rating && (
          <span className="card-rating" title="Рейтинг Rezka">
            ★ {item.rating}
          </span>
        )}
        <button
          className={"save-button " + (saved ? "saved" : "")}
          onClick={() => favorite(item)}
          aria-label={
            (saved ? "Убрать из закладок: " : "В закладки: ") + item.title
          }
        >
          {saved ? (
            <Bookmark size={17} fill="currentColor" />
          ) : (
            <Plus size={18} />
          )}
        </button>
        {progress && (
          <div
            className="poster-progress"
            style={{
              width: `${Math.min(100, (progress.time / progress.duration) * 100 || 0)}%`,
            }}
          />
        )}
      </div>
      {inlineKind && <span className="card-kind">{kindLabel}</span>}
      <button className="card-title" onClick={() => open(item)}>
        {item.title}
      </button>
      <p>{item.meta || item.badge || "Сохранено в библиотеку"}</p>
    </article>
  );
}
function Empty({ icon: Icon, title, text }) {
  return (
    <div className="empty">
      <span>
        <Icon size={28} />
      </span>
      <h3>{title}</h3>
      <p>{text}</p>
    </div>
  );
}
function Skeleton() {
  return (
    <div className="grid skeleton" aria-label="Загрузка" aria-busy="true">
      {[1, 2, 3, 4, 5, 6].map((n) => (
        <div key={n}>
          <div />
          <span />
        </div>
      ))}
    </div>
  );
}

function Detail({
  item,
  close,
  saved,
  favorite,
  preview,
  progress,
  history,
  open,
  notify,
}) {
  const savedProgress = history.find((c) => c.id === item?.id),
    [translator, setTranslator] = useState(
      selectTranslator(
        item?.translators || [],
        savedProgress,
        item?.player?.translator,
      ),
    ),
    [season, setSeason] = useState(
      savedProgress?.season ||
        item?.player?.season ||
        item?.episodes?.[0]?.season ||
        1,
    ),
    [episode, setEpisode] = useState(
      savedProgress?.episode || item?.player?.episode || 1,
    ),
    [episodes, setEpisodes] = useState(item?.episodes || []),
    [stream, setStream] = useState(null),
    [preferredQuality, setPreferredQuality] = useState(() =>
      read("quality", "720p"),
    ),
    [playing, setPlaying] = useState(false),
    [speed, setSpeed] = useState(() => playbackSpeed(read("speed", 1))),
    [fullscreenError, setFullscreenError] = useState(""),
    [loading, setLoading] = useState(false),
    [error, setError] = useState("");
  const dialog = useRef(null),
    video = useRef(null),
    request = useRef(0),
    usedInitial = useRef(false);
  const availableStreams = stream?.streams || item?.player?.streams || [];
  const selectedStream = selectStream(availableStreams, preferredQuality);
  const neighbors = episodeNeighbors(episodes, season, episode);
  function jumpTo(id) {
    dialog.current
      ?.querySelector(`#${id}`)
      ?.scrollIntoView({
        behavior: matchMedia("(prefers-reduced-motion: reduce)").matches
          ? "instant"
          : "smooth",
        block: "start",
      });
  }
  function changeSpeed(value) {
    const next = playbackSpeed(value);
    setSpeed(next);
    write("speed", next);
  }
  useEffect(() => {
    dialog.current?.focus();
    const key = (e) => {
      if (e.key === "Escape") {
        e.preventDefault();
        close();
      }
      if (e.key === "Tab") {
        const nodes = [
          ...dialog.current.querySelectorAll("button,a,input,select,video"),
        ].filter((e) => !e.disabled && e.offsetParent !== null);
        if (
          e.shiftKey &&
          (document.activeElement === nodes[0] ||
            document.activeElement === dialog.current)
        ) {
          e.preventDefault();
          nodes.at(-1)?.focus();
        } else if (!e.shiftKey && document.activeElement === nodes.at(-1)) {
          e.preventDefault();
          nodes[0]?.focus();
        }
      }
    };
    document.addEventListener("keydown", key);
    return () => {
      document.removeEventListener("keydown", key);
      request.current++;
    };
  }, []);
  async function start(
    t = translator,
    s = season,
    e = episode,
    changeTranslator = false,
    play = true,
  ) {
    if (preview) {
      setError(
        "Для просмотра войди в свой аккаунт Rezka. Превью показывает интерфейс и снимок каталога.",
      );
      return;
    }
    const seq = ++request.current;
    setLoading(true);
    setPlaying(play);
    setError("");
    setFullscreenError("");
    setStream(null);
    try {
      const tr = item.translators.find((x) => x.id === Number(t)) || {};
      const initial =
        !usedInitial.current &&
        !changeTranslator &&
        item.player?.streams?.length &&
        Number(t) === item.player.translator &&
        (!item.episodes.length ||
          (s === item.player.season && e === item.player.episode));
      usedInitial.current = true;
      const prepared =
        !changeTranslator &&
        stream?.translator === Number(t) &&
        stream?.season === s &&
        stream?.episode === e;
      const result = prepared
        ? stream
        : initial
          ? {
              streams: item.player.streams,
              subtitle: item.player.subtitle,
              episodes: item.episodes,
            }
          : await api("stream", {
              id: item.id,
              translator: Number(t),
              season: s,
              episode: e,
              action: item.episodes.length
                ? changeTranslator
                  ? "get_episodes"
                  : "get_stream"
                : "get_movie",
              favs: item.favs,
              camrip: tr.camrip,
              ads: tr.ads,
              director: tr.director,
            });
      if (seq !== request.current) return;
      let selectedE = e,
        selectedS = s;
      if (result.episodes?.length) {
        setEpisodes(result.episodes);
        if (!result.episodes.some((x) => x.season === s && x.episode === e)) {
          selectedS = result.episodes[0].season;
          selectedE = result.episodes[0].episode;
          setSeason(selectedS);
          setEpisode(selectedE);
        }
      }
      setStream({
        ...result,
        translator: Number(t),
        season: selectedS,
        episode: selectedE,
      });
    } catch (err) {
      if (seq === request.current) setError(err.message);
    } finally {
      if (seq === request.current) setLoading(false);
    }
  }
  function goEpisode(ep) {
    if (ep) {
      setSeason(ep.season);
      setEpisode(ep.episode);
      start(translator, ep.season, ep.episode);
    }
  }
  return (
    <div className="modal-backdrop">
      <section
        className="detail"
        role="dialog"
        aria-modal="true"
        aria-label={item?.title || "Загрузка карточки"}
        tabIndex={-1}
        ref={dialog}
      >
        <header className="detail-top">
          <div className="detail-brand">
            <button
              className="icon-button"
              onClick={close}
              aria-label="Закрыть карточку"
            >
              <ChevronLeft />
            </button>
            <span>REZKA POCKET</span>
          </div>
          {item && (
            <nav className="detail-jumps" aria-label="Разделы карточки">
              <button onClick={() => jumpTo("watch")}>Плеер</button>
              {!!episodes.length && (
                <button onClick={() => jumpTo("episodes")}>Серии</button>
              )}
              {!!item.parts?.length && (
                <button onClick={() => jumpTo("parts")}>Все части</button>
              )}
              <button onClick={() => jumpTo("about")}>О картине</button>
              {!!item.related?.length && (
                <button onClick={() => jumpTo("related")}>Похожие</button>
              )}
            </nav>
          )}
          {item && (
            <button
              className={"icon-button detail-bookmark " + (saved ? "mint" : "")}
              onClick={() => favorite(item)}
              aria-label={saved ? "Убрать из закладок" : "Добавить в закладки"}
            >
              <Bookmark size={21} fill={saved ? "currentColor" : "none"} />
            </button>
          )}
        </header>
        {!item ? (
          <Skeleton />
        ) : (
          <>
            <div className="detail-heading">
              <img src={item.poster} alt="" />
              <div>
                <span className="eyebrow">
                  {{
                    films: "Фильм",
                    series: "Сериал",
                    cartoons: "Мультфильм",
                    animation: "Аниме",
                  }[item.kind]?.toUpperCase() || "КИНО"}
                </span>
                <h1>{item.title}</h1>
                <p className="muted">{item.original}</p>
                <span className="detail-meta">{item.meta}</span>
                {!!item.ratings?.length && (
                  <div className="detail-ratings" aria-label="Рейтинги">
                    {item.ratings.map((r) => (
                      <div
                        className="rating-pill"
                        key={r.label}
                        title={r.votes ? `${r.votes} голосов` : undefined}
                      >
                        <strong>{r.value}</strong>
                        <span>{r.label}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
            <div className="player-settings" aria-label="Настройки просмотра">
              {!!item.translators.length && (
                <label>
                  Озвучка
                  <select
                    aria-label="Озвучка"
                    disabled={loading}
                    value={translator}
                    onChange={(e) => {
                      const t = Number(e.target.value);
                      setTranslator(t);
                      if (!preview) start(t, season, episode, true, playing);
                    }}
                  >{item.translators.map((t) => <option key={t.id} value={t.id}>{t.title}</option>)}</select>
                </label>
              )}
              {!!episodes.length && (
                <label>
                  Сезон
                  <select
                    aria-label="Сезон"
                    disabled={loading}
                    value={season}
                    onChange={(e) => {
                      const s = Number(e.target.value),
                        ep = episodes.find((x) => x.season === s);
                      if (!ep) return;
                      setSeason(s);
                      setEpisode(ep.episode);
                      if (!preview)
                        start(translator, s, ep.episode, false, playing);
                    }}
                  >{[...new Set(episodes.map((e) => e.season))].sort((a, b) => a - b).map((s) => <option key={s} value={s}>Сезон {s}</option>)}</select>
                </label>
              )}
              <label>
                Качество
                <select
                  aria-label="Качество видео"
                  disabled={loading || !availableStreams.length}
                  value={selectedStream?.quality || ""}
                  onChange={(e) => {
                    setPreferredQuality(e.target.value);
                    write("quality", e.target.value);
                  }}
                >{!availableStreams.length && <option value="">После загрузки</option>}{availableStreams.map((s) => <option key={s.quality} value={s.quality}>{s.quality.replace(/<[^>]*>/g, "").trim()}</option>)}</select>
              </label>
            </div>
            <div className="player" id="watch">
              {stream && playing ? (
                <Video
                  videoRef={video}
                  speed={speed}
                  onSpeedChange={changeSpeed}
                  key={historyKey(
                    item.id,
                    stream.translator,
                    stream.season,
                    stream.episode,
                  )}
                  streams={stream.streams}
                  quality={selectedStream?.quality}
                  subtitle={stream.subtitle}
                  resume={
                    savedProgress?.translator === stream.translator &&
                    savedProgress?.season === stream.season &&
                    savedProgress?.episode === stream.episode
                      ? savedProgress
                      : undefined
                  }
                  poster={item.poster}
                  onProgress={(state) =>
                    progress(item, {
                      ...state,
                      translator: stream.translator,
                      season: stream.season,
                      episode: stream.episode,
                    })
                  }
                  onEnded={() => goEpisode(neighbors.next)}
                  onError={setError}
                />
              ) : (
                <div className="player-placeholder">
                  <img src={item.poster} alt="" />
                  {loading ? (
                    <span className="spinner" />
                  ) : (
                    <button
                      aria-label="Начать просмотр"
                      onClick={() => start()}
                    >
                      <Play size={28} fill="currentColor" />
                    </button>
                  )}
                  <span>
                    {loading
                      ? "Загружаем видео…"
                      : preview
                        ? "Превью · видео после входа"
                        : "Твоя история начинается здесь"}
                  </span>
                </div>
              )}
              <div className="video-controls">
                <label>
                  Скорость
                  <select
                    aria-label="Скорость"
                    value={speed}
                    onChange={(e) => changeSpeed(e.target.value)}
                  >{playbackSpeeds.map((s) => <option key={s} value={s}>{s}×</option>)}</select>
                </label>
                {!!episodes.length && (
                  <div
                    className="episode-navigation"
                    role="group"
                    aria-label="Переход между сериями"
                  >
                    <button
                      aria-label="Предыдущая серия"
                      title={
                        neighbors.previous
                          ? `Сезон ${neighbors.previous.season}, серия ${neighbors.previous.episode}`
                          : "Это первая серия"
                      }
                      disabled={loading || !neighbors.previous}
                      onClick={() => goEpisode(neighbors.previous)}
                    >
                      <SkipBack size={19} />
                      <span>Назад</span>
                    </button>
                    <button
                      aria-label="Следующая серия"
                      title={
                        neighbors.next
                          ? `Сезон ${neighbors.next.season}, серия ${neighbors.next.episode}`
                          : "Это последняя серия"
                      }
                      disabled={loading || !neighbors.next}
                      onClick={() => goEpisode(neighbors.next)}
                    >
                      <SkipForward size={19} />
                      <span>Далее</span>
                    </button>
                  </div>
                )}
                <button
                  className="fullscreen-button"
                  disabled={!stream || !playing || loading}
                  aria-label="На весь экран"
                  title="На весь экран"
                  onClick={async () => {
                    setFullscreenError("");
                    try {
                      await enterVideoFullscreen(video.current);
                    } catch {
                      setFullscreenError(
                        "Не удалось открыть полный экран. Дождись начала видео и попробуй ещё раз.",
                      );
                    }
                  }}
                >
                  <Maximize size={20} />
                  <span>На весь экран</span>
                </button>
              </div>
              {fullscreenError && (
                <p className="fullscreen-error" role="status">
                  {fullscreenError}
                </p>
              )}
            </div>
            {error && (
              <div className="error-box" role="alert">
                {error}
                {!preview && (
                  <button onClick={() => start()}>
                    <RotateCcw size={16} /> Повторить
                  </button>
                )}
              </div>
            )}
            {!!episodes.length && (
              <section className="episodes" id="episodes">
                <div className="section-title">
                  <h2>Серии</h2>
                  <span className="quiet-label">
                    {episodes.filter((e) => e.season === season).length} в
                    сезоне
                  </span>
                </div>
                <div className="episode-grid">
                  {episodes
                    .filter((e) => e.season === season)
                    .map((e) => (
                      <button
                        key={e.episode}
                        className={[
                          episode === e.episode ? "active" : "",
                          isWatchedEpisode(e, savedProgress) ? "watched" : "",
                        ]
                          .filter(Boolean)
                          .join(" ")}
                        aria-pressed={episode === e.episode}
                        aria-label={`Серия ${e.episode}${isWatchedEpisode(e, savedProgress) ? ", просмотрено" : ""}`}
                        onClick={() => {
                          setEpisode(e.episode);
                          start(translator, season, e.episode);
                        }}
                      >
                        {isWatchedEpisode(e, savedProgress) ? (
                          <Check size={14} />
                        ) : (
                          <Play
                            size={12}
                            fill={
                              episode === e.episode ? "currentColor" : "none"
                            }
                          />
                        )}
                        {e.episode}
                      </button>
                    ))}
                </div>
              </section>
            )}
            {!!item.parts?.length && (
              <section
                className="franchise section"
                id="parts"
                aria-label="Связанные произведения"
              >
                <div className="section-title">
                  <h2>{item.partsTitle || "Все части"}</h2>
                  <span className="quiet-label">{item.parts.length}</span>
                </div>
                <div className="franchise-list">
                  {item.parts.map((part) => (
                    <button
                      key={part.id}
                      className={
                        part.current
                          ? "franchise-part current"
                          : "franchise-part"
                      }
                      aria-current={part.current ? "true" : undefined}
                      disabled={part.current}
                      onClick={() => open(part)}
                    >
                      <span className="part-title">
                        {part.title}
                        {part.current && <small>Сейчас открыто</small>}
                      </span>
                      <span className="part-year">{part.year}</span>
                      {part.rating && (
                        <strong className="part-rating">{part.rating}</strong>
                      )}
                    </button>
                  ))}
                </div>
              </section>
            )}
            <section className="about" id="about">
              <h2>Об истории</h2>
              <p>{item.description || "Описание пока недоступно."}</p>
              <dl>
                {item.metadata
                  .filter((m) => m.label !== "Рейтинги")
                  .map((m) => (
                    <div key={m.label}>
                      <dt>{m.label}</dt>
                      <dd>{m.value}</dd>
                    </div>
                  ))}
              </dl>
              <a
                className="source-link"
                href={"https://rezka.fi" + item.path}
                target="_blank"
                rel="noreferrer"
              >
                <ExternalLink size={16} /> Открыть на Rezka
              </a>
            </section>
            {!!item.comments?.length && (
              <section className="comments">
                <h2>Отзывы</h2>
                {item.comments.map((c, i) => (
                  <article key={i}>
                    <strong>{c.author || "Зритель"}</strong>
                    <p>{c.text}</p>
                  </article>
                ))}
              </section>
            )}
            {!!item.related?.length && (
              <section className="section related" id="related">
                <h2>Ещё одна история?</h2>
                <div className="rail">
                  {item.related.map((c) => (
                    <Card
                      key={c.id}
                      item={c}
                      open={open}
                      favorite={favorite}
                      saved={false}
                    />
                  ))}
                </div>
              </section>
            )}
          </>
        )}
      </section>
    </div>
  );
}

function Video({
  videoRef: video,
  speed,
  onSpeedChange,
  streams,
  quality,
  subtitle,
  resume,
  poster,
  onProgress,
  onEnded,
  onError,
}) {
  const rate = useRef(speed),
    [fallback, setFallback] = useState({ quality, index: 0 }),
    position = useRef(resume?.time || 0),
    lastSave = useRef(0),
    hls = useRef(null),
    shouldPlay = useRef(true),
    callbacks = useRef({ onProgress, onEnded, onError });
  callbacks.current = { onProgress, onEnded, onError };
  rate.current = speed;
  useEffect(() => {
    if (video.current) {
      video.current.defaultPlaybackRate = speed;
      video.current.playbackRate = speed;
    }
  }, [speed]);
  useEffect(() => {
    const v = video.current;
    if (!v) return;
    function onFullscreenKey(event) {
      // The detail view owns this video, so don't depend on the browser's
      // focus landing on the <video> element after a fullscreen transition.
      const active =
        v.readyState > 0 ||
        document.fullscreenElement === v ||
        v.webkitDisplayingFullscreen;
      const target = event.target;
      if (
        !active ||
        event.defaultPrevented ||
        event.altKey ||
        event.ctrlKey ||
        event.metaKey ||
        target instanceof HTMLElement &&
          target.closest(
            "button, a, input, textarea, select, [contenteditable='true']",
          )
      )
        return;
      const key = event.key.toLowerCase();
      if (key === " " || key === "k") {
        event.preventDefault();
        if (v.paused) v.play().catch(() => {});
        else v.pause();
      } else if (
        key === "arrowleft" ||
        key === "arrowright" ||
        key === "j" ||
        key === "l"
      ) {
        event.preventDefault();
        const offset =
          key === "arrowleft"
            ? -5
            : key === "arrowright"
              ? 5
              : key === "j"
                ? -10
                : 10;
        v.currentTime = Math.max(
          0,
          Math.min(v.duration || Infinity, v.currentTime + offset),
        );
      } else if (key === "m") {
        event.preventDefault();
        v.muted = !v.muted;
      }
    }
    document.addEventListener("keydown", onFullscreenKey, true);
    return () => document.removeEventListener("keydown", onFullscreenKey, true);
  }, []);
  const selected = selectStream(streams, quality),
    backup = fallback.quality === quality ? fallback.index : 0,
    url = selected?.urls[backup] || selected?.urls[0];
  useEffect(() => {
    let cancelled = false;
    const v = video.current;
    if (!url) return;
    function save() {
      if (v.currentTime > 0 && Number.isFinite(v.duration))
        callbacks.current.onProgress({
          time: v.currentTime,
          duration: v.duration,
        });
    }
    function ready() {
      v.playbackRate = rate.current;
      if (position.current > 0 && position.current < v.duration - 5)
        v.currentTime = position.current;
      if (shouldPlay.current) v.play().catch(() => {});
    }
    function time() {
      position.current = v.currentTime;
      if (Date.now() - lastSave.current > 5000) {
        save();
        lastSave.current = Date.now();
      }
    }
    function failure() {
      if (selected.urls.length > backup + 1) {
        setFallback({ quality, index: backup + 1 });
      } else
        callbacks.current.onError(
          "Не удалось воспроизвести поток. Попробуй другую озвучку или качество.",
        );
    }
    v.addEventListener("loadedmetadata", ready);
    v.addEventListener("timeupdate", time);
    v.addEventListener("pause", save);
    v.addEventListener("error", failure);
    function ended() {
      callbacks.current.onEnded();
    }
    v.addEventListener("ended", ended);
    window.addEventListener("pagehide", save);
    if (
      v.canPlayType("application/vnd.apple.mpegurl") ||
      !url.includes(".m3u8")
    )
      v.src = url;
    else
      import("hls.js")
        .then(({ default: Hls }) => {
          if (cancelled) return;
          if (!Hls.isSupported()) {
            failure();
            return;
          }
          const player = new Hls();
          hls.current = player;
          player.loadSource(url);
          player.attachMedia(v);
          player.on(Hls.Events.ERROR, (_, d) => {
            if (d.fatal) failure();
          });
        })
        .catch(() => {
          if (!cancelled) failure();
        });
    return () => {
      cancelled = true;
      shouldPlay.current = !v.paused;
      save();
      window.removeEventListener("pagehide", save);
      v.removeEventListener("loadedmetadata", ready);
      v.removeEventListener("timeupdate", time);
      v.removeEventListener("pause", save);
      v.removeEventListener("error", failure);
      v.removeEventListener("ended", ended);
      hls.current?.destroy();
      hls.current = null;
      v.removeAttribute("src");
      v.load();
    };
  }, [url]);
  const subtitles =
    typeof subtitle === "string"
      ? [...subtitle.matchAll(/\[([^\]]+)\](https:\/\/[^,]+)(?:,|$)/g)].filter(
          (m) => /\.vtt(?:\?|$)/.test(m[2]),
        )
      : [];
  return (
    <>
      <video
        ref={video}
        onRateChange={(e) => {
          const value = playbackSpeed(e.currentTarget.playbackRate);
          if (e.currentTarget.readyState > 0 && value !== speed)
            onSpeedChange(value);
        }}
        controls
        playsInline
        poster={poster}
        crossOrigin="anonymous"
        aria-label="Видеоплеер"
      >
        {subtitles.map((m, i) => (
          <track
            key={m[2]}
            kind="subtitles"
            src={m[2]}
            label={m[1]}
            srcLang={/^рус/i.test(m[1]) ? "ru" : `und`}
          />
        ))}
      </video>
    </>
  );
}

createRoot(document.getElementById("root")).render(<Pocket />);
if ("serviceWorker" in navigator && import.meta.env.PROD)
  window.addEventListener("load", () =>
    navigator.serviceWorker.register("/sw.js").catch(() => {}),
  );
