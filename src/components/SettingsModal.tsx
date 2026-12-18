import { useRef, useState } from 'react';
import {
  Check,
  Download,
  HardDriveDownload,
  Moon,
  Settings,
  Sparkles,
  Sun,
  Upload,
  X,
} from 'lucide-react';
import type { AppSettings, ThemeMode } from '../types';
import { parseAndValidateBackup, type BizPilotBackupPayload } from '../utils/storage';

interface SettingsModalProps {
  isOpen: boolean;
  settings: AppSettings;
  onUpdateSettings: (next: AppSettings) => void;
  onDownloadBackup: () => void;
  onRestoreBackup: (backup: BizPilotBackupPayload) => void;
  onClose: () => void;
}

export function SettingsModal({
  isOpen,
  settings,
  onUpdateSettings,
  onDownloadBackup,
  onRestoreBackup,
  onClose,
}: SettingsModalProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [backupNotice, setBackupNotice] = useState<string | null>(null);
  const [backupError, setBackupError] = useState<string | null>(null);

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

  const handleRestoreFileChange = (file: File | null | undefined) => {
    if (!file) return;
    setBackupError(null);
    setBackupNotice(null);

    const reader = new FileReader();
    reader.onload = () => {
      try {
        const payload = parseAndValidateBackup(String(reader.result || ''));
        onRestoreBackup(payload);
        setBackupNotice(
          'Backup restored! All business profiles, vault items, drafts, and plan status are loaded.'
        );
      } catch (err) {
        setBackupError(
          err instanceof Error ? err.message : 'Unable to read that backup file.'
        );
      } finally {
        if (fileInputRef.current) fileInputRef.current.value = '';
      }
    };
    reader.onerror = () => setBackupError('Could not read the selected backup file.');
    reader.readAsText(file);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="settings-modal-title"
      className="fixed inset-0 z-[60] flex items-center justify-center p-2.5 sm:p-4 bg-slate-950/60 backdrop-blur-sm animate-enter"
    >
      <div className="glass-card rounded-2xl w-[95vw] sm:w-full max-w-md max-h-[90vh] overflow-y-auto">
        <div className="px-4 sm:px-6 py-4 border-b border-slate-200 dark:border-emerald-500/20 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <span className="w-8 h-8 rounded-lg bg-emerald-500/15 border border-emerald-500/30 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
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
                Auto-saved locally on every change
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close settings"
            className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center -mr-1.5 text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white rounded-lg transition-all duration-200 ease-out cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-4 sm:p-6 space-y-6">
          {/* Theme Switcher */}
          <div className="space-y-2.5">
            <span className="block text-xs font-semibold text-slate-800 dark:text-slate-200">
              Appearance Theme
            </span>
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setTheme('dark')}
                className={`min-h-[44px] p-3.5 rounded-xl border text-left transition-all duration-200 ease-out cursor-pointer ${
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
                className={`min-h-[44px] p-3.5 rounded-xl border text-left transition-all duration-200 ease-out cursor-pointer ${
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
          <div className="pt-4 border-t border-slate-200 dark:border-slate-800/80 flex items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="flex items-center gap-1.5 text-sm font-semibold text-slate-900 dark:text-slate-50">
                <Sparkles className="w-4 h-4 text-emerald-500 dark:text-emerald-400" />
                <span>Liquid Cursor Contrail</span>
              </div>
              <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                Responsive liquid ribbon across desktop mouse &amp; mobile touch, automatically tuned to your theme.
              </p>
            </div>

            <button
              type="button"
              role="switch"
              aria-checked={settings.cursorContrailEnabled}
              aria-label="Toggle liquid cursor contrail"
              onClick={toggleContrail}
              className="min-h-[44px] min-w-[44px] inline-flex items-center justify-end shrink-0 cursor-pointer"
            >
              <span
                className={`relative inline-flex h-6 w-11 items-center rounded-full transition-all duration-200 ease-out ${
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
              </span>
            </button>
          </div>

          {/* 1-Click Backup & Restore */}
          <div className="pt-4 border-t border-slate-200 dark:border-slate-800/80 space-y-3">
            <div className="space-y-1">
              <div className="flex items-center gap-1.5 text-sm font-semibold text-slate-900 dark:text-slate-50">
                <HardDriveDownload className="w-4 h-4 text-emerald-500 dark:text-emerald-400" />
                <span>Backup &amp; Transfer Data</span>
              </div>
              <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                Export all business profiles, Saved Vault items, drafts, and BizPilot Plus status to move between devices anytime.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => {
                  setBackupError(null);
                  onDownloadBackup();
                  setBackupNotice('Backup file (.json) downloaded.');
                }}
                className="min-h-[44px] inline-flex items-center justify-center gap-1.5 px-3 py-2.5 text-xs font-semibold text-slate-950 bg-emerald-400 hover:bg-emerald-300 rounded-lg transition-all duration-200 ease-out cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                Download Backup File (.json)
              </button>

              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="min-h-[44px] inline-flex items-center justify-center gap-1.5 px-3 py-2.5 text-xs font-semibold text-slate-800 dark:text-slate-100 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800/80 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 rounded-lg transition-all duration-200 ease-out cursor-pointer"
              >
                <Upload className="w-3.5 h-3.5" />
                Restore From Backup
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept=".json,application/json"
                onChange={(e) => handleRestoreFileChange(e.target.files?.[0])}
                className="hidden"
              />
            </div>

            {backupNotice && (
              <div className="flex items-start gap-2 text-xs text-emerald-700 dark:text-emerald-300 bg-emerald-500/10 border border-emerald-500/30 rounded-lg px-3 py-2">
                <Check className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                <span>{backupNotice}</span>
              </div>
            )}

            {backupError && (
              <div
                role="alert"
                className="text-xs text-red-700 dark:text-red-300 bg-red-50 dark:bg-red-950/60 border border-red-200 dark:border-red-500/40 rounded-lg px-3 py-2"
              >
                {backupError}
              </div>
            )}
          </div>
        </div>

        <div className="px-4 sm:px-6 py-3.5 bg-slate-50/80 dark:bg-slate-900/50 border-t border-slate-200 dark:border-slate-800/80 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="w-full sm:w-auto min-h-[44px] px-5 py-2 text-xs font-semibold text-slate-950 bg-emerald-400 hover:bg-emerald-300 rounded-lg transition-all duration-200 ease-out cursor-pointer"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
