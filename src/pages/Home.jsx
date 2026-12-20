import { Rail } from "../components/catalog/Rail";
import React, { useEffect, useState } from "react";
import {
  Bookmark,
  ChevronLeft,
  ChevronRight,
  Pause,
  Play,
  Plus,
  ArrowRight,
} from "lucide-react";
import { Card, Poster, Skeleton } from "../components/catalog/Card";
import { below } from "../snapshot";
import { useSwipe } from "../hooks/useSwipe";

export const concepts = ["cinema", "pocket", "immersive"];
const selected = new URLSearchParams(location.search).get("concept");
export const comparing = concepts.includes(selected);
export const concept = comparing ? selected : "cinema";

function Spotlight({ items, open, favorite, favorites, paused }) {
  const [current, setCurrent] = useState(0);
  const [auto, setAuto] = useState(
    () => !matchMedia("(prefers-reduced-motion: reduce)").matches,
  );
  const [hover, setHover] = useState(false);
  const count = items.length;
  const index = count ? current % count : 0;
  function step(n) {
    setCurrent((i) => (i + n + count) % count);
  }
  const swipe = useSwipe("x", (delta) => {
    setAuto(false);
    step(delta < 0 ? 1 : -1);
  });
  useEffect(() => {
    if (!auto || paused || hover || count < 2) return;
    const id = setInterval(() => {
      if (!document.hidden) setCurrent((i) => (i + 1) % count);
    }, 8500);
    return () => clearInterval(id);
  }, [auto, paused, hover, count]);
  if (!count) return null;
  const film = items[index];
  const saved = favorites.some((f) => f.id === film.id);
  return (
    <section
      className="spotlight"
      aria-label="В центре внимания"
      onPointerEnter={(e) => setHover(e.pointerType === "mouse")}
      onPointerLeave={() => setHover(false)}
      onFocus={(e) => {
        if (
          e.target.matches(":focus-visible") &&
          !e.target.closest(".spot-controls")
        )
          setAuto(false);
      }}
      {...swipe}
    >
      <div className="atmosphere" key={film.id} aria-hidden="true">
        <Poster item={film} />
      </div>
      <div className="spot-copy" key={"text" + film.id}>
        <span className="kicker">
          {film.kind === "series"
            ? "Сериал"
            : film.kind === "films"
              ? "Фильм"
              : "В центре внимания"}
        </span>
        <h1>{film.title}</h1>
        <p className="spot-meta">
          {(film.rating || film.ratings?.[0]?.value) && (
            <b>★ {film.rating || film.ratings[0].value} · </b>
          )}
          {film.meta || film.badge}
        </p>
        {film.description && <p className="synopsis">{film.description}</p>}
        <div className="actions">
          <button className="primary" onClick={() => open(film)}>
            <ArrowRight size={16} />
            Подробнее
          </button>
          <button
            className="secondary square"
            aria-pressed={saved}
            aria-label={saved ? "Убрать из закладок" : "В закладки"}
            onClick={() => favorite(film)}
          >
            {saved ? (
              <Bookmark fill="currentColor" size={19} />
            ) : (
              <Plus size={21} />
            )}
          </button>
        </div>
      </div>
      <button
        className="artwork"
        key={"art" + film.id}
        aria-label={"Открыть " + film.title}
        onClick={() => open(film)}
      >
        {count >= 3 && (
          <>
            <Poster item={items[(index + count - 1) % count]} />
            <Poster item={items[(index + 1) % count]} />
          </>
        )}
        <Poster item={film} />
      </button>
      {count > 1 && (
        <div className="spot-controls">
          <button
            aria-label="Предыдущая картина"
            onClick={() => {
              setAuto(false);
              step(-1);
            }}
          >
            <ChevronLeft size={18} />
          </button>
          <span>
            {index + 1} / {count}
          </span>
          <button
            aria-label="Следующая картина"
            onClick={() => {
              setAuto(false);
              step(1);
            }}
          >
            <ChevronRight size={18} />
          </button>
          <button
            aria-label={
              auto ? "Остановить автопрокрутку" : "Включить автопрокрутку"
            }
            onClick={() => setAuto(!auto)}
          >
            {auto ? <Pause size={15} /> : <Play size={15} />}
          </button>
        </div>
      )}
    </section>
  );
}

function Shelf({ title, items, open, favorites, favorite, more }) {
  if (!items.length) return null;
  return (
    <section className="shelf">
      <Rail
        title={title}
        action={
          more && (
            <button
              className="text-button"
              onClick={more}
              aria-label={"Все · " + title}
            >
              Все <ArrowRight size={15} />
            </button>
          )
        }
      >
        {items.map((film) => (
          <Card
            key={film.id}
            item={film}
            open={open}
            favorite={favorite}
            saved={favorites.some((f) => f.id === film.id)}
          />
        ))}
      </Rail>
    </section>
  );
}

export function Home({
  featured,
  data,
  preview,
  history,
  navigate,
  loading,
  ...props
}) {
  const latest = featured?.length ? featured : data?.featured || [];
  const feed = data?.items || [];
  const heroes = latest.length ? latest : feed;
  const spotlight = preview
    ? [below, ...heroes.filter((c) => c.id !== below.id)]
    : heroes;
  const rows = preview
    ? [
        ["Новые фильмы", feed.filter((c) => c.kind === "films"), "films"],
        ["Сериалы", feed.filter((c) => c.kind === "series"), "series"],
      ]
    : [
        ["Новинки", latest, "new"],
        ["Популярное сейчас", feed, "popular"],
      ];
  const unfinished = history.filter(
    (c) => !c.duration || c.time < c.duration - 5,
  );
  return (
    <div className={"home " + concept}>
      <Spotlight items={spotlight} {...props} />
      {!!unfinished.length && (
        <section>
          <Rail
            title="Продолжить"
            className="continue-row"
            action={
              <button
                className="text-button"
                onClick={() => navigate("history")}
              >
                История <ArrowRight size={15} />
              </button>
            }
          >
            {unfinished.slice(0, 8).map((c) => (
              <button
                className="continue-card"
                key={c.id}
                onClick={() => props.open(c)}
              >
                <div>
                  <Poster item={c} />
                  <ArrowRight size={22} />
                  {c.duration > 0 && (
                    <progress value={c.time || 0} max={c.duration} />
                  )}
                </div>
                <strong>{c.title}</strong>
                <small>
                  {c.season ? "С" + c.season + " · Э" + c.episode : "Фильм"}
                  {c.duration > 0
                    ? " · Осталось " +
                      Math.ceil((c.duration - c.time) / 60) +
                      " мин"
                    : c.source === "rezka"
                      ? " · Из Rezka"
                      : ""}
                </small>
              </button>
            ))}
          </Rail>
        </section>
      )}
      {!heroes.length && loading && <Skeleton />}
      {!preview && (
        <nav className="shortcuts" aria-label="Разделы каталога">
          <button onClick={() => navigate("catalog", "films")}>Фильмы</button>
          <button onClick={() => navigate("catalog", "series")}>Сериалы</button>
          <button onClick={() => navigate("catalog", "collections")}>
            Подборки
          </button>
          <button onClick={() => navigate("catalog", "announce")}>Скоро</button>
        </nav>
      )}
      {rows.map(([title, items, mode]) => (
        <Shelf
          key={mode}
          title={title}
          items={items}
          {...props}
          more={() => navigate("catalog", mode)}
        />
      ))}
    </div>
  );
}
