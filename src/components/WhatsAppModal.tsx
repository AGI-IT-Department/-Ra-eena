import React, { useEffect, useState } from 'react';
import { ExternalLink, MessageCircle, X } from 'lucide-react';
import type { YouthRecord } from '../types/visitation';
import {
  WHATSAPP_TEMPLATES,
  buildWhatsAppUrl,
  formatPhoneDisplay,
} from '../utils/helpers';

interface WhatsAppModalProps {
  record: YouthRecord | null;
  onClose: () => void;
  onLogWhatsAppSent: (record: YouthRecord, templateTitle: string) => void;
}

export const WhatsAppModal: React.FC<WhatsAppModalProps> = ({
  record,
  onClose,
  onLogWhatsAppSent,
}) => {
  const [selectedId, setSelectedId] = useState<'long_absence' | 'two_weeks'>('two_weeks');
  const [messageText, setMessageText] = useState('');
  const [logToHistory, setLogToHistory] = useState(true);

  useEffect(() => {
    if (!record) return;
    const defaultTplId = record.consecutive_absent >= 4 ? 'long_absence' : 'two_weeks';
    setSelectedId(defaultTplId);
    const tpl = WHATSAPP_TEMPLATES.find((t) => t.id === defaultTplId) || WHATSAPP_TEMPLATES[0];
    setMessageText(tpl.buildMessage(record));
    setLogToHistory(true);
  }, [record]);

  if (!record) return null;

  const handleSelectTemplate = (id: 'long_absence' | 'two_weeks') => {
    setSelectedId(id);
    const tpl = WHATSAPP_TEMPLATES.find((t) => t.id === id);
    if (tpl) setMessageText(tpl.buildMessage(record));
  };

  const waHref = buildWhatsAppUrl(record.phone, messageText);
  const currentTpl = WHATSAPP_TEMPLATES.find((t) => t.id === selectedId);

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/55 backdrop-blur-xs p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-lg max-h-[90vh] flex flex-col rounded-t-3xl sm:rounded-2xl bg-white border border-slate-200 shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="w-10 h-1.5 bg-slate-300 rounded-full mx-auto mt-3 sm:hidden" />

        <div className="flex items-center justify-between gap-3 px-5 py-4 border-b border-slate-200">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center shrink-0">
              <MessageCircle className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h3 className="text-base font-bold text-slate-900 truncate">
                رسالة واتساب — {record.youth_name}
              </h3>
              <p dir="ltr" className="text-xs font-code text-slate-500 text-right">
                {formatPhoneDisplay(record.phone)}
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

        <div className="p-5 overflow-y-auto space-y-4">
          {/* Template Selector */}
          <div>
            <p className="text-xs font-semibold text-slate-500 mb-2">اختر قالب الرسالة الجاهز:</p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {WHATSAPP_TEMPLATES.map((tpl) => {
                const active = selectedId === tpl.id;
                return (
                  <button
                    key={tpl.id}
                    type="button"
                    onClick={() => handleSelectTemplate(tpl.id)}
                    className={`min-h-[56px] text-right rounded-xl border px-3.5 py-2.5 transition-all cursor-pointer ${
                      active
                        ? 'border-blue-900 bg-blue-900/5 text-blue-950'
                        : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300'
                    }`}
                  >
                    <p className="text-xs font-bold">{tpl.title}</p>
                    <p className="text-[11px] text-slate-500 mt-0.5 line-clamp-1">{tpl.subtitle}</p>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Editable Message Preview */}
          <div>
            <label
              htmlFor="wa-message-body"
              className="block text-xs font-semibold text-slate-500 mb-1.5"
            >
              نص الرسالة (يمكنك التعديل قبل الإرسال):
            </label>
            <textarea
              id="wa-message-body"
              rows={6}
              value={messageText}
              onChange={(e) => setMessageText(e.target.value)}
              className="w-full rounded-xl border border-slate-300 bg-slate-50/70 p-3.5 text-sm text-slate-900 leading-relaxed focus:bg-white focus:border-blue-900 focus:outline-none focus:ring-2 focus:ring-blue-900/15"
            />
          </div>

          <label className="flex items-center gap-2.5 text-xs text-slate-700 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={logToHistory}
              onChange={(e) => setLogToHistory(e.target.checked)}
              className="w-4 h-4 rounded border-slate-300 text-blue-900 focus:ring-blue-900"
            />
            <span>إضافة سجل تلقائي في سجل التواصل (Call History) عند فتح واتساب</span>
          </label>
        </div>

        <div className="px-5 py-4 border-t border-slate-200 bg-slate-50 flex items-center gap-3 pb-safe">
          {waHref ? (
            <a
              href={waHref}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => {
                if (logToHistory) {
                  onLogWhatsAppSent(record, currentTpl?.title || 'رسالة واتساب');
                }
                onClose();
              }}
              className="flex-1 min-h-[48px] flex items-center justify-center gap-2 rounded-xl bg-emerald-600 text-white text-sm font-bold hover:bg-emerald-700 transition-colors"
            >
              <ExternalLink className="w-4 h-4 shrink-0" />
              <span>فتح واتساب وإرسال الرسالة</span>
            </a>
          ) : (
            <span className="flex-1 min-h-[48px] flex items-center justify-center rounded-xl bg-slate-200 text-slate-500 text-sm font-semibold">
              لا يوجد رقم هاتف صالح
            </span>
          )}
        </div>
      </div>
    </div>
  );
};
