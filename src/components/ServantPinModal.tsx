import React, { useEffect, useState } from 'react';
import { Check, KeyRound, Phone, UserPen, X } from 'lucide-react';
import { normalizeDigits, normalizeUAEPhone } from '../utils/helpers';

interface ServantPinModalProps {
  open: boolean;
  servantName: string;
  currentPhone: string;
  allServantNames: string[];
  currentExpectedPin: string;
  onClose: () => void;
  onSaveAccount: (updates: {
    newName: string;
    newPhone: string;
    newPin?: string;
  }) => Promise<void>;
}

export const ServantPinModal: React.FC<ServantPinModalProps> = ({
  open,
  servantName,
  currentPhone,
  allServantNames,
  currentExpectedPin,
  onClose,
  onSaveAccount,
}) => {
  const [nameInput, setNameInput] = useState(servantName);
  const [phoneInput, setPhoneInput] = useState(currentPhone);
  const [currentPin, setCurrentPin] = useState('');
  const [newPin, setNewPin] = useState('');
  const [confirmPin, setConfirmPin] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setNameInput(servantName);
    setPhoneInput(currentPhone || '');
    setCurrentPin('');
    setNewPin('');
    setConfirmPin('');
    setError('');
  }, [open, servantName, currentPhone]);

  if (!open) return null;

  const cleanNamePreview = nameInput.trim();
  const wantsPinChangePreview = Boolean(
    normalizeDigits(newPin).trim() || normalizeDigits(confirmPin).trim()
  );
  const needsPinConfirm = cleanNamePreview !== servantName || wantsPinChangePreview;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    const cleanName = nameInput.trim();
    if (!cleanName) {
      setError('يرجى إدخال اسم الخادم.');
      return;
    }

    const nameChanged = cleanName !== servantName;
    if (nameChanged && allServantNames.some((n) => n === cleanName)) {
      setError('هذا الاسم مسجل بالفعل لخادم آخر. يرجى اختيار اسم مميز.');
      return;
    }

    const normalizedNewPhone = normalizeUAEPhone(phoneInput);
    const normalizedOldPhone = normalizeUAEPhone(currentPhone);
    const phoneChanged = normalizedNewPhone !== normalizedOldPhone;

    const cleanCurrent = normalizeDigits(currentPin).trim();
    const cleanNew = normalizeDigits(newPin).trim();
    const cleanConfirm = normalizeDigits(confirmPin).trim();
    const wantsPinChange = Boolean(cleanNew || cleanConfirm);

    if (!nameChanged && !wantsPinChange && !phoneChanged) {
      onClose();
      return;
    }

    if ((nameChanged || wantsPinChange) && cleanCurrent !== currentExpectedPin) {
      setError('يرجى إدخال الرقم السري الحالي بشكل صحيح لتأكيد تغيير الاسم أو الرقم السري.');
      return;
    }

    if (wantsPinChange) {
      if (cleanNew.length < 4) {
        setError('يجب أن يتكون الرقم السري الجديد من 4 أرقام على الأقل.');
        return;
      }
      if (cleanNew !== cleanConfirm) {
        setError('الرقم السري الجديد وتأكيده غير متطابقين.');
        return;
      }
    }

    setSaving(true);
    try {
      await onSaveAccount({
        newName: cleanName,
        newPhone: normalizedNewPhone,
        newPin: wantsPinChange ? cleanNew : undefined,
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر حفظ التعديلات. حاول مرة أخرى.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/55 backdrop-blur-xs p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-md max-h-[90vh] flex flex-col rounded-t-3xl sm:rounded-2xl bg-white border border-slate-200 shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="w-10 h-1.5 bg-slate-300 rounded-full mx-auto mt-3 sm:hidden" />

        <div className="flex items-center justify-between gap-3 px-5 py-4 border-b border-slate-200">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-blue-900/10 text-blue-900 flex items-center justify-center shrink-0">
              <UserPen className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h3 className="text-base font-bold text-slate-900 truncate">تعديل بيانات حسابي</h3>
              <p className="text-xs text-slate-500 truncate">
                تسجيل رقم التليفون أو تعديل الاسم والرقم السري
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 cursor-pointer shrink-0"
            aria-label="إغلاق"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 overflow-y-auto space-y-4">
          {/* Servant Phone Number (WhatsApp) */}
          <div>
            <label
              htmlFor="servant-edit-phone"
              className="flex items-center gap-1.5 text-xs font-bold text-slate-700 mb-1.5"
            >
              <Phone className="w-3.5 h-3.5 text-emerald-700" />
              <span>رقم التليفون / الواتساب (يُضاف +971 تلقائياً)</span>
            </label>
            <input
              id="servant-edit-phone"
              type="tel"
              dir="ltr"
              value={phoneInput}
              onChange={(e) => setPhoneInput(e.target.value)}
              placeholder="501234567 أو +971501234567"
              className="w-full min-h-[46px] rounded-xl border border-slate-300 px-3.5 text-left font-code text-sm font-semibold text-slate-900 focus:border-blue-900 focus:outline-none focus:ring-2 focus:ring-blue-900/15"
            />
            <p className="text-[11px] text-slate-500 mt-1">
              يسمح لأمين الخدمة بإرسال قائمة الشباب أو التذكيرات لك مباشرة على الواتساب
            </p>
          </div>

          <div>
            <label htmlFor="servant-edit-name" className="block text-xs font-bold text-slate-700 mb-1.5">
              اسم الخادم (يُستخدم لتسجيل الدخول)
            </label>
            <input
              id="servant-edit-name"
              type="text"
              value={nameInput}
              onChange={(e) => setNameInput(e.target.value)}
              required
              className="w-full min-h-[46px] rounded-xl border border-slate-300 px-3.5 text-sm font-semibold text-slate-900 focus:border-blue-900 focus:outline-none focus:ring-2 focus:ring-blue-900/15"
            />
          </div>

          <div className="pt-3 border-t border-slate-100 space-y-3">
            <p className="text-xs font-bold text-slate-500 flex items-center gap-1.5">
              <KeyRound className="w-3.5 h-3.5" />
              <span>تغيير الرقم السري (اختياري — اتركه فارغاً للإبقاء على الحالي)</span>
            </p>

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
                className="w-full min-h-[44px] rounded-xl border border-slate-300 px-4 text-center font-code text-base tracking-[0.4em] text-slate-900 focus:border-blue-900 focus:outline-none focus:ring-2 focus:ring-blue-900/15"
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
                className="w-full min-h-[44px] rounded-xl border border-slate-300 px-4 text-center font-code text-base tracking-[0.4em] text-slate-900 focus:border-blue-900 focus:outline-none focus:ring-2 focus:ring-blue-900/15"
              />
            </div>
          </div>

          {needsPinConfirm && (
            <div className="pt-3 border-t border-slate-100">
              <label htmlFor="current-servant-pin" className="block text-xs font-bold text-slate-700 mb-1.5">
                الرقم السري الحالي (مطلوب لتأكيد تغيير الاسم أو الرقم السري){' '}
                <span className="text-rose-600">*</span>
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
          )}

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
              <span>{saving ? 'جاري الحفظ...' : 'حفظ التعديلات'}</span>
            </button>
            <button
              type="button"
              onClick={onClose}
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
