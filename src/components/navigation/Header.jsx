import React from "react";
import {
  House,
  Search,
  LayoutGrid,
  Bookmark,
  Sun,
  Moon,
  UserRound,
  Play,
} from "lucide-react";
const tabs = [
  ["home", "Главная", House],
  ["catalog", "Каталог", LayoutGrid],
  ["search", "Поиск", Search],
  ["saved", "Моё", Bookmark],
];

export function Header({
  active,
  tab,
  navigate,
  theme,
  setTheme,
  preview,
  onLogin,
}) {
  const dark = theme === "dark";
  return (
    <header className="topbar">
      <button
        className="brand"
        onClick={() => navigate("home")}
        aria-label="Rezka Pocket — на главную"
      >
        <span>
          <Play size={16} fill="currentColor" />
        </span>
        rezka <em>pocket</em>
      </button>
      {active && (
        <nav className="bottom-nav" aria-label="Основная навигация">
          {tabs.map(([key, label, Icon]) => (
            <button
              key={key}
              aria-current={
                (tab === "history" ? "saved" : tab) === key ? "page" : undefined
              }
              onClick={() => navigate(key)}
            >
              <Icon size={20} />
              {label}
            </button>
          ))}
        </nav>
      )}
      <div className="actions">
        {preview && (
          <button
            className="demo"
            title="Демо · Снимок каталога от 27 ноября 2026"
            onClick={onLogin}
          >
            Демо · Войти
          </button>
        )}
        <button
          className="icon-button"
          aria-label={dark ? "Включить светлую тему" : "Включить тёмную тему"}
          onClick={() => setTheme(dark ? "light" : "dark")}
        >
          {dark ? <Sun size={20} /> : <Moon size={20} />}
        </button>
        {active && (
          <button
            className="icon-button"
            aria-label="Профиль"
            aria-current={tab === "profile" ? "page" : undefined}
            onClick={() => navigate("profile")}
          >
            <UserRound size={20} />
          </button>
        )}
      </div>
    </header>
  );
}
