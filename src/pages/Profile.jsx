import React from "react";
import { UserRound, Bookmark, Download, LogOut } from "lucide-react";
import { api } from "../services/api";
export function Profile({
  preview,
  history,
  favorites,
  install,
  setInstall,
  setSession,
  setPreview,
  setToast,
  navigate,
}) {
  return (
    <section className="profile">
      <p className="eyebrow">ТВОЁ ПРОСТРАНСТВО</p>
      <h1>Профиль</h1>
      <p className="muted">Аккаунт, приложение и данные</p>
      <div className="settings-card">
        <UserRound />
        <div>
          <strong>
            {preview ? "Знакомство с приложением" : "Аккаунт Rezka подключён"}
          </strong>
          <p>
            {preview
              ? "Сейчас открыт демокаталог. Войди в аккаунт для просмотра видео."
              : "Твоя сессия хранится на сервере приложения отдельно от других. Пароль не сохраняется."}
          </p>
        </div>
      </div>
      <div className="settings-card">
        <Bookmark />
        <div>
          <strong>Твоя библиотека</strong>
          <p>
            {favorites.length} в закладках · {history.length} в истории.
            Сохраняются на этом устройстве.
          </p>
        </div>
      </div>
      <div className="settings-card">
        <Download />
        <div>
          <strong>Установить приложение</strong>
          <p>
            {install
              ? "Добавь Pocket на главный экран."
              : "Android: меню браузера → «Установить приложение». iPhone: Safari → «Поделиться» → «На экран Домой». Нужен HTTPS."}
          </p>
          {install && (
            <button
              className="primary small"
              onClick={async () => {
                await install.prompt();
                setInstall(null);
              }}
            >
              Установить
            </button>
          )}
        </div>
      </div>
      <button
        className="secondary"
        onClick={() => {
          const blob = new Blob(
            [JSON.stringify({ favorites, history }, null, 2)],
            { type: "application/json" },
          );
          const a = document.createElement("a");
          a.href = URL.createObjectURL(blob);
          a.download = "rezka-pocket-library.json";
          a.click();
          setTimeout(() => URL.revokeObjectURL(a.href), 1000);
        }}
      >
        Скачать библиотеку
      </button>
      <button
        className="secondary"
        onClick={async () => {
          try {
            if (!preview) await api("logout", {});
            setPreview(false);
            setSession({ authenticated: false });
            navigate("home");
          } catch (e) {
            setToast(e.message);
          }
        }}
      >
        <LogOut size={18} /> {preview ? "Выйти из демо" : "Выйти"}
      </button>
      <a className="secondary" href="?concept=cinema">
        Сравнить варианты главной
      </a>
      <p className="footnote">Личный неофициальный клиент rezka.fi</p>
    </section>
  );
}
