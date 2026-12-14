import React from 'react';
import { Download, Pause, Play, RotateCcw } from 'lucide-react';
import { Language, Translations } from '../i18n/translations';

interface TopTelemetryRibbonProps {
  isPlaying: boolean;
  onTogglePlay: () => void;
  onResetTrail: () => void;
  onExportCsv: () => void;
  reachable: boolean;
  solverLabel: string;
  language: Language;
  onLanguageChange: (lang: Language) => void;
  t: Translations['topBar'];
}

export const TopTelemetryRibbon: React.FC<TopTelemetryRibbonProps> = ({
  isPlaying,
  onTogglePlay,
  onResetTrail,
  onExportCsv,
  reachable,
  solverLabel,
  language,
  onLanguageChange,
  t,
}) => {
  return (
    <header className="h-12 px-4 border-b border-slate-200 bg-white flex items-center justify-between gap-4 shrink-0">
      {/* Left: Bean Electronics Labs Logo & Simulator Title */}
      <div className="flex items-center gap-3 min-w-0">
        <img
          src="/assets/aistudio/bean_ee501aef.png"
          alt="Bean Electronics Labs"
          referrerPolicy="no-referrer"
          className="h-7 w-auto object-contain shrink-0"
        />
        <span className="h-5 w-px bg-slate-200 shrink-0 hidden sm:inline-block" aria-hidden="true" />
        <h1 className="text-sm font-bold tracking-tight text-slate-900 truncate">
          Bean Electronics Labs : 3 DOF Kinematics Robot Arm Simulator
        </h1>
      </div>

      {/* Right: Reachability status, Language Switcher & Simulation Controls */}
      <div className="flex items-center gap-2 shrink-0">
        <span
          className={`hidden sm:inline-flex items-center gap-1.5 text-xs font-medium mr-1 whitespace-nowrap shrink-0 ${
            reachable ? 'text-emerald-700' : 'text-amber-700'
          }`}
        >
          <span aria-hidden="true">{reachable ? '●' : '▲'}</span>
          <span>{reachable ? t.inReach : t.workspaceLimit}</span>
        </span>

        <span className="hidden xl:inline text-[11px] font-mono text-slate-500 mr-1 whitespace-nowrap shrink-0">
          {solverLabel}
        </span>

        <div
          role="group"
          aria-label="Language"
          className="inline-flex items-center p-0.5 bg-slate-100 border border-slate-200 rounded-md shrink-0"
        >
          <button
            type="button"
            onClick={() => onLanguageChange('id')}
            className={`px-2 py-1 text-[11px] font-semibold rounded whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
              language === 'id'
                ? 'bg-white text-slate-900 shadow-2xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            ID
          </button>
          <button
            type="button"
            onClick={() => onLanguageChange('en')}
            className={`px-2 py-1 text-[11px] font-semibold rounded whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
              language === 'en'
                ? 'bg-white text-slate-900 shadow-2xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            EN
          </button>
        </div>

        <button
          type="button"
          onClick={onTogglePlay}
          className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
            isPlaying
              ? 'bg-slate-900 text-white hover:bg-slate-800'
              : 'bg-blue-600 text-white hover:bg-blue-700'
          }`}
        >
          {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
          <span>{isPlaying ? t.pause : t.play}</span>
        </button>

        <button
          type="button"
          onClick={onResetTrail}
          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-md hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">{t.reset}</span>
        </button>

        <button
          type="button"
          onClick={onExportCsv}
          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-md hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Download className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">{t.exportCsv}</span>
        </button>
      </div>
    </header>
  );
};
