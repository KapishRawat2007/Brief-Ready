import { triggerButtonRipple } from '../hooks/ripple.js';
import { MoonIcon, SunIcon } from './icons.jsx';

export default function ThemeToggle({ theme, onToggle }) {
  const isDark = theme === 'dark';
  const label = isDark ? 'Switch to light mode' : 'Switch to dark mode';

  function handleClick(event) {
    triggerButtonRipple(event);
    onToggle(event);
  }

  return (
    <button
      type="button"
      className="btn btn-secondary theme-toggle fx-ripple"
      aria-label={label}
      aria-pressed={isDark}
      onClick={handleClick}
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
