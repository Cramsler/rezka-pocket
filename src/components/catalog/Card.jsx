import React, { useState } from "react";
import { Play, Bookmark, Plus } from "lucide-react";
export function Poster({ item, loading }) {
  const [failed, setFailed] = useState(null);
  if (!item.poster || failed === item.poster) {
    const hue =
      Array.from(item.title || "").reduce((n, ch) => n + ch.codePointAt(0), 0) %
      360;
    return (
      <span
        className="cover cover-fallback"
        aria-hidden="true"
        style={{ "--hue": hue }}
      >
        <strong>{item.title?.slice(0, 1)}</strong>
        <small>{item.meta?.split(",")[0]}</small>
      </span>
    );
  }
  return (
    <img
      className="cover"
      src={item.poster}
      referrerPolicy="no-referrer"
      loading={loading}
      alt=""
      onError={() => setFailed(item.poster)}
    />
  );
}

export function Card({ item, open, favorite, saved, progress }) {
  const parts = item.meta?.split(", ") || [];
  const meta = parts.length >= 3 ? parts[0] + " · " + parts.at(-1) : item.meta;
  return (
    <article className="card">
      <div className="poster">
        <button
          className="poster-open"
          onClick={() => open(item)}
          aria-label={"Открыть " + item.title}
        >
          <Poster item={item} loading="lazy" />
          <span className="poster-play">
            <Play size={24} fill="currentColor" />
          </span>
        </button>
        {item.rating && (
          <span className="card-rating" title="Рейтинг Rezka">
            ★ {item.rating}
          </span>
        )}
        <button
          className={"save-button " + (saved ? "saved" : "")}
          aria-pressed={saved}
          onClick={() => favorite(item)}
          aria-label={
            (saved ? "Убрать из закладок: " : "В закладки: ") + item.title
          }
        >
          {saved ? (
            <Bookmark size={17} fill="currentColor" />
          ) : (
            <Plus size={18} />
          )}
        </button>
        {progress?.duration > 0 && (
          <div
            className="poster-progress"
            style={{
              width: `${Math.min(100, (progress.time / progress.duration) * 100 || 0)}%`,
            }}
          />
        )}
      </div>
      <button className="card-title" onClick={() => open(item)}>
        {item.title}
      </button>
      <p title={item.meta}>{meta || item.badge || "Сохранено в библиотеку"}</p>
    </article>
  );
}
export function Empty({ icon: Icon, title, text, onReset, onBrowse }) {
  return (
    <div className="empty">
      <span>
        <Icon size={28} />
      </span>
      <h2>{title}</h2>
      <p>{text}</p>
      {onBrowse && (
        <button className="primary" onClick={onBrowse}>
          Открыть каталог
        </button>
      )}
      {onReset && (
        <button className="secondary" onClick={onReset}>
          Сбросить поиск и фильтры
        </button>
      )}
    </div>
  );
}
export function Skeleton() {
  return (
    <div
      className="grid skeleton"
      role="status"
      aria-label="Загрузка"
      aria-busy="true"
    >
      {[1, 2, 3, 4, 5, 6].map((n) => (
        <div key={n}>
          <div />
          <span />
        </div>
      ))}
    </div>
  );
}
