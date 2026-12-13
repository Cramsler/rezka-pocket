import React, { useEffect, useRef, useState } from "react";
import {
  ChevronLeft,
  ChevronRight,
  SlidersHorizontal,
  Pause,
  Play,
} from "lucide-react";

export function FeaturedSlider({ discovery, renderItem, paused }) {
  const track = useRef(null),
    interactionUntil = useRef(0);
  const [automatic, setAutomatic] = useState(
      () => !matchMedia("(prefers-reduced-motion: reduce)").matches,
    ),
    [hovered, setHovered] = useState(false),
    [focused, setFocused] = useState(false);
  const items = discovery?.featured || [];
  function slide(direction) {
    const el = track.current;
    if (!el || el.scrollWidth <= el.clientWidth) return;
    const first = el.firstElementChild,
      second = first?.nextElementSibling;
    const stride = second
      ? second.offsetLeft - first.offsetLeft
      : el.clientWidth;
    const step =
      Math.max(1, Math.floor((el.clientWidth + 16) / stride)) * stride;
    const max = el.scrollWidth - el.clientWidth;
    const end = direction > 0 ? el.scrollLeft >= max - 2 : el.scrollLeft <= 2;
    el.scrollTo({
      left: end
        ? direction > 0
          ? 0
          : max
        : Math.max(0, Math.min(max, el.scrollLeft + direction * step)),
      behavior: matchMedia("(prefers-reduced-motion: reduce)").matches
        ? "auto"
        : "smooth",
    });
  }
  useEffect(() => {
    if (!automatic || paused || hovered || focused || items.length < 2) return;
    const timer = setInterval(() => {
      if (!document.hidden && Date.now() >= interactionUntil.current) slide(1);
    }, 3000);
    return () => clearInterval(timer);
  }, [automatic, paused, hovered, focused, items.length]);
  if (!items.length) return null;
  return (
    <section
      className="featured-slider"
      aria-label="Новые фильмы и сериалы"
      onPointerEnter={(e) => {
        if (e.pointerType === "mouse") setHovered(true);
      }}
      onPointerLeave={(e) => {
        if (e.pointerType === "mouse") setHovered(false);
      }}
      onFocusCapture={(e) => setFocused(e.target.matches(":focus-visible"))}
      onBlurCapture={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) setFocused(false);
      }}
      onPointerDown={() => {
        interactionUntil.current = Date.now() + 6000;
      }}
      onWheel={() => {
        interactionUntil.current = Date.now() + 6000;
      }}
    >
      <div className="section-title slider-toolbar">
        <h2>Новое на Rezka</h2>
        <div className="slider-controls">
          <button
            className="icon-button"
            aria-label={
              automatic ? "Остановить автопрокрутку" : "Включить автопрокрутку"
            }
            aria-pressed={automatic}
            onClick={() => setAutomatic((v) => !v)}
          >
            {automatic ? <Pause size={18} /> : <Play size={18} />}
          </button>
          <button
            className="icon-button"
            aria-label="Предыдущие картины"
            onClick={() => slide(-1)}
          >
            <ChevronLeft size={20} />
          </button>
          <button
            className="icon-button"
            aria-label="Следующие картины"
            onClick={() => slide(1)}
          >
            <ChevronRight size={20} />
          </button>
        </div>
      </div>
      <div className="featured-track" ref={track}>
        {items.map((item) => (
          <div key={item.id} className="featured-slide">
            {renderItem(item)}
          </div>
        ))}
      </div>
    </section>
  );
}

export function CatalogFilters({
  navigation,
  kind,
  filters,
  onChange,
  expanded,
  onToggle,
  disabled,
}) {
  const category = navigation?.find((n) => n.kind === (kind || "films"));
  const count = Object.values(filters).filter(Boolean).length;
  const [draft, setDraft] = useState(filters);
  useEffect(() => setDraft(filters), [expanded, filters]);
  const activeFilters = [
    [
      "Жанр",
      category?.genres.find((g) => g.path.split("/")[2] === filters.genre)
        ?.title,
    ],
    ["Год", filters.year],
    ["Оценка", filters.rating ? "Лучшие" : ""],
    [
      "Студия",
      category?.studios.find((s) => s.path === filters.studio)?.title,
    ],
  ].filter(([, value]) => value);
  function update(key, value) {
    setDraft({
      ...draft,
      [key]: value,
      ...(key === "studio" && value ? { genre: "", year: "", rating: "" } : {}),
    });
  }
  function reset(apply = false) {
    const empty = { genre: "", year: "", rating: "", studio: "" };
    setDraft(empty);
    if (apply) onChange(empty);
  }
  return (
    <div className="catalog-filters">
      <button
        className="secondary filter-toggle"
        aria-expanded={expanded}
        aria-controls="catalog-filter-fields"
        onClick={onToggle}
        disabled={disabled}
      >
        <SlidersHorizontal size={17} />
        Фильтры{count > 0 && <span>{count}</span>}
      </button>
      {count > 0 && !expanded && (
        <button
          className="text-button"
          onClick={() => reset(true)}
        >
          Сбросить
        </button>
      )}
      {count > 0 && !expanded && (
        <div className="active-filter-chips" aria-label="Выбранные фильтры">
          {activeFilters.map(([label, value]) => (
            <span key={label}>
              {label}: {value}
            </span>
          ))}
        </div>
      )}
      {expanded && (
        <>
          <button
            className="filter-backdrop"
            aria-label="Закрыть фильтры"
            aria-hidden="true"
            tabIndex={-1}
            onClick={onToggle}
          />
          <div id="catalog-filter-fields" className="filter-fields">
          <label>
            Жанр
            <select
              aria-label="Жанр"
              value={draft.genre}
              disabled={!!draft.studio}
              onChange={(e) => update("genre", e.target.value)}
            >
              <option value="">Любой жанр</option>
              {category?.genres.map((g) => (
                <option key={g.path} value={g.path.split("/")[2]}>
                  {g.title}
                </option>
              ))}
            </select>
          </label>
          <label>
            Год
            <select
              aria-label="Год"
              value={draft.year}
              disabled={!!draft.studio}
              onChange={(e) => update("year", e.target.value)}
            >
              <option value="">За всё время</option>
              {category?.years.map((y) => (
                <option key={y} value={y}>
                  {y}
                </option>
              ))}
            </select>
          </label>
          <label>
            Оценка
            <select
              aria-label="Оценка"
              value={draft.rating}
              disabled={!!draft.studio}
              onChange={(e) => update("rating", e.target.value)}
            >
              <option value="">Без ограничения</option>
              <option value="best">Лучшие по рейтингу Rezka</option>
            </select>
          </label>
          <label>
            Студия / платформа
            <select
              aria-label="Студия или платформа"
              value={draft.studio}
              onChange={(e) => update("studio", e.target.value)}
            >
              <option value="">Любая студия</option>
              {category?.studios.map((s) => (
                <option key={s.path} value={s.path}>
                  {s.title}
                </option>
              ))}
            </select>
          </label>
          <p className="muted filter-note">
            {filters.studio
              ? "Показана подборка студии. Для поиска по жанру и году выбери «Любая студия»."
              : "Год и оценка открывают рейтинговые списки Rezka. Параметры применяются ко всему каталогу."}
          </p>
            <div className="filter-actions">
              <button className="text-button" onClick={reset}>
                Сбросить
              </button>
              <button
                className="primary"
                onClick={() => {
                  onChange(draft);
                  onToggle();
                }}
              >
                Показать результаты
              </button>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
