import { MoonIcon, SunIcon } from './icons.jsx';

export default function ThemeToggle({ theme, onToggle }) {
  const isDark = theme === 'dark';
  const label = isDark ? 'Switch to light mode' : 'Switch to dark mode';

  return (
    <button
      type="button"
      className="btn btn-secondary theme-toggle"
      aria-label={label}
      aria-pressed={isDark}
      onClick={onToggle}
      title={label}
    >
      <span className="theme-toggle-icons" aria-hidden="true">
        <SunIcon className={`theme-icon theme-icon-sun ${isDark ? 'is-visible' : 'is-hidden'}`} />
        <MoonIcon className={`theme-icon theme-icon-moon ${!isDark ? 'is-visible' : 'is-hidden'}`} />
      </span>
      <span className="theme-toggle-text">{isDark ? 'Light' : 'Dark'}</span>
    </button>
  );
}
