import React from "react";
import { Download, Bookmark, Clock3 } from "lucide-react";
import { Card, Empty } from "../components/catalog/Card";
export function Library({
  tab,
  favorites,
  history,
  session,
  importing,
  online,
  importHistory,
  legacyAvailable,
  claimLegacy,
  open,
  favorite,
  navigate,
}) {
  return (
    <section>
      <h1>Моё</h1>
      <div className="segmented">
        <button
          aria-pressed={tab === "saved"}
          onClick={() => navigate("saved")}
        >
          Закладки · {favorites.length}
        </button>
        <button
          aria-pressed={tab === "history"}
          onClick={() => navigate("history")}
        >
          История
        </button>
      </div>
      {tab === "history" && session?.authenticated && (
        <div className="history-import">
          <button
            className="secondary"
            disabled={importing || !online}
            onClick={importHistory}
          >
            <Download size={17} />
            {importing ? "Импортируем историю…" : "Импортировать из Rezka"}
          </button>
          <p className="muted">
            Из раздела «Досмотреть». Просмотры в Pocket сохраняются.
          </p>
        </div>
      )}
      {legacyAvailable && (
        <div className="legacy-library">
          <p>
            В этом браузере есть библиотека прежней версии. Перенеси её, если
            это твои просмотры и закладки.
          </p>
          <button className="text-button" onClick={claimLegacy}>
            Перенести в этот аккаунт
          </button>
        </div>
      )}
      {(tab === "saved" ? favorites : history).length ? (
        <div className="grid">
          {(tab === "saved" ? favorites : history).map((c) => (
            <Card
              key={c.id}
              item={c}
              open={open}
              favorite={favorite}
              saved={favorites.some((f) => f.id === c.id)}
              progress={tab === "history" ? c : null}
            />
          ))}
        </div>
      ) : (
        <Empty
          onBrowse={() => navigate("catalog")}
          icon={tab === "saved" ? Bookmark : Clock3}
          title={
            tab === "saved"
              ? "Здесь будут твои находки"
              : "История начинается с первого кадра"
          }
          text={
            tab === "saved"
              ? "Нажми на плюс у фильма или сериала."
              : "Начни смотреть — мы запомним, где ты остановился."
          }
        />
      )}
    </section>
  );
}
