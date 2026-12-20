export function selectStream(streams, preferredQuality) {
  return (
    streams.find((s) => s.quality === preferredQuality) ||
    streams.find((s) => s.quality === "720p") ||
    streams.at(-1)
  );
}

export const playbackSpeeds = [0.5, 0.75, 1, 1.25, 1.5, 1.75, 2];
export function playbackSpeed(value) {
  return playbackSpeeds.includes(Number(value)) ? Number(value) : 1;
}

export function episodeNeighbors(episodes, season, episode) {
  const ordered = [...episodes].sort(
    (a, b) => a.season - b.season || a.episode - b.episode,
  );
  const index = ordered.findIndex(
    (e) => e.season === season && e.episode === episode,
  );
  return {
    previous: index > 0 ? ordered[index - 1] : null,
    next: index >= 0 ? ordered[index + 1] || null : null,
  };
}

export function isWatchedEpisode(episode, saved) {
  return (
    !!saved?.season &&
    !!saved?.episode &&
    (episode.season < saved.season ||
      (episode.season === saved.season && episode.episode < saved.episode))
  );
}

export async function enterVideoFullscreen(video) {
  // iPhone uses its native media fullscreen instead of the document API.
  if (typeof video?.webkitEnterFullscreen === "function")
    return video.webkitEnterFullscreen();
  if (typeof video?.requestFullscreen === "function")
    return video.requestFullscreen();
  throw new Error("Полноэкранный режим недоступен в этом браузере");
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

// A title is resumable only on the same voice track and episode.
export function resumePosition(saved, translator, season, episode) {
  if (
    !saved ||
    saved.translator !== Number(translator) ||
    saved.season !== season ||
    saved.episode !== episode ||
    !Number.isFinite(saved.time) ||
    saved.time <= 0 ||
    (saved.duration > 0 && saved.time >= saved.duration - 5)
  )
    return null;
  return saved;
}

export function positionLabel(seconds) {
  const total = Math.floor(seconds);
  const two = (value) => String(value).padStart(2, "0");
  const minutes = Math.floor(total / 60);
  return [
    minutes >= 60 ? Math.floor(minutes / 60) : null,
    minutes >= 60 ? two(minutes % 60) : minutes,
    two(total % 60),
  ]
    .filter((part) => part !== null)
    .join(":");
}
