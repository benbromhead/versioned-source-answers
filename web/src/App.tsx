import { useState } from 'react';
import { LIVE_RESULTS, LIVE_RUN_DATE, REPLAY_RESULTS } from './data/fixtures';
import { Header } from './components/Header';
import { OspExplainerCard } from './components/OspExplainerCard';
import { KpiStrip } from './components/KpiStrip';
import { LockfileSimulator } from './components/LockfileSimulator';
import { ArmCharts } from './components/ArmCharts';
import { VersionDiffViewer } from './components/VersionDiffViewer';
import type { ArmId, DatasetMode, VersionPinSelection } from './types/versioned';

export function App() {
  const [datasetMode, setDatasetMode] = useState<DatasetMode>('live');
  const [arm, setArm] = useState<ArmId>('pinned-docs-and-source');
  const [pins, setPins] = useState<VersionPinSelection>({
    ledgerkit: '1.4.0',
    retrypolicy: '1.2.0',
  });
  const [selectedCaseId, setSelectedCaseId] = useState<string>(
    'case-02-ledgerkit-pagination-param',
  );
  const [activeSection, setActiveSection] = useState<'explorer' | 'diff'>('explorer');

  const activeResults = datasetMode === 'live' ? LIVE_RESULTS : REPLAY_RESULTS;

  const handleSelectCase = (caseId: string, shouldScroll = false) => {
    setSelectedCaseId(caseId);
    if (shouldScroll) {
      setActiveSection('diff');
      document.getElementById('version-diff-viewer')?.scrollIntoView({ behavior: 'smooth' });
    }
  };

  const handleJump = (section: 'explorer' | 'diff') => {
    setActiveSection(section);
    if (section === 'explorer') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } else {
      document.getElementById('version-diff-viewer')?.scrollIntoView({ behavior: 'smooth' });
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

      <main className="mx-auto max-w-[1440px] space-y-4 px-5 py-4">
        <OspExplainerCard />
        <KpiStrip results={activeResults} datasetMode={datasetMode} />

        {/* Above-the-fold Two-Column Interactive Explorer & Charts */}
        <section
          aria-label="Lockfile pin switcher and arm comparison charts"
          className="grid grid-cols-1 gap-4 xl:grid-cols-12"
        >
          <div className="xl:col-span-6">
            <LockfileSimulator
              arm={arm}
              onChangeArm={setArm}
              pins={pins}
              onChangePins={setPins}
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
        </section>

        {/* Side-by-Side Version Diff & Unicode Span Inspector */}
        <VersionDiffViewer
          selectedCaseId={selectedCaseId}
          onSelectCase={(id) => handleSelectCase(id, false)}
          results={activeResults}
        />

        <footer className="border-t border-slate-200 pt-3 pb-6 text-center text-xs text-slate-500">
          <span>
            versioned-source-answers · Static bundle ·{' '}
            {datasetMode === 'live' ? (
              <strong className="font-medium text-emerald-800">
                Archived Live Run (osp-gen1 · {LIVE_RUN_DATE} · 18 calls · 7,326 input tokens · $0.000220)
              </strong>
            ) : (
              <strong className="font-medium text-slate-700">
                Synthetic Fixture Replay (Live API not run; measured tokens &amp; cost are null)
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
