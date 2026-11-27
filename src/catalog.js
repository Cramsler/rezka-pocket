export const emptyFilters = { genre: "", year: "", rating: "", studio: "" };

export function catalogPath({
  tab,
  search,
  mode,
  kind,
  sort,
  section,
  filters,
  collection,
}) {
  if (collection) {
    const url = new URL(collection.path, "https://rezka.fi");
    url.searchParams.set("filter", sort);
    return url.pathname + url.search;
  }
  if (tab === "search" && mode === "name" && search)
    return (
      "/search/?do=search&subaction=search&q=" + encodeURIComponent(search)
    );
  if (section) return `/${section}/?filter=${sort}`;
  if (filters.studio) return `${filters.studio}?filter=${sort}`;
  const category =
    kind || (filters.genre || filters.year || filters.rating ? "films" : "");
  const best = !!(filters.rating || filters.year);
  return (
    "/" +
    [category, best ? "best" : "", filters.genre, filters.year]
      .filter(Boolean)
      .map((x) => x + "/")
      .join("") +
    (best ? "" : `?filter=${sort}`)
  );
}
