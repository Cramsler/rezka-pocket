export function selectStream(streams, preferredQuality) {
  return (
    streams.find((s) => s.quality === preferredQuality) ||
    streams.find((s) => s.quality === "720p") ||
    streams.at(-1)
  );
}

export function selectTranslator(translators, saved, fallback) {
  if (translators.some((t) => t.id === saved?.translator))
    return saved.translator;
  const normalize = (s) =>
    (s || "").toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");
  const name = normalize(saved?.translatorName);
  const voice =
    name &&
    (translators.find((t) => normalize(t.title) === name) ||
      translators.find((t) => normalize(t.title).includes(name)));
  return voice?.id || fallback || translators[0]?.id || 0;
}
