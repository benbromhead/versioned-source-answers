import { Lock, AlertTriangle, CheckCircle2, Package, GitCompare } from 'lucide-react';
import { LIVE_RUN_DATE, LOCKFILE } from '../data/fixtures';
import type { DatasetMode } from '../types/versioned';

interface HeaderProps {
  activeSection: 'explorer' | 'diff';
  onJump: (section: 'explorer' | 'diff') => void;
  datasetMode: DatasetMode;
  onChangeDatasetMode: (mode: DatasetMode) => void;
}

export function Header({
  activeSection,
  onJump,
  datasetMode,
  onChangeDatasetMode,
}: HeaderProps) {
  const isLive = datasetMode === 'live';

  return (
    <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur">
      <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-3 px-5 py-2.5">
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-slate-900 text-white shadow-xs">
            <Lock className="h-4 w-4" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-base font-semibold tracking-tight text-slate-900">
                versioned-source-answers
              </h1>
              <span className="hidden rounded border border-slate-200 bg-slate-100 px-1.5 py-0.5 font-mono text-[11px] font-medium text-slate-600 sm:inline-block">
                v1 lockfile
              </span>
            </div>
            <p className="text-xs text-slate-500">
              Answer Library Questions from Your Project&apos;s Exact Lockfile Version (v1.x vs v2.x)
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {/* Dataset Toggle: Live osp-gen1 (default) | Synthetic Fixture */}
          <div
            role="group"
            aria-label="Dataset mode"
            className="inline-flex items-center rounded-lg border border-slate-200 bg-slate-100/90 p-0.5 text-xs font-medium"
          >
            <button
              type="button"
              onClick={() => onChangeDatasetMode('live')}
              className={`rounded-md px-2.5 py-1 transition ${
                isLive
                  ? 'bg-emerald-700 text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Live osp-gen1 ({LIVE_RUN_DATE})
            </button>
            <button
              type="button"
              onClick={() => onChangeDatasetMode('fixture')}
              className={`rounded-md px-2.5 py-1 transition ${
                !isLive
                  ? 'bg-amber-600 text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Synthetic Fixture
            </button>
          </div>

          {/* Prominent Honest Badge */}
          {isLive ? (
            <div
              className="inline-flex items-center gap-1.5 rounded-full border border-emerald-300 bg-emerald-50 px-3 py-1 text-xs font-semibold tracking-wide text-emerald-900 shadow-2xs"
              role="status"
            >
              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
              <span>LIVE RUN · osp-gen1 · {LIVE_RUN_DATE}</span>
            </div>
          ) : (
            <div
              className="inline-flex items-center gap-1.5 rounded-full border border-amber-300 bg-amber-50 px-3 py-1 text-xs font-semibold tracking-wide text-amber-900 shadow-2xs"
              role="status"
            >
              <AlertTriangle className="h-3.5 w-3.5 text-amber-600" />
              <span>SYNTHETIC FIXTURE REPLAY · LIVE NOT RUN</span>
            </div>
          )}

          <div className="hidden items-center gap-1.5 rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 font-mono text-[11px] text-slate-600 2xl:flex">
            <Package className="h-3.5 w-3.5 text-slate-400" />
            <span className="text-slate-800">{LOCKFILE.project}</span>
            <span className="text-slate-300">·</span>
            <span>deps.lock.json</span>
          </div>

          <nav className="flex items-center rounded-lg border border-slate-200 bg-slate-100/80 p-0.5 text-xs font-medium">
            <button
              type="button"
              onClick={() => onJump('explorer')}
              className={`rounded-md px-2.5 py-1 transition ${
                activeSection === 'explorer'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Lockfile &amp; Charts
            </button>
            <button
              type="button"
              onClick={() => onJump('diff')}
              className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 transition ${
                activeSection === 'diff'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <GitCompare className="h-3 w-3" />
              Version Diff Viewer
            </button>
          </nav>
        </div>
      </div>
    </header>
  );
}
