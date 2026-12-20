import React, { useState } from "react";
import { Play } from "lucide-react";
import { Poster } from "../components/catalog/Card";
import { snapshot } from "../snapshot";
import { api } from "../services/api";
export function Login({ onLogin, onPreview }) {
  const [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  return (
    <main className="login">
      <div className="login-art" aria-hidden="true">
        {snapshot.slice(0, 9).map((item) => (
          <Poster key={item.id} item={item} />
        ))}
      </div>
      <section>
        <p className="eyebrow">Rezka Pocket</p>
        <h1>Вечер кино</h1>
        <p className="muted">
          Войди с аккаунтом Rezka, чтобы смотреть фильмы и продолжать с места
          остановки.
        </p>
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            setBusy(true);
            setError("");
            const f = new FormData(e.currentTarget);
            try {
              onLogin(
                await api("login", {
                  email: f.get("email"),
                  password: f.get("password"),
                }),
              );
            } catch (err) {
              setError(err.message);
            } finally {
              setBusy(false);
            }
          }}
        >
          <label>
            Email
            <input
              name="email"
              type="email"
              autoComplete="username"
              required
              placeholder="you@example.com"
            />
          </label>
          <label>
            Пароль
            <input
              name="password"
              type="password"
              autoComplete="current-password"
              required
              placeholder="Пароль от Rezka"
            />
          </label>
          {error && (
            <p role="alert" className="form-error">
              {error}
            </p>
          )}
          <button className="primary" disabled={busy}>
            {busy ? "Подключаемся…" : "Войти и смотреть"}
            <Play size={17} fill="currentColor" />
          </button>
        </form>
        <button className="text-button preview-button" onClick={onPreview}>
          Открыть демо
        </button>
        <p className="footnote">
          Вход выполняется на rezka.fi через сервер приложения.
          <br />
          Приложение не сохраняет пароль.
        </p>
      </section>
    </main>
  );
}
