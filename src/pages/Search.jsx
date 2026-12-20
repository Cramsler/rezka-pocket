import React from "react";
import { Search, X } from "lucide-react";
export function SearchPage({
  preview,
  searchInput,
  searchMode,
  setSearchMode,
  setCollection,
  onNameSearch,
  setFiltersOpen,
  query,
  setQuery,
  recent,
  updateRecent,
}) {
  return (
    <section className="search-section">
      <h1>Поиск</h1>
      {!preview && (
        <div
          className="segmented search-modes"
          role="group"
          aria-label="Способ поиска"
        >
          <button aria-pressed={searchMode === "name"} onClick={onNameSearch}>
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
      )}
      {searchMode === "name" && (
        <div className="search-input">
          <Search size={21} />
          <input
            ref={searchInput}
            aria-label="Поиск фильмов и сериалов"
            placeholder="Название фильма или сериала"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          {query && (
            <button
              className="icon-button"
              onClick={() => {
                setQuery("");
                searchInput.current?.focus();
              }}
              aria-label="Очистить поиск"
            >
              <X size={18} />
            </button>
          )}
        </div>
      )}
      {searchMode === "name" && !query && recent.length > 0 && (
        <div className="chips">
          {recent.map((q) => (
            <button
              className="chip"
              title={q}
              key={q}
              onClick={() => setQuery(q)}
            >
              {q}
            </button>
          ))}
          <button className="text-button" onClick={() => updateRecent([])}>
            Очистить
          </button>
        </div>
      )}
    </section>
  );
}
