import React from "react";
import { Search, SlidersHorizontal, ChevronLeft } from "lucide-react";
import { CatalogFilters } from "../Discovery";
import { Poster, Card, Skeleton, Empty } from "../components/catalog/Card";
import { emptyFilters } from "../catalog";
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
export function Catalog({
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
  controls,
  reset,
}) {
  const {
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
  } = controls;
  const CatalogHeading = tab === "catalog" ? "h1" : "h2";
  const showingCollections = section === "collections" && !collection;
  const visibleItems =
    data?.items?.filter((item) => !kind || item.kind === kind) || [];
  return (
    <>
      {collection && (
        <button
          className="text-button back-collection"
          onClick={() => setCollection(null)}
        >
          <ChevronLeft size={18} />{" "}
          {section === "collections" ? "Все подборки" : "Все фильмы и сериалы"}
        </button>
      )}
      <section className={"section catalog" + (loading ? " is-loading" : "")}>
        <div className="section-title">
          <div>
            <CatalogHeading>
              {collection?.title ||
                {
                  new: "Новинки",
                  announce: "Скоро на экранах",
                  collections: "Подборки",
                }[section] ||
                (tab === "search" && searchMode === "name" && search
                  ? `Результаты поиска`
                  : tab === "catalog"
                    ? "Каталог"
                    : "Что посмотреть")}
            </CatalogHeading>
          </div>
          {!preview &&
            !showingCollections &&
            !(tab === "search" && searchMode === "name" && search) && (
              <label className="sort">
                <SlidersHorizontal size={16} />
                <select
                  aria-label="Сортировка"
                  value={sort}
                  disabled={
                    !!filters.rating ||
                    !!filters.year ||
                    (tab === "search" && searchMode === "name" && !!search)
                  }
                  onChange={(e) => setSort(e.target.value)}
                >
                  {(filters.rating || filters.year
                    ? [[sort, "По рейтингу Rezka"]]
                    : sorts
                  ).map(([value, title]) => (
                    <option key={value} value={value}>
                      {title}
                    </option>
                  ))}
                </select>
              </label>
            )}
        </div>
        {!preview && (tab !== "search" || searchMode === "browse") && (
          <>
            <div
              className="chips catalog-sections"
              role="group"
              aria-label="Раздел каталога"
            >
              {[
                ["", "Обзор"],
                ["new", "Новинки"],
                ["announce", "Анонсы"],
                ["collections", "Подборки"],
              ].map(([value, title]) => (
                <button
                  key={value}
                  aria-pressed={section === value && !collection}
                  className={
                    section === value && !collection ? "chip active" : "chip"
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
                aria-pressed={kind === v}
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
        {!preview &&
          !section &&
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
              disabled={!discovery?.navigation?.length}
            />
          )}
        {tab === "search" && (
          <span className="sr-only" role="status">
            {loading
              ? "Идёт поиск"
              : error
                ? ""
                : "Показано результатов: " + visibleItems.length}
          </span>
        )}
        <div className="catalog-results" aria-busy={loading}>
          {loading && !data ? (
            <Skeleton />
          ) : showingCollections && data?.collections?.length ? (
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
                  {c.poster && <Poster item={c} loading="lazy" />}
                  <strong>{c.title}</strong>
                </button>
              ))}
            </div>
          ) : !showingCollections && visibleItems.length > 0 ? (
            <div className="grid">
              {visibleItems.map((c) => (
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
            !loading &&
            !error && (
              <Empty
                icon={Search}
                title="Ничего не нашлось"
                onReset={reset}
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
    </>
  );
}
