import React, { useEffect, useState } from 'react';
import { Download, Smartphone, Share, X, CheckCircle2 } from 'lucide-react';

interface MobileShortcutPromptProps {
  appKey: 'executive' | 'employee';
  appNameAr: string;
  appNameEn: string;
  language: 'ar' | 'en';
  isDark: boolean;
}

const isStandaloneMode = (): boolean => {
  if (typeof window === 'undefined') return false;
  const mq = window.matchMedia?.('(display-mode: standalone)')?.matches;
  const iosStandalone = (window.navigator as any)?.standalone === true;
  return Boolean(mq || iosStandalone);
};

const detectIOS = (): boolean => {
  if (typeof navigator === 'undefined') return false;
  return /iphone|ipad|ipod/i.test(navigator.userAgent || '');
};

export const MobileShortcutPrompt: React.FC<MobileShortcutPromptProps> = ({
  appKey,
  appNameAr,
  appNameEn,
  language,
  isDark
}) => {
  const storageInstalledKey = `vitas_pwa_installed_${appKey}`;
  const isAr = language === 'ar';

  const [deferredPrompt, setDeferredPrompt] = useState<any>(null);
  const [isInstalled, setIsInstalled] = useState<boolean>(() => {
    if (isStandaloneMode()) return true;
    try {
      return localStorage.getItem(storageInstalledKey) === 'true';
    } catch {
      return false;
    }
  });
  const [dismissed, setDismissed] = useState<boolean>(false);
  const [showManualSteps, setShowManualSteps] = useState<boolean>(false);

  const isIOS = detectIOS();

  useEffect(() => {
    if (isInstalled) return;

    const handleBeforeInstallPrompt = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e);
    };

    const handleAppInstalled = () => {
      setIsInstalled(true);
      setDeferredPrompt(null);
      try {
        localStorage.setItem(storageInstalledKey, 'true');
      } catch {}
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
    window.addEventListener('appinstalled', handleAppInstalled);

    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
      window.removeEventListener('appinstalled', handleAppInstalled);
    };
  }, [isInstalled, storageInstalledKey]);

  if (isInstalled || dismissed) return null;

  const handleInstallClick = async () => {
    if (deferredPrompt) {
      try {
        await deferredPrompt.prompt();
        const choice = await deferredPrompt.userChoice;
        if (choice?.outcome === 'accepted') {
          setIsInstalled(true);
          try {
            localStorage.setItem(storageInstalledKey, 'true');
          } catch {}
        }
        setDeferredPrompt(null);
        return;
      } catch {
        setShowManualSteps(true);
        return;
      }
    }
    // Fallback for iOS Safari or browsers where beforeinstallprompt is not yet fired
    setShowManualSteps(prev => !prev);
  };

  const handleConfirmInstalled = () => {
    setIsInstalled(true);
    try {
      localStorage.setItem(storageInstalledKey, 'true');
    } catch {}
  };

  return (
    <div
      dir={isAr ? 'rtl' : 'ltr'}
      className={`mx-3 my-2 px-3 py-2.5 rounded-2xl border shadow-sm transition-all animate-in fade-in slide-in-from-top-2 ${
        isDark
          ? 'bg-gradient-to-r from-teal-950/90 to-slate-900/95 border-teal-500/35 text-white'
          : 'bg-gradient-to-r from-teal-50 to-white border-teal-300 text-slate-900'
      }`}
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <div className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${
            isDark ? 'bg-teal-500/20 text-teal-400' : 'bg-teal-600 text-white'
          }`}>
            <Smartphone className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <p className={`text-[11px] font-bold truncate ${isDark ? 'text-white' : 'text-slate-900'}`}>
              {isAr ? `تثبيت اختصار ${appNameAr}` : `Install ${appNameEn} Shortcut`}
            </p>
            <p className={`text-[10px] truncate ${isDark ? 'text-slate-300' : 'text-slate-600'}`}>
              {isAr ? 'أضف أيقونة التطبيق على شاشة الموبايل' : 'Add app icon to your mobile home screen'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={handleInstallClick}
            className="px-2.5 py-1.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-[11px] font-bold shadow-xs flex items-center gap-1 cursor-pointer active:scale-95 transition-all"
          >
            <Download className="w-3.5 h-3.5" />
            <span>{isAr ? 'إضافة' : 'Install'}</span>
          </button>
          <button
            type="button"
            onClick={() => setDismissed(true)}
            className={`p-1 rounded-lg cursor-pointer ${
              isDark ? 'text-slate-400 hover:text-white hover:bg-slate-800' : 'text-slate-500 hover:text-slate-900 hover:bg-slate-200/70'
            }`}
            title={isAr ? 'إخفاء' : 'Dismiss'}
            aria-label={isAr ? 'إخفاء' : 'Dismiss'}
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {showManualSteps && (
        <div className={`mt-2.5 pt-2.5 border-t text-[11px] space-y-1.5 ${
          isDark ? 'border-teal-500/20 text-slate-200' : 'border-teal-200 text-slate-700'
        }`}>
          {isIOS ? (
            <p className="leading-relaxed flex items-start gap-1.5">
              <Share className="w-3.5 h-3.5 text-teal-600 shrink-0 mt-0.5" />
              <span>
                {isAr
                  ? 'على الآيفون (Safari): اضغط على زر المشاركة (أسفل الشاشة) ثم اختر "إضافة إلى الشاشة الرئيسية" (Add to Home Screen).'
                  : 'On iPhone (Safari): Tap the Share icon at the bottom, then choose "Add to Home Screen".'}
              </span>
            </p>
          ) : (
            <p className="leading-relaxed">
              {isAr
                ? 'من قائمة المتصفح (⋮ بالأعلى) اختر "تثبيت التطبيق" أو "إضافة إلى الشاشة الرئيسية" (Add to Home screen).'
                : 'Open your browser menu (⋮ at top) and tap "Install app" or "Add to Home screen".'}
            </p>
          )}
          <div className="flex justify-end pt-1">
            <button
              type="button"
              onClick={handleConfirmInstalled}
              className={`px-2.5 py-1 rounded-lg text-[10px] font-bold flex items-center gap-1 cursor-pointer ${
                isDark
                  ? 'bg-emerald-600/25 text-emerald-300 border border-emerald-500/40'
                  : 'bg-emerald-600 text-white'
              }`}
            >
              <CheckCircle2 className="w-3 h-3" />
              <span>{isAr ? 'تم التنصيب — أخفِ هذا الإشعار' : 'Installed — Hide'}</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
