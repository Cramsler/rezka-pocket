import React, { useEffect, useRef, useState } from "react";
import { playbackSpeed, selectStream } from "../../playback";
export function Video({
  videoRef: video,
  continuePlayback = false,
  speed,
  onSpeedChange,
  streams,
  quality,
  subtitle,
  resume,
  onProgress,
  onEnded,
  onError,
}) {
  const rate = useRef(speed),
    [fallback, setFallback] = useState({ quality, index: 0 }),
    position = useRef(resume?.time || 0),
    lastSave = useRef(0),
    hls = useRef(null),
    shouldPlay = useRef(continuePlayback),
    callbacks = useRef({ onProgress, onEnded, onError });
  callbacks.current = { onProgress, onEnded, onError };
  rate.current = speed;
  useEffect(() => {
    if (video.current) {
      video.current.defaultPlaybackRate = speed;
      video.current.playbackRate = speed;
    }
  }, [speed]);
  useEffect(() => {
    const v = video.current;
    if (!v) return;
    function onFullscreenKey(event) {
      // The detail view owns this video, so don't depend on the browser's
      // focus landing on the <video> element after a fullscreen transition.
      const active =
        v.readyState > 0 ||
        document.fullscreenElement === v ||
        v.webkitDisplayingFullscreen;
      const target = event.target;
      if (
        !active ||
        event.defaultPrevented ||
        event.altKey ||
        event.ctrlKey ||
        event.metaKey ||
        (target instanceof HTMLElement &&
          target.closest(
            "button, a, input, textarea, select, [contenteditable='true']",
          ))
      )
        return;
      const key = event.key.toLowerCase();
      if (key === " " || key === "k") {
        event.preventDefault();
        if (v.paused) v.play().catch(() => {});
        else v.pause();
      } else if (
        key === "arrowleft" ||
        key === "arrowright" ||
        key === "j" ||
        key === "l"
      ) {
        event.preventDefault();
        const offset =
          key === "arrowleft"
            ? -5
            : key === "arrowright"
              ? 5
              : key === "j"
                ? -10
                : 10;
        v.currentTime = Math.max(
          0,
          Math.min(v.duration || Infinity, v.currentTime + offset),
        );
      } else if (key === "m") {
        event.preventDefault();
        v.muted = !v.muted;
      }
    }
    document.addEventListener("keydown", onFullscreenKey, true);
    return () => document.removeEventListener("keydown", onFullscreenKey, true);
  }, []);
  const selected = selectStream(streams, quality),
    backup = fallback.quality === quality ? fallback.index : 0,
    url = selected?.urls[backup] || selected?.urls[0];
  useEffect(() => {
    let cancelled = false;
    const v = video.current;
    if (!url) return;
    let started = false;
    function limitBuffering() {
      if (v.paused && !v.seeking && !shouldPlay.current)
        hls.current?.pauseBuffering();
    }
    function resumeBuffering() {
      hls.current?.resumeBuffering();
    }
    function onPlaying() {
      started = true;
    }
    function save() {
      if (started && v.currentTime > 0 && Number.isFinite(v.duration))
        callbacks.current.onProgress({
          time: v.currentTime,
          duration: v.duration,
        });
    }
    function ready() {
      v.playbackRate = rate.current;
      if (position.current > 0 && position.current < v.duration - 5)
        v.currentTime = position.current;
      if (shouldPlay.current) v.play().catch(() => {});
    }
    function time() {
      position.current = v.currentTime;
      if (Date.now() - lastSave.current > 5000) {
        save();
        lastSave.current = Date.now();
      }
    }
    function failure() {
      if (selected.urls.length > backup + 1) {
        setFallback({ quality, index: backup + 1 });
      } else
        callbacks.current.onError(
          "Не удалось воспроизвести поток. Попробуй другую озвучку или качество.",
        );
    }
    v.addEventListener("playing", onPlaying);
    v.addEventListener("loadedmetadata", ready);
    v.addEventListener("timeupdate", time);
    v.addEventListener("pause", save);
    v.addEventListener("error", failure);
    function ended() {
      callbacks.current.onEnded();
    }
    v.addEventListener("ended", ended);
    window.addEventListener("pagehide", save);
    if (
      v.canPlayType("application/vnd.apple.mpegurl") ||
      !url.includes(".m3u8")
    )
      v.src = url;
    else
      import("hls.js")
        .then(({ default: Hls }) => {
          if (cancelled) return;
          if (!Hls.isSupported()) {
            failure();
            return;
          }
          const player = new Hls();
          hls.current = player;
          // Prepare the paused frame, then wait for playback or a seek.
          v.addEventListener("loadeddata", limitBuffering);
          v.addEventListener("seeked", limitBuffering);
          v.addEventListener("play", resumeBuffering);
          v.addEventListener("seeking", resumeBuffering);
          player.loadSource(url);
          player.attachMedia(v);
          player.on(Hls.Events.ERROR, (_, d) => {
            if (d.fatal) failure();
          });
        })
        .catch(() => {
          if (!cancelled) failure();
        });
    return () => {
      cancelled = true;
      shouldPlay.current = !v.paused;
      save();
      window.removeEventListener("pagehide", save);
      v.removeEventListener("loadeddata", limitBuffering);
      v.removeEventListener("seeked", limitBuffering);
      v.removeEventListener("play", resumeBuffering);
      v.removeEventListener("seeking", resumeBuffering);
      v.removeEventListener("playing", onPlaying);
      v.removeEventListener("loadedmetadata", ready);
      v.removeEventListener("timeupdate", time);
      v.removeEventListener("pause", save);
      v.removeEventListener("error", failure);
      v.removeEventListener("ended", ended);
      hls.current?.destroy();
      hls.current = null;
      v.removeAttribute("src");
      v.load();
    };
  }, [url]);
  const subtitles =
    typeof subtitle === "string"
      ? [...subtitle.matchAll(/\[([^\]]+)\](https:\/\/[^,]+)(?:,|$)/g)].filter(
          (m) => /\.vtt(?:\?|$)/.test(m[2]),
        )
      : [];
  return (
    <>
      <video
        ref={video}
        onRateChange={(e) => {
          const value = playbackSpeed(e.currentTarget.playbackRate);
          if (e.currentTarget.readyState > 0 && value !== speed)
            onSpeedChange(value);
        }}
        controls
        preload="metadata"
        playsInline
        crossOrigin="anonymous"
        aria-label="Видеоплеер"
      >
        {subtitles.map((m, i) => (
          <track
            key={m[2]}
            kind="subtitles"
            src={m[2]}
            label={m[1]}
            srcLang={/^рус/i.test(m[1]) ? "ru" : `und`}
          />
        ))}
      </video>
    </>
  );
}
