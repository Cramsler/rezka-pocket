import { Rail } from "../components/catalog/Rail";
import React, { useEffect, useRef, useState } from "react";
import {
  Bookmark,
  Play,
  Check,
  ChevronLeft,
  ExternalLink,
  RotateCcw,
  Maximize,
  SkipBack,
  SkipForward,
  Share2,
} from "lucide-react";
import { read, write, historyKey } from "../storage";
import {
  resumePosition,
  positionLabel,
  selectTranslator,
  selectStream,
  episodeNeighbors,
  playbackSpeeds,
  playbackSpeed,
  enterVideoFullscreen,
  isWatchedEpisode,
} from "../playback";
import { api } from "../services/api";
import { Card, Poster, Skeleton } from "../components/catalog/Card";
import { Video } from "../components/player/Video";
import { useSwipe } from "../hooks/useSwipe";
function PlayerPoster({ item, resume, label, onPlay, selection }) {
  return (
    <button className="player-poster" onClick={onPlay}>
      <Poster item={item} />
      <span className="player-start-icon">
        <Play size={26} fill="currentColor" />
      </span>
      <strong>{label}</strong>
      {selection && <small>{selection}</small>}
      {resume?.duration > 0 && (
        <progress
          aria-label="Прогресс просмотра"
          value={resume.time}
          max={resume.duration}
        />
      )}
    </button>
  );
}

