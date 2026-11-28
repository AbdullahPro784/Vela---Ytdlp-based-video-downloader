import React, { useEffect } from 'react';
import { Sidebar } from './components/layout/Sidebar';
import { Header } from './components/layout/Header';
import { CommandSpotlight } from './components/spotlight/CommandSpotlight';
import { EmbeddedTerminal } from './components/terminal/EmbeddedTerminal';
import { DownloaderView } from './components/downloader/DownloaderView';
import { LibraryView } from './components/library/LibraryView';
import { SubscriptionsView } from './components/subscriptions/SubscriptionsView';
import { HistoryView } from './components/history/HistoryView';
import { SettingsView } from './components/settings/SettingsView';
import { useVelaStore } from './store/useVelaStore';

export const App: React.FC = () => {
  const { activeView, loadInitialData } = useVelaStore();

  useEffect(() => {
    loadInitialData();
    const params = new URLSearchParams(window.location.search);
    const view = params.get('view');
    if (view && ['downloader', 'library', 'subscriptions', 'history', 'settings'].includes(view)) {
      useVelaStore.getState().setActiveView(view as any);
    }
    if (params.get('spotlight') === '1') {
      useVelaStore.getState().setSpotlightOpen(true);
    }
    if (params.get('terminal') === '1') {
      useVelaStore.getState().setTerminalOpen(true);
    }
    if (params.get('inspect') === '1') {
      useVelaStore.getState().inspectUrl('https://www.youtube.com/watch?v=dQw4w9WgXcQ');
    }
  }, [loadInitialData]);

  const renderActiveView = () => {
    switch (activeView) {
      case 'downloader':
        return <DownloaderView />;
      case 'library':
        return <LibraryView />;
      case 'subscriptions':
        return <SubscriptionsView />;
      case 'history':
        return <HistoryView />;
      case 'settings':
        return <SettingsView />;
      default:
        return <DownloaderView />;
    }
  };

  return (
    <div className="flex h-screen w-screen overflow-hidden bg-neutral-950 text-neutral-100 select-none">
      {/* Left Collapsible Sidebar */}
      <Sidebar />

      {/* Main Workspace Area */}
      <div className="flex-1 flex flex-col min-w-0 h-full relative">
        {/* Global Header */}
        <Header />

        {/* Dynamic View Body */}
        <main className="flex-1 overflow-hidden flex flex-col relative bg-neutral-950/40">
          {renderActiveView()}
        </main>

        {/* Embedded Terminal Bottom Slider */}
        <EmbeddedTerminal />
      </div>

      {/* Global Command Spotlight Modal (Ctrl+P) */}
      <CommandSpotlight />
    </div>
  );
};

export default App;
