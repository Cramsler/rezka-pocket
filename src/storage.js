export function read(key, fallback) {
  try {
    return JSON.parse(localStorage.getItem("pocket:" + key)) ?? fallback;
  } catch {
    return fallback;
  }
}
export function write(key, value) {
  try {
    localStorage.setItem("pocket:" + key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}
export function compact(item) {
  return Object.fromEntries(
    ["id", "title", "path", "poster", "meta", "kind"].map((k) => [
      k,
      item[k] || "",
    ]),
  );
}
export function historyKey(id, translator, season, episode) {
  return [id, translator, season, episode].join(":");
}
