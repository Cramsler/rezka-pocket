import React, { useEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import { X, RotateCcw, Play, WifiOff } from "lucide-react";
import { snapshot, below } from "./snapshot";
import { read, write, compact } from "./storage";
import { libraryKey, readLibrary, mergeHistory } from "./library";
import { catalogPath, emptyFilters } from "./catalog";
import { Catalog } from "./pages/Catalog";
import { SearchPage } from "./pages/Search";
import { api } from "./services/api";
import { Header } from "./components/navigation/Header";
import { Skeleton } from "./components/catalog/Card";
import { Login } from "./pages/Login";
import { Detail } from "./pages/Movie";
import { Home, comparing, concept, concepts } from "./pages/Home";
import { Library } from "./pages/Library";
import { Profile } from "./pages/Profile";
import "./style.css";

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

function previewDetail(item) {
  if (item.id === below.id) return below;
  return {
    ...item,
    original: "",
    description:
      "Войди в аккаунт, чтобы загрузить описание, доступные озвучки и видео.",
    metadata: [],
    translators: [],
    episodes: [],
    related: snapshot.filter((c) => c.id !== item.id),
    player: null,
    comments: [],
  };
}

function App({ session, setSession }) {
  const scope = session?.accountId || "preview";
  const [theme, setTheme] = useState(() => {
    const saved = read("theme", "dark");
    return saved === "light" ? "light" : "dark";
  });
  const searchInput = useRef(null);
  const pageRequest = useRef(null);
  const recentKey = libraryKey(scope, "recent");
  const [recent, setRecent] = useState(() => read(recentKey, []));
  function updateRecent(next) {
    setRecent(next);
    write(recentKey, next);
  }
  const [preview, setPreview] = useState(
      (comparing || new URLSearchParams(location.search).has("demo")) &&
        !session?.authenticated,
    ),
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
      document.documentElement.style.setProperty(
        "--visual-viewport-height",
        `${height}px`,
      );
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
    document.querySelector('meta[name="theme-color"]').content =
      theme === "light" ? "#f7f7f8" : "#0b0b0d";
    write("theme", theme);
  }, [theme]);
  const detailRequest = useRef(0),
    lastFocus = useRef(null),
    importRequest = useRef(null);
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
        event.defaultPrevented ||
        document.querySelector("dialog[open]") ||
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
      navigate("search");
    }
    document.addEventListener("keydown", searchShortcut);
    return () => document.removeEventListener("keydown", searchShortcut);
  }, [active, detail]);
  async function importHistory(silent = false) {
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
          if (!silent)
            setToast(
              result.items.length
                ? `История загружена · ${result.items.length}`
                : "В истории пока нет просмотров",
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
      importHistory(true);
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
    pageRequest.current?.abort();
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
    const path =
      tab === "home"
        ? "/?filter=popular"
        : catalogPath({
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
        write(libraryKey(scope, "catalog:" + path), {
          ...d,
          cachedAt: Date.now(),
        });
      })
      .catch((e) => {
        if (e.name === "AbortError") return;
        const cached = read(libraryKey(scope, "catalog:" + path), null);
        setData(cached);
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
      if (path && (preview || session?.authenticated)) restoreDetail(path);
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
    if (path && (preview || session?.authenticated) && !detail && !detailBusy)
      restoreDetail(path);
  }, [session?.authenticated, preview]);
  useEffect(() => {
    document.body.style.overflow = detail || detailBusy ? "hidden" : "";
    if (!detail && !detailBusy && lastFocus.current) {
      lastFocus.current.focus({ preventScroll: true });
      lastFocus.current = null;
    }
    return () => {
      document.body.style.overflow = "";
    };
  }, [detail, detailBusy]);
  async function open(item) {
    setToast("");
    if (tab === "search" && search && searchMode === "name")
      updateRecent([search, ...recent.filter((q) => q !== search)].slice(0, 6));
    if (!detail) lastFocus.current = document.activeElement;
    const request = ++detailRequest.current;
    setDetailBusy(true);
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
      window.history.pushState(state, "", url.pathname + url.search + url.hash);
    try {
      const d = preview
        ? previewDetail(item)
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
        close();
      }
    } finally {
      if (request === detailRequest.current) setDetailBusy(false);
    }
  }
  async function restoreDetail(path) {
    if (preview) {
      const selected = snapshot.find((item) => item.path === path);
      setDetail(selected ? previewDetail(selected) : null);
      return;
    }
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
  function changePreview(enabled) {
    const url = new URL(location.href);
    if (enabled) url.searchParams.set("demo", "");
    else {
      url.searchParams.delete("demo");
      url.searchParams.delete("concept");
    }
    window.history.replaceState(window.history.state, "", url);
    setPreview(enabled);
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
  }
  function favorite(item) {
    const exists = favorites.some((c) => c.id === item.id);
    const next = exists
      ? favorites.filter((c) => c.id !== item.id)
      : [compact(item), ...favorites];
    if (!write(libraryKey(scope, "favorites"), next)) {
      setToast("Не хватает места для сохранения");
      return;
    }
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
  function navigate(t, mode = "") {
    setToast("");
    setFiltersOpen(false);
    if (t !== tab) {
      setData(null);
      setLoading(false);
    }
    if (t === "search") {
      setSearchMode("name");
      requestAnimationFrame(() =>
        searchInput.current?.focus({ preventScroll: true }),
      );
    }
    setTab(t);
    setCollection(null);
    setSection(["new", "collections", "announce"].includes(mode) ? mode : "");
    setKind(["films", "series"].includes(mode) ? mode : "");
    setSort(mode === "popular" ? "popular" : "last");
    setFilters(emptyFilters);
    setError("");
    window.scrollTo({ top: 0, behavior: "instant" });
  }
  async function more() {
    if (!data?.next || loading) return;
    const controller = new AbortController();
    pageRequest.current = controller;
    setLoading(true);
    try {
      const d = await api(
        "catalog?path=" + encodeURIComponent(data.next),
        null,
        controller.signal,
      );
      if (controller.signal.aborted) return;
      setData((prev) =>
        prev !== data
          ? prev
          : {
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
                ...d.items.filter(
                  (x) => !prev.items.some((y) => y.id === x.id),
                ),
              ],
            },
      );
    } catch (e) {
      if (!controller.signal.aborted) setToast(e.message);
    } finally {
      if (!controller.signal.aborted) setLoading(false);
    }
  }
  return (
    <>
      <Header
        onLogin={() => {
          navigate("home");
          changePreview(false);
        }}
        {...{ active, tab, navigate, theme, setTheme, preview }}
      />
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
            changePreview(false);
          }}
          onPreview={() => {
            changePreview(true);
            window.scrollTo(0, 0);
          }}
        />
      ) : (
        <main key={tab} className="app-view">
          {comparing && (
            <div className="concepts" aria-label="Варианты главной">
              {concepts.map((name) => (
                <a
                  href={"?concept=" + name}
                  key={name}
                  aria-current={concept === name ? "page" : undefined}
                >
                  {name}
                </a>
              ))}
              <a href={preview ? "/?demo" : "/"} aria-label="Закрыть сравнение">
                <X size={15} />
              </a>
            </div>
          )}
          {tab === "profile" ? (
            <Profile
              {...{
                preview,
                history,
                favorites,
                install,
                setInstall,
                setSession,
                setPreview: changePreview,
                setToast,
                navigate,
              }}
            />
          ) : tab === "saved" || tab === "history" ? (
            <Library
              {...{
                tab,
                favorites,
                history,
                session,
                importing,
                online,
                importHistory: () => importHistory(),
                legacyAvailable,
                claimLegacy,
                open,
                favorite,
                navigate,
              }}
            />
          ) : (
            <>
              {tab === "search" && (
                <SearchPage
                  {...{
                    preview,
                    searchInput,
                    searchMode,
                    setSearchMode,
                    setCollection,
                    onNameSearch: () => navigate("search"),
                    setFiltersOpen,
                    query,
                    setQuery,
                    recent,
                    updateRecent,
                  }}
                />
              )}
              {tab === "home" && (
                <Home
                  featured={discovery?.featured}
                  paused={!!detail || detailBusy}
                  {...{
                    data,
                    preview,
                    history,
                    navigate,
                    loading,
                    open,
                    favorite,
                    favorites,
                  }}
                />
              )}

              {error && (
                <div className="error-box" role="alert">
                  {error}
                  {data &&
                    (data.cachedAt
                      ? " Показана копия от " +
                        new Date(data.cachedAt).toLocaleString("ru-RU", {
                          dateStyle: "short",
                          timeStyle: "short",
                        }) +
                        "."
                      : " Показана сохранённая копия.")}
                  <button onClick={() => setRetry((x) => x + 1)}>
                    <RotateCcw size={16} /> Повторить
                  </button>
                </div>
              )}
              {tab !== "home" && (
                <Catalog
                  {...{
                    tab,
                    preview,
                    searchMode,
                    search,
                    data,
                    loading,
                    error,
                    more,
                    open,
                    favorite,
                    favorites,
                    discovery,
                  }}
                  controls={{
                    kind,
                    setKind,
                    section,
                    setSection,
                    collection,
                    setCollection,
                    filters,
                    setFilters,
                    filtersOpen,
                    setFiltersOpen,
                    sort,
                    setSort,
                  }}
                  reset={() => {
                    setQuery("");
                    setSearch("");
                    setKind("");
                    setFilters(emptyFilters);
                    setSection("");
                    setCollection(null);
                    searchInput.current?.focus();
                  }}
                />
              )}
              {tab === "home" && !!data?.updates?.length && (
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
          <footer>Rezka Pocket</footer>
        </main>
      )}
      {(detail || detailBusy) && (
        <Detail
          key={detail?.id || "loading"}
          item={detail}
          close={close}
          favorites={favorites}
          saved={favorites.some((c) => c.id === detail?.id)}
          favorite={favorite}
          preview={preview}
          onSignIn={() => {
            setDetail(null);
            changePreview(false);
            setToast("");
            window.scrollTo(0, 0);
          }}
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
createRoot(document.getElementById("root")).render(<Pocket />);
if ("serviceWorker" in navigator && import.meta.env.PROD)
  window.addEventListener("load", () =>
    navigator.serviceWorker.register("/sw.js").catch(() => {}),
  );
