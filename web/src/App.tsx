import { useState } from 'react';
import { Header } from './components/Header';
import { KpiStrip } from './components/KpiStrip';
import { LockfileSimulator } from './components/LockfileSimulator';
import { ArmCharts } from './components/ArmCharts';
import { VersionDiffViewer } from './components/VersionDiffViewer';
import type { ArmId, VersionPinSelection } from './types/versioned';

export function App() {
  const [arm, setArm] = useState<ArmId>('pinned-docs-and-source');
  const [pins, setPins] = useState<VersionPinSelection>({
    ledgerkit: '1.4.0',
    retrypolicy: '1.2.0',
  });
  const [selectedCaseId, setSelectedCaseId] = useState<string>(
    'case-02-ledgerkit-pagination-param',
  );
  const [activeSection, setActiveSection] = useState<'explorer' | 'diff'>('explorer');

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
      <Header activeSection={activeSection} onJump={handleJump} />

      <main className="mx-auto max-w-[1440px] space-y-4 px-5 py-4">
        <KpiStrip />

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
            />
          </div>
          <div className="xl:col-span-6">
            <ArmCharts activeArm={arm} onSelectArm={setArm} />
          </div>
        </section>

        {/* Side-by-Side Version Diff & Unicode Span Inspector */}
        <VersionDiffViewer
          selectedCaseId={selectedCaseId}
          onSelectCase={(id) => handleSelectCase(id, false)}
        />

        <footer className="border-t border-slate-200 pt-3 pb-6 text-center text-xs text-slate-500">
          <span>
            versioned-source-answers · Static offline bundle ·{' '}
            <strong className="font-medium text-slate-700">
              Synthetic Fixture Replay (Live API not run; measured tokens &amp; cost are null)
            </strong>{' '}
            · MIT code / CC0-1.0 fixtures
          </span>
        </footer>
      </main>
    </div>
  );
}

export default App;
