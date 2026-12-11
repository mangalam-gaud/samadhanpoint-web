import React, { useEffect } from 'react';
import { Keyboard, X, Command, Zap } from 'lucide-react';

interface GlobalKeyboardShortcutsModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const GlobalKeyboardShortcutsModal: React.FC<GlobalKeyboardShortcutsModalProps> = ({
  isOpen,
  onClose,
}) => {
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isOpen) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const shortcutGroups = [
    {
      title: 'Command & Search',
      shortcuts: [
        { keys: ['Cmd / Ctrl', 'K'], label: 'Open Global Command & Search Palette' },
        { keys: ['Alt', 'A'], label: 'Toggle AI Municipal Assistant' },
        { keys: ['?'], label: 'Toggle Keyboard Shortcuts Modal' },
        { keys: ['ESC'], label: 'Close Active Dialog / Modal / Drawer' },
      ],
    },
    {
      title: 'Actions & Utilities',
      shortcuts: [
        { keys: ['Tab'], label: 'Next Focusable Input / Control' },
        { keys: ['Shift', 'Tab'], label: 'Previous Focusable Input / Control' },
        { keys: ['Alt', 'R'], label: 'Refresh Grievance Data from Server' },
        { keys: ['Alt', 'E'], label: 'Export Report CSV' },
      ],
    },
  ];

  return (
    <div
      className="fixed inset-0 z-50 bg-surface/80 backdrop-blur-md flex items-center justify-center p-4 animate-in fade-in duration-200"
      onClick={onClose}
    >
      <div
        className="w-full max-w-xl bg-surface text-foreground rounded-xl border border-slate-700 shadow-lg p-6 md:p-8 space-y-6"
        onClick={e => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-surface-border pb-4">
          <div className="flex items-center gap-3">
            <div className="p-2.5 bg-yellow-600/20 text-yellow-600 rounded-2xl border border-yellow-500/30">
              <Keyboard className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg font-black text-foreground">Keyboard Shortcuts Palette</h2>
              <p className="text-xs text-foreground/70">Power navigation shortcuts for rapid municipal triage</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-xl text-foreground/70 hover:text-foreground hover:bg-surface-hover transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="space-y-6 max-h-[60vh] overflow-y-auto pr-1">
          {shortcutGroups.map((group, idx) => (
            <div key={idx} className="space-y-3">
              <h3 className="text-xs font-bold uppercase tracking-wider text-yellow-600">{group.title}</h3>
              <div className="space-y-2">
                {group.shortcuts.map((sc, scIdx) => (
                  <div
                    key={scIdx}
                    className="flex items-center justify-between p-2.5 bg-surface-hover/40 rounded-xl border border-surface-border text-xs"
                  >
                    <span className="text-foreground/80 font-medium">{sc.label}</span>
                    <div className="flex items-center gap-1 font-mono">
                      {sc.keys.map((k, kIdx) => (
                        <kbd
                          key={kIdx}
                          className="px-2 py-1 bg-surface-hover border border-slate-700 rounded-lg text-yellow-700 font-bold text-[11px] shadow-xs"
                        >
                          {k}
                        </kbd>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>

        <div className="pt-2 border-t border-surface-border flex items-center justify-between text-xs text-foreground/60">
          <span>SamadhanPoint Executive Portal v1.0</span>
          <span className="flex items-center gap-1 text-teal-600 font-mono text-[11px]">
            <Zap className="w-3.5 h-3.5" /> Keyboard Navigation Active
          </span>
        </div>
      </div>
    </div>
  );
};
