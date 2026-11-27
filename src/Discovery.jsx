import React, { useRef, useState } from "react";
import { ChevronLeft, ChevronRight, SlidersHorizontal } from "lucide-react";

export function FeaturedSlider({ discovery, renderItem }) {
  const [group, setGroup] = useState("featured"),
    [active, setActive] = useState(0);
  const track = useRef(null);
  const items = (discovery?.[group] || []).slice(0, 16);
  function selectGroup(value) {
    setGroup(value);
    setActive(0);
    track.current?.scrollTo({ left: 0 });
  }
  function slide(index) {
    track.current?.scrollTo({
      left:
        Math.max(0, Math.min(items.length - 1, index)) *
        track.current.clientWidth,
      behavior: "smooth",
    });
  }
  if (!discovery?.featured?.length && !discovery?.popular?.length) return null;
  return (
    <section className="featured-slider" aria-label="Новинки и популярное">
      <div className="section-title slider-toolbar">
        <div className="segmented" role="group" aria-label="Витрина">
          <button
            aria-pressed={group === "featured"}
            onClick={() => selectGroup("featured")}
          >
            Новинки
          </button>
          <button
            aria-pressed={group === "popular"}
            onClick={() => selectGroup("popular")}
          >
            Популярное
          </button>
        </div>
        <div className="slider-controls">
          <span aria-live="polite">
            {items.length ? active + 1 : 0} / {items.length}
          </span>
          <button
            className="icon-button"
            aria-label="Предыдущая картина"
            disabled={!active}
            onClick={() => slide(active - 1)}
          >
            <ChevronLeft size={20} />
          </button>
          <button
            className="icon-button"
            aria-label="Следующая картина"
            disabled={active >= items.length - 1}
            onClick={() => slide(active + 1)}
          >
            <ChevronRight size={20} />
          </button>
        </div>
      </div>
      <div
        className="featured-track"
        ref={track}
        onScroll={(e) =>
          setActive(
            Math.round(
              e.currentTarget.scrollLeft / e.currentTarget.clientWidth,
            ),
          )
        }
      >
        {items.map((item, i) => (
          <div
            key={item.id}
            className="featured-slide"
            role="group"
            aria-label={`${i + 1} из ${items.length}`}
            inert={i !== active ? true : undefined}
          >
            {renderItem(item)}
          </div>
        ))}
      </div>
      {!items.length && (
        <p className="muted">Этот раздел временно недоступен на Rezka.</p>
      )}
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
  function update(key, value) {
    onChange({
      ...filters,
      [key]: value,
      ...(key === "studio" && value ? { genre: "", year: "", rating: "" } : {}),
    });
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
      {count > 0 && (
        <button
          className="text-button"
          onClick={() =>
            onChange({ genre: "", year: "", rating: "", studio: "" })
          }
        >
          Сбросить
        </button>
      )}
      {expanded && (
        <div id="catalog-filter-fields" className="filter-fields">
          <label>
            Жанр
            <select
              aria-label="Жанр"
              value={filters.genre}
              disabled={!!filters.studio}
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
              value={filters.year}
              disabled={!!filters.studio}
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
              value={filters.rating}
              disabled={!!filters.studio}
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
              value={filters.studio}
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
        </div>
      )}
    </div>
  );
}
