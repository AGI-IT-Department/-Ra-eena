import React, { useState } from 'react';
import { Download, Share, Smartphone, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  variant?: 'compact' | 'full' | 'icon';
  showFallbackHint?: boolean;
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({
  variant = 'compact',
  showFallbackHint = false,
}) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  const handleTrigger = async () => {
    if (isInstallable) {
      await install();
    } else {
      setShowGuide(true);
    }
  };

  if (!isInstallable && !isIOS && !showFallbackHint) {
    return null;
  }

  return (
    <>
      <button
        type="button"
        onClick={handleTrigger}
        aria-label="تثبيت التطبيق"
        title="تثبيت التطبيق"
        className={
          variant === 'icon'
            ? 'h-10 w-10 flex items-center justify-center rounded-xl border border-amber-500/35 bg-amber-50/90 text-amber-800 hover:bg-amber-100 active:scale-95 transition-all shrink-0 cursor-pointer shadow-2xs'
            : variant === 'full'
            ? 'w-full min-h-[44px] flex items-center justify-center gap-2 rounded-xl border border-amber-600/30 bg-amber-50 px-4 py-2.5 text-sm font-semibold text-amber-900 hover:bg-amber-100 transition-colors whitespace-nowrap shrink-0 cursor-pointer'
            : 'min-h-[40px] flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-blue-900 hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer'
        }
      >
        {variant === 'icon' ? (
          <Download className="w-[18px] h-[18px] shrink-0" />
        ) : (
          <>
            {isInstallable ? (
              <Download className="w-4 h-4 shrink-0" />
            ) : (
              <Smartphone className="w-4 h-4 shrink-0" />
            )}
            <span>تثبيت التطبيق</span>
          </>
        )}
      </button>

      {showGuide && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/50 backdrop-blur-xs p-0 sm:p-4"
          onClick={() => setShowGuide(false)}
        >
          <div
            className="w-full sm:max-w-md rounded-t-3xl sm:rounded-2xl bg-white p-6 shadow-xl border border-slate-200"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="w-10 h-1.5 bg-slate-300 rounded-full mx-auto mb-4 sm:hidden" />
            <div className="flex items-center justify-between gap-3 mb-4">
              <h3 className="text-lg font-bold text-slate-900">تثبيت تطبيق راعِينا على الهاتف</h3>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 cursor-pointer"
                aria-label="إغلاق"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {isIOS ? (
              <ol className="space-y-3 text-sm text-slate-700 leading-relaxed">
                <li className="flex items-start gap-2.5">
                  <span className="font-bold text-blue-900 tabular-nums">1.</span>
                  <span>
                    افتح التطبيق عبر متصفح <strong>Safari</strong> واضغط على أيقونة المشاركة{' '}
                    <Share className="inline w-4 h-4 text-blue-900 mx-0.5" /> في الشريط السفلي.
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <span className="font-bold text-blue-900 tabular-nums">2.</span>
                  <span>
                    مرّر للأسفل واختر <strong>إضافة إلى الشاشة الرئيسية (Add to Home Screen)</strong>.
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <span className="font-bold text-blue-900 tabular-nums">3.</span>
                  <span>
                    اضغط <strong>إضافة</strong> ليظهر تطبيق <strong>راعِينا</strong> كأي تطبيق أصلي.
                  </span>
                </li>
              </ol>
            ) : (
              <ol className="space-y-3 text-sm text-slate-700 leading-relaxed">
                <li className="flex items-start gap-2.5">
                  <span className="font-bold text-blue-900 tabular-nums">1.</span>
                  <span>
                    في متصفح <strong>Chrome</strong> على أندرويد، اضغط قائمة النقاط الثلاث بالأعلى.
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <span className="font-bold text-blue-900 tabular-nums">2.</span>
                  <span>
                    اختر <strong>تثبيت التطبيق (Install App)</strong> أو <strong>إضافة إلى الشاشة الرئيسية</strong>.
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <span className="font-bold text-blue-900 tabular-nums">3.</span>
                  <span>
                    في هواتف آيفون، افتح الرابط في <strong>Safari</strong> ثم اضغط مشاركة ← إضافة إلى الشاشة الرئيسية.
                  </span>
                </li>
              </ol>
            )}

            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="mt-6 w-full min-h-[44px] rounded-xl bg-blue-900 text-white text-sm font-semibold hover:bg-blue-800 transition-colors cursor-pointer"
            >
              فهمت
            </button>
          </div>
        </div>
      )}
    </>
  );
};
