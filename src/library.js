import { read } from "./storage.js";

export function libraryKey(accountId, name) {
  return `account:${accountId}:${name}`;
}

export function readLibrary(accountId) {
  return {
    history: read(libraryKey(accountId, "history"), []),
    favorites: read(libraryKey(accountId, "favorites"), []),
  };
}

export function mergeHistory(current, incoming) {
  const entries = new Map(current.map((item) => [item.id, item]));
  for (const item of incoming) {
    const existing = entries.get(item.id);
    // Imported day-level dates cannot safely overwrite precise local playback progress.
    if (
      !existing ||
      (existing.source === "rezka" &&
        (item.source !== "rezka" || item.updated >= existing.updated))
    )
      entries.set(item.id, item);
    else if (
      existing.source !== "rezka" &&
      item.source !== "rezka" &&
      item.updated > existing.updated
    )
      entries.set(item.id, item);
  }
  return [...entries.values()].sort(
    (a, b) => (b.updated || 0) - (a.updated || 0),
  );
}
