import { Moon, Settings, Sparkles, Sun, X } from 'lucide-react';
import type { AppSettings, ThemeMode } from '../types';

interface SettingsModalProps {
  isOpen: boolean;
  settings: AppSettings;
  onUpdateSettings: (next: AppSettings) => void;
  onClose: () => void;
}

export function SettingsModal({
  isOpen,
  settings,
  onUpdateSettings,
  onClose,
}: SettingsModalProps) {
  if (!isOpen) return null;

  const setTheme = (theme: ThemeMode) => {
    onUpdateSettings({ ...settings, theme });
  };

  const toggleContrail = () => {
    onUpdateSettings({
      ...settings,
      cursorContrailEnabled: !settings.cursorContrailEnabled,
    });
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="settings-modal-title"
      className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-sm animate-enter"
    >
      <div className="glass-card rounded-2xl max-w-md w-full overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 dark:border-emerald-500/20 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <span className="w-8 h-8 rounded-lg bg-emerald-500/15 border border-emerald-500/30 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
              <Settings className="w-4 h-4" />
            </span>
            <div>
              <h2
                id="settings-modal-title"
                className="text-base font-bold text-slate-900 dark:text-slate-50"
              >
                Workspace Settings
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Preferences saved automatically in this browser
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close settings"
            className="p-1.5 text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white rounded-lg transition-all duration-200 ease-out cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-6">
          {/* Theme Switcher */}
          <div className="space-y-2.5">
            <span className="block text-xs font-semibold text-slate-800 dark:text-slate-200">
              Appearance Theme
            </span>
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setTheme('dark')}
                className={`p-3.5 rounded-xl border text-left transition-all duration-200 ease-out cursor-pointer ${
                  settings.theme === 'dark'
                    ? 'border-emerald-500 bg-emerald-500/10 ring-2 ring-emerald-500/25'
                    : 'border-slate-200 dark:border-slate-700/80 hover:border-emerald-400/60'
                }`}
              >
                <div className="flex items-center justify-between mb-2">
                  <span className="w-7 h-7 rounded-lg bg-[#040b18] border border-emerald-400/40 text-emerald-400 flex items-center justify-center">
                    <Moon className="w-3.5 h-3.5" />
                  </span>
                  {settings.theme === 'dark' && (
                    <span className="text-[11px] font-semibold text-emerald-600 dark:text-emerald-400">
                      Active
                    </span>
                  )}
                </div>
                <div className="text-sm font-semibold text-slate-900 dark:text-slate-50">
                  Midnight Dark
                </div>
                <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Deep #040b18 + emerald glow
                </div>
              </button>

              <button
                type="button"
                onClick={() => setTheme('light')}
                className={`p-3.5 rounded-xl border text-left transition-all duration-200 ease-out cursor-pointer ${
                  settings.theme === 'light'
                    ? 'border-emerald-500 bg-emerald-500/10 ring-2 ring-emerald-500/25'
                    : 'border-slate-200 dark:border-slate-700/80 hover:border-emerald-400/60'
                }`}
              >
                <div className="flex items-center justify-between mb-2">
                  <span className="w-7 h-7 rounded-lg bg-white border border-slate-200 text-emerald-600 flex items-center justify-center shadow-xs">
                    <Sun className="w-3.5 h-3.5" />
                  </span>
                  {settings.theme === 'light' && (
                    <span className="text-[11px] font-semibold text-emerald-600 dark:text-emerald-400">
                      Active
                    </span>
                  )}
                </div>
                <div className="text-sm font-semibold text-slate-900 dark:text-slate-50">
                  Crisp Bright
                </div>
                <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Daylight #f8fafc + navy text
                </div>
              </button>
            </div>
          </div>

          {/* Liquid Cursor Contrail Switch */}
          <div className="pt-4 border-t border-slate-200 dark:border-slate-800/80 flex items-start justify-between gap-4">
            <div className="space-y-1">
              <div className="flex items-center gap-1.5 text-sm font-semibold text-slate-900 dark:text-slate-50">
                <Sparkles className="w-4 h-4 text-emerald-500 dark:text-emerald-400" />
                <span>Liquid Cursor Contrail</span>
              </div>
              <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                Responsive liquid ribbon across desktop mouse & mobile touch, automatically tuned to your theme.
              </p>
            </div>

            <button
              type="button"
              role="switch"
              aria-checked={settings.cursorContrailEnabled}
              aria-label="Toggle liquid cursor contrail"
              onClick={toggleContrail}
              className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-all duration-200 ease-out cursor-pointer ${
                settings.cursorContrailEnabled
                  ? 'bg-emerald-500'
                  : 'bg-slate-300 dark:bg-slate-700'
              }`}
            >
              <span
                className={`inline-block h-4 w-4 transform rounded-full bg-white shadow-xs transition-transform duration-200 ease-out ${
                  settings.cursorContrailEnabled ? 'translate-x-6' : 'translate-x-1'
                }`}
              />
            </button>
          </div>
        </div>

        <div className="px-6 py-3.5 bg-slate-50/80 dark:bg-slate-900/50 border-t border-slate-200 dark:border-slate-800/80 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-xs font-semibold text-slate-950 bg-emerald-400 hover:bg-emerald-300 rounded-lg transition-all duration-200 ease-out cursor-pointer"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
