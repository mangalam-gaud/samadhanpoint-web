import { useMemo } from 'react';
import { useTheme } from '../context/ThemeContext';

export function useModalTheme() {
  const { theme } = useTheme();

  return useMemo(() => ({
    // Crisp institutional backdrop
    overlay: "fixed inset-0 z-[9999] flex items-center justify-center bg-[#0c0a09]/65 backdrop-blur-[2px] p-4 animate-fade-in",

    // Unified single-elevation architectural modal surface
    container: "bg-surface border border-surface-border text-foreground rounded-xl shadow-xl relative overflow-hidden transition-colors duration-150",

    // Header & Typography
    header: "flex items-center space-x-2 font-display font-semibold text-lg text-foreground border-b border-surface-border pb-3 mb-4",
    textPrimary: "text-foreground font-medium",
    textSecondary: "text-muted-foreground text-sm",

    // UI Elements
    closeButton: "absolute top-4 right-4 text-muted-foreground hover:text-foreground p-1.5 rounded-lg hover:bg-surface-hover transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-600 dark:focus-visible:ring-brand-400",
    divider: "border-b border-surface-border",

    currentTheme: theme
  }), [theme]);
}
