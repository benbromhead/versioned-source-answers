import { useState } from 'react';
import { LIVE_RESULTS, LIVE_RUN_DATE, REPLAY_RESULTS } from './data/fixtures';
import { Header } from './components/Header';
import { OspExplainerCard } from './components/OspExplainerCard';
import { MeasuredResultsTable } from './components/MeasuredResultsTable';
import { ArmCharts } from './components/ArmCharts';
import { VersionDiffViewer } from './components/VersionDiffViewer';
import { LockfileSimulator } from './components/LockfileSimulator';
import type { ArmId, DatasetMode } from './types/versioned';

export function App() {
  const [datasetMode, setDatasetMode] = useState<DatasetMode>('live');
  const [arm, setArm] = useState<ArmId>('pinned-docs-and-source');
  const [selectedCaseId, setSelectedCaseId] = useState<string>(
    'case-02-ledgerkit-pagination-param',
  );
  const [activeSection, setActiveSection] = useState<'results' | 'diff' | 'sandbox'>('results');

  const activeResults = datasetMode === 'live' ? LIVE_RESULTS : REPLAY_RESULTS;
  const isLive = datasetMode === 'live';

  const handleSelectCase = (caseId: string, shouldScroll = false) => {
    setSelectedCaseId(caseId);
    if (shouldScroll) {
      setActiveSection('diff');
      document.getElementById('version-diff-viewer')?.scrollIntoView({ behavior: 'smooth' });
    }
  };

  const handleJump = (section: 'results' | 'diff' | 'sandbox') => {
    setActiveSection(section);
    if (section === 'results') {
      document.getElementById('measured-results')?.scrollIntoView({ behavior: 'smooth' });
    } else if (section === 'diff') {
      document.getElementById('version-diff-viewer')?.scrollIntoView({ behavior: 'smooth' });
    } else {
      document.getElementById('lockfile-sandbox')?.scrollIntoView({ behavior: 'smooth' });
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <Header
        activeSection={activeSection}
        onJump={handleJump}
        datasetMode={datasetMode}
        onChangeDatasetMode={setDatasetMode}
      />

      <main className="mx-auto max-w-[1440px] space-y-5 px-5 py-5">
        {/* Top Plain-English Narrative + 3 Approach Cards */}
        <OspExplainerCard
          results={activeResults}
          datasetMode={datasetMode}
          activeArm={arm}
          onSelectArm={setArm}
        />

        {/* Section 1: Real Measured Results */}
        <section id="measured-results" aria-label="Measured results" className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-bold tracking-tight text-slate-900">
                {isLive
                  ? 'Measured Results (osp-gen1 Live Run)'
                  : 'Measured Results (Offline Sample Data)'}
              </h2>
              <p className="text-xs text-slate-500">
                {isLive
                  ? `Real outputs recorded on ${LIVE_RUN_DATE} across 18 live API calls (6 questions × 3 setups).`
                  : 'Deterministic local replay with live API not run (measured tokens and cost are null).'}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 xl:grid-cols-12">
            <div className="xl:col-span-6">
              <MeasuredResultsTable
                arm={arm}
                onChangeArm={setArm}
                selectedCaseId={selectedCaseId}
                onSelectCase={handleSelectCase}
                results={activeResults}
                datasetMode={datasetMode}
              />
            </div>
            <div className="xl:col-span-6">
              <ArmCharts
                activeArm={arm}
                onSelectArm={setArm}
                results={activeResults}
                datasetMode={datasetMode}
              />
            </div>
          </div>
        </section>

        {/* Section 2: Side-by-Side v1 vs v2 File Comparison */}
        <VersionDiffViewer
          selectedCaseId={selectedCaseId}
          onSelectCase={(id) => handleSelectCase(id, false)}
          results={activeResults}
        />

        {/* Section 3: Clearly Separated Interactive Sandbox */}
        <LockfileSimulator
          selectedCaseId={selectedCaseId}
          onSelectCase={handleSelectCase}
          results={activeResults}
          datasetMode={datasetMode}
        />

        <footer className="border-t border-slate-200 pt-3 pb-6 text-center text-xs text-slate-500">
          <span>
            versioned-source-answers · Static bundle ·{' '}
            {isLive ? (
              <strong className="font-medium text-emerald-800">
                Live osp-gen1 run ({LIVE_RUN_DATE} · 18 calls · 7,326 input tokens · $0.000220)
              </strong>
            ) : (
              <strong className="font-medium text-slate-700">
                Offline sample data (Live API not run; measured tokens &amp; cost are null)
              </strong>
            )}{' '}
            · MIT code / CC0-1.0 fixtures
          </span>
        </footer>
      </main>
    </div>
  );
}

export default App;
