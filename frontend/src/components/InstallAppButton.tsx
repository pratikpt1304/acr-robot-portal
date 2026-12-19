import React, { useEffect, useState } from 'react';
import { Download, Share, Smartphone, X } from 'lucide-react';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

export const InstallAppButton: React.FC<{ fullWidth?: boolean; onDone?: () => void }> = ({
  fullWidth = false,
  onDone,
}) => {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [isInstalled, setIsInstalled] = useState(false);
  const [showHelp, setShowHelp] = useState(false);

  useEffect(() => {
    const standalone =
      window.matchMedia?.('(display-mode: standalone)').matches ||
      Boolean((window.navigator as unknown as { standalone?: boolean }).standalone);
    setIsInstalled(standalone);

    const onBeforeInstall = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };
    const onInstalled = () => {
      setIsInstalled(true);
      setDeferredPrompt(null);
    };

    window.addEventListener('beforeinstallprompt', onBeforeInstall);
    window.addEventListener('appinstalled', onInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', onBeforeInstall);
      window.removeEventListener('appinstalled', onInstalled);
    };
  }, []);

  if (isInstalled) return null;

  const handleClick = async () => {
    if (deferredPrompt) {
      await deferredPrompt.prompt();
      await deferredPrompt.userChoice;
      setDeferredPrompt(null);
      onDone?.();
    } else {
      setShowHelp(true);
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={() => void handleClick()}
        className={`${fullWidth ? 'w-full' : ''} apple-btn rounded-xl flex items-center justify-center gap-2 px-3 py-2.5 text-xs font-semibold text-[#64B5FF]`}
      >
        <Download className="w-3.5 h-3.5" />
        <span>Install App</span>
      </button>

      {showHelp && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/65 backdrop-blur-md p-4">
          <div className="w-full max-w-sm apple-card p-6 space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-white font-semibold">
                <Smartphone className="w-5 h-5 text-[#0A84FF]" />
                <span>Install ACR Rover App</span>
              </div>
              <button
                type="button"
                onClick={() => setShowHelp(false)}
                className="p-1.5 rounded-full hover:bg-white/10 text-white/60 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3 text-xs text-white/75 leading-relaxed">
              <div className="apple-subcard p-3 space-y-1">
                <div className="font-semibold text-white flex items-center gap-1.5">
                  <Share className="w-3.5 h-3.5 text-[#64B5FF]" />
                  iPhone / iPad (Safari)
                </div>
                <p>Tap the <strong>Share</strong> icon in Safari, then choose <strong>Add to Home Screen</strong>.</p>
              </div>
              <div className="apple-subcard p-3 space-y-1">
                <div className="font-semibold text-white">Android (Chrome)</div>
                <p>Tap the <strong>⋮ menu</strong> in Chrome, then choose <strong>Install app</strong> or <strong>Add to Home screen</strong>.</p>
              </div>
              <p className="text-[11px] text-white/45">
                Tip: Open via your laptop/Pi local Wi-Fi URL (or HTTPS) for direct one-tap install prompts.
              </p>
            </div>

            <button
              type="button"
              onClick={() => setShowHelp(false)}
              className="w-full h-10 rounded-full apple-btn-primary text-xs font-semibold"
            >
              Got it
            </button>
          </div>
        </div>
      )}
    </>
  );
};