export function Detail({
  item,
  close,
  saved,
  favorites,
  favorite,
  preview,
  onSignIn,
  progress,
  history,
  open,
  notify,
}) {
  const swipe = useSwipe("y", close);
  const [expanded, setExpanded] = useState(false);
  async function share() {
    const url = "https://rezka.fi" + item.path;
    try {
      if (navigator.share) await navigator.share({ title: item.title, url });
      else {
        await navigator.clipboard.writeText(url);
        notify("Ссылка скопирована");
      }
    } catch (e) {
      if (e.name !== "AbortError")
        notify("Не удалось поделиться. Ссылка на Rezka есть в описании.");
    }
  }
  const savedProgress = history.find((c) => c.id === item?.id),
    [translator, setTranslator] = useState(
      selectTranslator(
        item?.translators || [],
        savedProgress,
        item?.player?.translator,
      ),
    ),
    [season, setSeason] = useState(
      savedProgress?.season ||
        item?.player?.season ||
        item?.episodes?.[0]?.season ||
        1,
    ),
    [episode, setEpisode] = useState(
      savedProgress?.episode || item?.player?.episode || 1,
    ),
    [episodes, setEpisodes] = useState(item?.episodes || []),
    [stream, setStream] = useState(null),
    [preferredQuality, setPreferredQuality] = useState(() =>
      read("quality", "720p"),
    ),
    [playing, setPlaying] = useState(false),
    [speed, setSpeed] = useState(() => playbackSpeed(read("speed", 1))),
    [fullscreenError, setFullscreenError] = useState(""),
    [loading, setLoading] = useState(false),
    [error, setError] = useState("");
  const dialog = useRef(null),
    video = useRef(null),
    request = useRef(0),
    usedInitial = useRef(false);
  const availableStreams = stream?.streams || item?.player?.streams || [];
  const selectedStream = selectStream(availableStreams, preferredQuality);
  const resume = resumePosition(savedProgress, translator, season, episode);
  const playLabel = preview
    ? "Войти для просмотра"
    : resume
      ? "Продолжить с " + positionLabel(resume.time)
      : "Смотреть";
  const neighbors = episodeNeighbors(episodes, season, episode);
  const sections = [
    ["watch", "Плеер"],
    !preview && episodes.length > 0 && ["episodes", "Серии"],
    item?.parts?.length && ["parts", "Все части"],
    ["about", "О картине"],
    item?.related?.length && ["related", "Похожие"],
  ].filter(Boolean);
  function jumpTo(id) {
    const section = dialog.current?.querySelector(`#${id}`);
    if (!section) return;
    section.tabIndex = -1;
    section.focus({ preventScroll: true });
    section.scrollIntoView({
      behavior: matchMedia("(prefers-reduced-motion: reduce)").matches
        ? "instant"
        : "smooth",
      block: "start",
    });
  }
  function changeSpeed(value) {
    const next = playbackSpeed(value);
    setSpeed(next);
    write("speed", next);
  }
  useEffect(() => {
    dialog.current?.focus();
    const key = (e) => {
      if (
        e.key === "Escape" &&
        !document.fullscreenElement &&
        !video.current?.webkitDisplayingFullscreen
      ) {
        e.preventDefault();
        close();
      }
      if (e.key === "Tab") {
        const nodes = [
          ...dialog.current.querySelectorAll("button,a,input,select,video"),
        ].filter((e) => !e.disabled && e.offsetParent !== null);
        if (
          e.shiftKey &&
          (document.activeElement === nodes[0] ||
            document.activeElement === dialog.current)
        ) {
          e.preventDefault();
          nodes.at(-1)?.focus();
        } else if (!e.shiftKey && document.activeElement === nodes.at(-1)) {
          e.preventDefault();
          nodes[0]?.focus();
        }
      }
    };
    document.addEventListener("keydown", key);
    return () => {
      document.removeEventListener("keydown", key);
      request.current++;
    };
  }, []);
  async function start(
    t = translator,
    s = season,
    e = episode,
    changeTranslator = t !==
      (item.player?.translator ?? item.translators[0]?.id),
  ) {
    if (preview) return;
    const seq = ++request.current;
    setLoading(true);
    setPlaying(true);
    requestAnimationFrame(() => jumpTo("watch"));
    setError("");
    setFullscreenError("");
    setStream(null);
    try {
      const tr = item.translators.find((x) => x.id === Number(t)) || {};
      const initial =
        !usedInitial.current &&
        !changeTranslator &&
        item.player?.streams?.length &&
        Number(t) === item.player.translator &&
        (!item.episodes.length ||
          (s === item.player.season && e === item.player.episode));
      usedInitial.current = true;
      const result = initial
        ? {
            streams: item.player.streams,
            subtitle: item.player.subtitle,
            episodes: item.episodes,
          }
        : await api("stream", {
            id: item.id,
            translator: Number(t),
            season: s,
            episode: e,
            action: item.episodes.length
              ? changeTranslator
                ? "get_episodes"
                : "get_stream"
              : "get_movie",
            favs: item.favs,
            camrip: tr.camrip,
            ads: tr.ads,
            director: tr.director,
          });
      if (seq !== request.current) return;
      let selectedE = e,
        selectedS = s;
      if (result.episodes?.length) {
        setEpisodes(result.episodes);
        if (!result.episodes.some((x) => x.season === s && x.episode === e)) {
          selectedS = result.episodes[0].season;
          selectedE = result.episodes[0].episode;
          setSeason(selectedS);
          setEpisode(selectedE);
        }
      }
      setStream({
        ...result,
        translator: Number(t),
        season: selectedS,
        episode: selectedE,
      });
    } catch (err) {
      if (seq === request.current) setError(err.message);
    } finally {
      if (seq === request.current) setLoading(false);
    }
  }
  const failure = (
    <div className="error-box" role="alert">
      {error}
      <button onClick={() => start()}>
        <RotateCcw size={16} /> Повторить
      </button>
    </div>
  );
  function goEpisode(ep) {
    if (ep) {
      setSeason(ep.season);
      setEpisode(ep.episode);
      if (playing) start(translator, ep.season, ep.episode, false);
    }
  }
  return (
    <div
      className="modal-backdrop"
      onClick={(e) => {
        if (e.target === e.currentTarget) close();
      }}
    >
      <section
        className="detail"
        role="dialog"
        aria-modal="true"
        aria-label={item?.title || "Загрузка карточки"}
        tabIndex={-1}
        ref={dialog}
        {...swipe}
      >
        <div className="detail-top">
          <div className="detail-brand">
            <button
              className="icon-button"
              onClick={close}
              aria-label="Закрыть карточку"
            >
              <ChevronLeft />
            </button>
            <span>REZKA POCKET</span>
          </div>
          {item && (
            <nav className="detail-jumps" aria-label="Разделы карточки">
              {sections.map(([id, label]) => (
                <button key={id} onClick={() => jumpTo(id)}>
                  {label}
                </button>
              ))}
              <select
                aria-label="Перейти к разделу"
                value=""
                onChange={(event) => jumpTo(event.target.value)}
              >
                <option disabled value="">
                  Разделы
                </option>
                {sections.map(([id, label]) => (
                  <option key={id} value={id}>
                    {label}
                  </option>
                ))}
              </select>
            </nav>
          )}
          {item && (
            <button
              className="icon-button"
              onClick={share}
              aria-label="Поделиться"
            >
              <Share2 size={19} />
            </button>
          )}
        </div>
        {!item ? (
          <Skeleton />
        ) : (
          <>
            <div className="detail-heading">
              <div className="atmosphere" aria-hidden="true">
                <Poster item={item} />
              </div>
              <Poster item={item} />
              <div>
                <span className="eyebrow">
                  {{
                    films: "Фильм",
                    series: "Сериал",
                    cartoons: "Мультфильм",
                    animation: "Аниме",
                  }[item.kind]?.toUpperCase() || "КИНО"}
                </span>
                <h1>{item.title}</h1>
                <p className="muted">{item.original}</p>
                <span className="detail-meta">{item.meta}</span>
                {!!item.ratings?.length && (
                  <div className="detail-ratings" aria-label="Рейтинги">
                    {item.ratings.map((r) => (
                      <div
                        className="rating-pill"
                        key={r.label}
                        title={r.votes ? `${r.votes} голосов` : undefined}
                      >
                        <strong>{r.value}</strong>
                        <span>{r.label}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
            <div className="detail-actions">
              <button
                className="primary"
                disabled={loading}
                onClick={
                  preview
                    ? onSignIn
                    : playing
                      ? () => jumpTo("watch")
                      : () => start()
                }
              >
                <Play size={16} fill="currentColor" />
                {loading ? "Загрузка…" : playing ? "К плееру" : playLabel}
              </button>
              <button
                className="secondary"
                aria-pressed={saved}
                onClick={() => favorite(item)}
              >
                <Bookmark size={18} fill={saved ? "currentColor" : "none"} />
                {saved ? "В закладках" : "В закладки"}
              </button>
            </div>
            {!preview && (!!item.translators.length || !!episodes.length) && (
              <div className="player-settings" aria-label="Настройки просмотра">
                {!!item.translators.length && (
                  <label>
                    Озвучка
                    <select
                      aria-label="Озвучка"
                      disabled={loading}
                      value={translator}
                      onChange={(e) => {
                        const t = Number(e.target.value);
                        setTranslator(t);
                        if (playing) start(t, season, episode, true);
                      }}
                    >
                      {item.translators.map((t) => (
                        <option key={t.id} value={t.id}>
                          {t.title}
                        </option>
                      ))}
                    </select>
                  </label>
                )}
                {!!episodes.length && (
                  <label>
                    Сезон
                    <select
                      aria-label="Сезон"
                      disabled={loading}
                      value={season}
                      onChange={(e) => {
                        const s = Number(e.target.value),
                          ep = episodes.find((x) => x.season === s);
                        if (!ep) return;
                        goEpisode(ep);
                      }}
                    >
                      {[...new Set(episodes.map((e) => e.season))]
                        .sort((a, b) => a - b)
                        .map((s) => (
                          <option key={s} value={s}>
                            Сезон {s}
                          </option>
                        ))}
                    </select>
                  </label>
                )}
              </div>
            )}
            <div className="player" id="watch">
              {!playing ? (
                <PlayerPoster
                  item={item}
                  resume={resume}
                  label={playLabel}
                  selection={
                    !preview && episodes.length
                      ? `Сезон ${season} · Серия ${episode}`
                      : null
                  }
                  onPlay={preview ? onSignIn : () => start()}
                />
              ) : error ? (
                <div className="player-placeholder">{failure}</div>
              ) : stream ? (
                <Video
                  videoRef={video}
                  speed={speed}
                  onSpeedChange={changeSpeed}
                  key={historyKey(
                    item.id,
                    stream.translator,
                    stream.season,
                    stream.episode,
                  )}
                  streams={stream.streams}
                  quality={selectedStream?.quality}
                  subtitle={stream.subtitle}
                  resume={resumePosition(
                    savedProgress,
                    stream.translator,
                    stream.season,
                    stream.episode,
                  )}
                  poster={item.poster}
                  onProgress={(state) =>
                    progress(item, {
                      ...state,
                      translator: stream.translator,
                      season: stream.season,
                      episode: stream.episode,
                    })
                  }
                  onEnded={() => goEpisode(neighbors.next)}
                  onError={setError}
                />
              ) : (
                <div className="player-placeholder" role="status">
                  {loading && <span className="spinner" />}
                  {loading ? "Загружаем видео…" : "Видео недоступно"}
                </div>
              )}
              {stream && (
                <div
                  className="video-controls"
                  role="group"
                  aria-label="Управление просмотром"
                >
                  <label>
                    Качество
                    <select
                      aria-label="Качество видео"
                      disabled={loading || !availableStreams.length}
                      value={selectedStream?.quality || ""}
                      onChange={(e) => {
                        setError("");
                        setPreferredQuality(e.target.value);
                        write("quality", e.target.value);
                      }}
                    >
                      {!availableStreams.length && (
                        <option value="">После загрузки</option>
                      )}
                      {availableStreams.map((s) => (
                        <option key={s.quality} value={s.quality}>
                          {s.quality.replace(/<[^>]*>/g, "").trim()}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label>
                    Скорость
                    <select
                      aria-label="Скорость"
                      disabled={!!error}
                      value={speed}
                      onChange={(e) => changeSpeed(e.target.value)}
                    >
                      {playbackSpeeds.map((s) => (
                        <option key={s} value={s}>
                          {s}×
                        </option>
                      ))}
                    </select>
                  </label>
                  {!!episodes.length && (
                    <div
                      className="episode-navigation"
                      role="group"
                      aria-label="Переход между сериями"
                    >
                      <button
                        aria-label="Назад — предыдущая серия"
                        title={
                          neighbors.previous
                            ? `Сезон ${neighbors.previous.season}, серия ${neighbors.previous.episode}`
                            : "Это первая серия"
                        }
                        disabled={loading || !neighbors.previous}
                        onClick={() => goEpisode(neighbors.previous)}
                      >
                        <SkipBack size={19} />
                        <span>Назад</span>
                      </button>
                      <button
                        aria-label="Далее — следующая серия"
                        title={
                          neighbors.next
                            ? `Сезон ${neighbors.next.season}, серия ${neighbors.next.episode}`
                            : "Это последняя серия"
                        }
                        disabled={loading || !neighbors.next}
                        onClick={() => goEpisode(neighbors.next)}
                      >
                        <SkipForward size={19} />
                        <span>Далее</span>
                      </button>
                    </div>
                  )}
                  <button
                    className="fullscreen-button"
                    disabled={!stream || !playing || loading || !!error}
                    aria-label="На весь экран"
                    title="На весь экран"
                    onClick={async () => {
                      setFullscreenError("");
                      try {
                        await enterVideoFullscreen(video.current);
                      } catch {
                        setFullscreenError(
                          "Не удалось открыть полный экран. Дождись начала видео и попробуй ещё раз.",
                        );
                      }
                    }}
                  >
                    <Maximize size={20} />
                    <span>На весь экран</span>
                  </button>
                </div>
              )}
              {fullscreenError && (
                <p className="fullscreen-error" role="status">
                  {fullscreenError}
                </p>
              )}
            </div>

            {!preview && !!episodes.length && (
              <section className="episodes" id="episodes">
                <div className="section-title">
                  <h2>Серии</h2>
                  <span className="quiet-label">
                    {episodes.filter((e) => e.season === season).length} в
                    сезоне
                  </span>
                </div>
                <div className="episode-grid">
                  {episodes
                    .filter((e) => e.season === season)
                    .map((e) => (
                      <button
                        key={e.episode}
                        className={[
                          episode === e.episode ? "active" : "",
                          isWatchedEpisode(e, savedProgress) ? "watched" : "",
                        ]
                          .filter(Boolean)
                          .join(" ")}
                        aria-pressed={episode === e.episode}
                        aria-label={`Серия ${e.episode}${isWatchedEpisode(e, savedProgress) ? ", просмотрено" : ""}`}
                        onClick={() => goEpisode(e)}
                      >
                        {isWatchedEpisode(e, savedProgress) ? (
                          <Check size={14} />
                        ) : (
                          <Play
                            size={12}
                            fill={
                              episode === e.episode ? "currentColor" : "none"
                            }
                          />
                        )}
                        {e.episode}
                      </button>
                    ))}
                </div>
              </section>
            )}
            {!!item.parts?.length && (
              <section
                className="franchise section"
                id="parts"
                aria-label="Связанные произведения"
              >
                <div className="section-title">
                  <h2>{item.partsTitle || "Все части"}</h2>
                  <span className="quiet-label">{item.parts.length}</span>
                </div>
                <div className="franchise-list">
                  {item.parts.map((part) => (
                    <button
                      key={part.id}
                      className={
                        part.current
                          ? "franchise-part current"
                          : "franchise-part"
                      }
                      aria-current={part.current ? "true" : undefined}
                      disabled={part.current}
                      onClick={() => open(part)}
                    >
                      <span className="part-title">
                        {part.title}
                        {part.current && <small>Сейчас открыто</small>}
                      </span>
                      <span className="part-year">{part.year}</span>
                      {part.rating && (
                        <strong className="part-rating">{part.rating}</strong>
                      )}
                    </button>
                  ))}
                </div>
              </section>
            )}
            <section className="about" id="about">
              <h2>О картине</h2>
              <p>
                {!expanded && item.description?.length > 320
                  ? item.description.slice(0, 320) + "…"
                  : item.description || "Описание пока недоступно."}
              </p>
              {item.description?.length > 320 && (
                <button
                  className="text-button"
                  aria-expanded={expanded}
                  onClick={() => setExpanded(!expanded)}
                >
                  {expanded ? "Свернуть" : "Читать полностью"}
                </button>
              )}
              <dl>
                {item.metadata
                  .filter((m) => m.label !== "Рейтинги")
                  .map((m) => (
                    <div key={m.label}>
                      <dt>{m.label}</dt>
                      <dd>{m.value}</dd>
                    </div>
                  ))}
              </dl>
              <a
                className="source-link"
                href={"https://rezka.fi" + item.path}
                target="_blank"
                rel="noreferrer"
              >
                <ExternalLink size={16} /> Открыть на Rezka
              </a>
            </section>
            {!!item.comments?.length && (
              <section className="comments">
                <h2>Отзывы</h2>
                {item.comments.map((c, i) => (
                  <article key={i}>
                    <strong>{c.author || "Зритель"}</strong>
                    <p>{c.text}</p>
                  </article>
                ))}
              </section>
            )}
            {!!item.related?.length && (
              <section className="section related" id="related">
                <Rail title="Похожие">
                  {item.related.map((c) => (
                    <Card
                      key={c.id}
                      item={c}
                      open={open}
                      favorite={favorite}
                      saved={favorites.some((f) => f.id === c.id)}
                    />
                  ))}
                </Rail>
              </section>
            )}
          </>
        )}
      </section>
    </div>
  );
}
