import React from 'react';
import { Sun, Moon } from 'lucide-react';
import { useTheme } from '../context/ThemeContext';

interface ThemeToggleProps {
  className?: string;
  showLabels?: boolean;
}

export const ThemeToggle: React.FC<ThemeToggleProps> = ({
  className = '',
  showLabels = false,
}) => {
  const { theme, setThemePreference } = useTheme();
  const isDark = theme === 'dark';

  const handleToggle = () => {
    // Toggles between light and dark modes
    const nextTheme = isDark ? 'light' : 'dark';
    setThemePreference(nextTheme);
  };

  return (
    <button
      type="button"
      onClick={handleToggle}
      aria-label={isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
      title={isDark ? 'Dark Mode (Click to switch to Light Mode)' : 'Light Mode (Click to switch to Dark Mode)'}
      className={`inline-flex items-center justify-center gap-2 px-2.5 py-2 rounded-xl bg-surface hover:bg-surface-hover border border-surface-border text-foreground transition-all cursor-pointer select-none shadow-xs hover:border-brand-500/40 group active:scale-95 ${className}`}
    >
      <div className="relative flex items-center justify-center">
        {isDark ? (
          <Moon className="w-4 h-4 text-brand-400 group-hover:rotate-12 transition-transform duration-300" />
        ) : (
          <Sun className="w-4 h-4 text-amber-500 group-hover:rotate-45 transition-transform duration-300" />
        )}
      </div>

      {showLabels && (
        <span className="text-xs font-bold tracking-wide">
          {isDark ? 'Dark Mode' : 'Light Mode'}
        </span>
      )}
    </button>
  );
};
