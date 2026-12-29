import React, { useState } from 'react';
import { Download, Smartphone, WifiOff, X } from 'lucide-react';
import { useOnlineStatus, usePWAInstall } from '../hooks/usePWAInstall';

export const PWAInstallControls: React.FC = () => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const isOnline = useOnlineStatus();
  const [showIOSGuide, setShowIOSGuide] = useState(false);
  const [dismissed, setDismissed] = useState(false);

  return (
    <>
      {!isOnline && (
        <div className="fixed top-16 right-4 z-50 flex items-center gap-2 rounded-md bg-[#312817] border border-[#8c6419] px-3 py-1.5 text-xs font-medium text-[#f4bc4c] shadow-lg">
          <WifiOff className="w-3.5 h-3.5 shrink-0" />
          <span>Tryb offline — aplikacja działa lokalnie</span>
        </div>
      )}

      {!isInstalled && !dismissed && isInstallable && (
        <div className="fixed bottom-4 right-4 z-50 flex items-center gap-2 rounded-md bg-[#181b21] border border-[#3a414f] pl-3 pr-2 py-2 shadow-xl">
          <Smartphone className="w-4 h-4 text-[#e02424] shrink-0" />
          <button
            type="button"
            onClick={() => void install()}
            className="flex items-center gap-1.5 text-xs font-medium text-white hover:text-[#fca5a5] transition-colors whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Zainstaluj aplikację</span>
          </button>
          <button
            type="button"
            onClick={() => setDismissed(true)}
            className="p-1 text-[#7c8594] hover:text-white rounded"
            aria-label="Zamknij komunikat instalacji"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {!isInstalled && !dismissed && !isInstallable && isIOS && (
        <div className="fixed bottom-4 right-4 z-50 flex items-center gap-2 rounded-md bg-[#181b21] border border-[#3a414f] pl-3 pr-2 py-2 shadow-xl">
          <button
            type="button"
            onClick={() => setShowIOSGuide(true)}
            className="text-xs font-medium text-white hover:text-[#fca5a5] whitespace-nowrap"
          >
            Zainstaluj na ekranie głównym
          </button>
          <button
            type="button"
            onClick={() => setDismissed(true)}
            className="p-1 text-[#7c8594] hover:text-white rounded"
            aria-label="Zamknij"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {showIOSGuide && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4">
          <div className="w-full max-w-sm rounded-md bg-[#16191f] border border-[#2f3540] p-5 shadow-2xl">
            <h3 className="text-sm font-semibold text-white">Instalacja na iPhone / iPad</h3>
            <p className="mt-2 text-xs leading-relaxed text-[#b8c0cc]">
              1. Stuknij przycisk <strong>Udostępnij</strong> w pasku Safari.
              <br />
              2. Wybierz <strong>Dodaj do ekranu początkowego</strong>.
            </p>
            <button
              type="button"
              onClick={() => setShowIOSGuide(false)}
              className="mt-4 h-8 w-full rounded-md bg-[#e02424] text-xs font-medium text-white hover:bg-[#c81e1e]"
            >
              Zamknij
            </button>
          </div>
        </div>
      )}
    </>
  );
};
