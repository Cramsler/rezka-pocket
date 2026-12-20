import React, { useEffect, useState, useRef } from "react";
import { SlidersHorizontal } from "lucide-react";
export function CatalogFilters({
  navigation,
  kind,
  filters,
  onChange,
  expanded,
  onToggle,
  disabled,
}) {
  const dialog = useRef(null);
  useEffect(() => {
    const panel = dialog.current;
    if (!expanded || !panel) return;
    panel.showModal();
    return () => panel.close();
  }, [expanded]);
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
    ["Студия", category?.studios.find((s) => s.path === filters.studio)?.title],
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
        <button className="text-button" onClick={() => reset(true)}>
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
          <dialog
            ref={dialog}
            aria-label="Фильтры каталога"
            id="catalog-filter-fields"
            className="filter-fields"
            onCancel={onToggle}
            onClick={(e) => {
              if (e.target !== dialog.current) return;
              const bounds = dialog.current.getBoundingClientRect();
              if (
                e.clientX < bounds.left ||
                e.clientX > bounds.right ||
                e.clientY < bounds.top ||
                e.clientY > bounds.bottom
              )
                onToggle();
            }}
          >
            <div className="section-title">
              <h2>Фильтры</h2>
              <button className="text-button" onClick={onToggle}>
                Закрыть
              </button>
            </div>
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
              {draft.studio
                ? "Показана подборка студии. Для поиска по жанру и году выбери «Любая студия»."
                : "Год и оценка открывают рейтинговые списки Rezka. Параметры применяются ко всему каталогу."}
            </p>
            <div className="filter-actions">
              <button className="text-button" onClick={() => reset()}>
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
          </dialog>
        </>
      )}
    </div>
  );
}
