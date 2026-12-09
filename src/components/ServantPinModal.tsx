import React, { useState } from 'react';
import { Check, KeyRound, X } from 'lucide-react';
import { normalizeDigits } from '../utils/helpers';

interface ServantPinModalProps {
  open: boolean;
  servantName: string;
  currentExpectedPin: string;
  onClose: () => void;
  onSavePin: (newPin: string) => Promise<void>;
}

export const ServantPinModal: React.FC<ServantPinModalProps> = ({
  open,
  servantName,
  currentExpectedPin,
  onClose,
  onSavePin,
}) => {
  const [currentPin, setCurrentPin] = useState('');
  const [newPin, setNewPin] = useState('');
  const [confirmPin, setConfirmPin] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  if (!open) return null;

  const resetAndClose = () => {
    setCurrentPin('');
    setNewPin('');
    setConfirmPin('');
    setError('');
    onClose();
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    const cleanCurrent = normalizeDigits(currentPin).trim();
    const cleanNew = normalizeDigits(newPin).trim();
    const cleanConfirm = normalizeDigits(confirmPin).trim();

    if (cleanCurrent !== currentExpectedPin) {
      setError('الرقم السري الحالي غير صحيح.');
      return;
    }

    if (cleanNew.length < 4) {
      setError('يجب أن يتكون الرقم السري الجديد من 4 أرقام على الأقل.');
      return;
    }

    if (cleanNew !== cleanConfirm) {
      setError('الرقم السري الجديد وتأكيده غير متطابقين.');
      return;
    }

    setSaving(true);
    try {
      await onSavePin(cleanNew);
      resetAndClose();
    } catch {
      setError('تعذر حفظ الرقم السري الجديد. حاول مرة أخرى.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/55 backdrop-blur-xs p-0 sm:p-4"
      onClick={resetAndClose}
    >
      <div
        className="w-full sm:max-w-md rounded-t-3xl sm:rounded-2xl bg-white border border-slate-200 shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="w-10 h-1.5 bg-slate-300 rounded-full mx-auto mt-3 sm:hidden" />

        <div className="flex items-center justify-between gap-3 px-5 py-4 border-b border-slate-200">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-blue-900/10 text-blue-900 flex items-center justify-center shrink-0">
              <KeyRound className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h3 className="text-base font-bold text-slate-900 truncate">تغيير الرقم السري</h3>
              <p className="text-xs text-slate-500 truncate">{servantName}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={resetAndClose}
            className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 cursor-pointer shrink-0"
            aria-label="إغلاق"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          <div>
            <label htmlFor="current-servant-pin" className="block text-xs font-bold text-slate-700 mb-1.5">
              الرقم السري الحالي
            </label>
            <input
              id="current-servant-pin"
              type="password"
              inputMode="numeric"
              maxLength={8}
              value={currentPin}
              onChange={(e) => setCurrentPin(e.target.value)}
              placeholder="••••"
              dir="ltr"
              required
              className="w-full min-h-[46px] rounded-xl border border-slate-300 px-4 text-center font-code text-base tracking-[0.4em] text-slate-900 focus:border-blue-900 focus:outline-none focus:ring-2 focus:ring-blue-900/15"
            />
          </div>

          <div>
            <label htmlFor="new-servant-pin" className="block text-xs font-bold text-slate-700 mb-1.5">
              الرقم السري الجديد (4 أرقام أو أكثر)
            </label>
            <input
              id="new-servant-pin"
              type="password"
              inputMode="numeric"
              maxLength={8}
              value={newPin}
              onChange={(e) => setNewPin(e.target.value)}
              placeholder="••••"
              dir="ltr"
              required
              className="w-full min-h-[46px] rounded-xl border border-slate-300 px-4 text-center font-code text-base tracking-[0.4em] text-slate-900 focus:border-blue-900 focus:outline-none focus:ring-2 focus:ring-blue-900/15"
            />
          </div>

          <div>
            <label htmlFor="confirm-servant-pin" className="block text-xs font-bold text-slate-700 mb-1.5">
              تأكيد الرقم السري الجديد
            </label>
            <input
              id="confirm-servant-pin"
              type="password"
              inputMode="numeric"
              maxLength={8}
              value={confirmPin}
              onChange={(e) => setConfirmPin(e.target.value)}
              placeholder="••••"
              dir="ltr"
              required
              className="w-full min-h-[46px] rounded-xl border border-slate-300 px-4 text-center font-code text-base tracking-[0.4em] text-slate-900 focus:border-blue-900 focus:outline-none focus:ring-2 focus:ring-blue-900/15"
            />
          </div>

          {error && (
            <div
              role="alert"
              className="rounded-xl bg-rose-50 border border-rose-200 px-3.5 py-2.5 text-xs font-medium text-rose-800"
            >
              {error}
            </div>
          )}

          <div className="flex items-center gap-2.5 pt-2 pb-safe">
            <button
              type="submit"
              disabled={saving}
              className="flex-1 min-h-[46px] flex items-center justify-center gap-2 rounded-xl bg-blue-900 text-white text-sm font-bold hover:bg-blue-800 disabled:opacity-60 transition-colors cursor-pointer"
            >
              <Check className="w-4 h-4" />
              <span>{saving ? 'جاري الحفظ...' : 'حفظ الرقم الجديد'}</span>
            </button>
            <button
              type="button"
              onClick={resetAndClose}
              className="min-h-[46px] px-4 rounded-xl border border-slate-300 bg-white text-sm font-semibold text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer"
            >
              إلغاء
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
