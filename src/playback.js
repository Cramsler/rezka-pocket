export function selectStream(streams, preferredQuality) {
  return (
    streams.find((s) => s.quality === preferredQuality) ||
    streams.find((s) => s.quality === "720p") ||
    streams.at(-1)
  );
}
