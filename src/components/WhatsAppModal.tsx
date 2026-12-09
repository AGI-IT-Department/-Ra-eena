import React, { useEffect, useState } from 'react';
import {
  Check,
  Edit3,
  ExternalLink,
  MessageCircle,
  Plus,
  RotateCcw,
  Trash2,
  X,
} from 'lucide-react';
import type { CustomWhatsAppTemplate, YouthRecord } from '../types/visitation';
import {
  DEFAULT_WHATSAPP_TEMPLATES,
  buildPersonalWhatsAppUrl,
  buildWebWhatsAppUrl,
  formatPhoneDisplay,
  getWhatsAppNumber,
  renderWhatsAppTemplate,
} from '../utils/helpers';

interface WhatsAppModalProps {
  record: YouthRecord | null;
  templates: CustomWhatsAppTemplate[];
  onClose: () => void;
  onLogWhatsAppSent: (record: YouthRecord, templateTitle: string) => void;
  onSaveTemplates: (templates: CustomWhatsAppTemplate[]) => Promise<void>;
}

export const WhatsAppModal: React.FC<WhatsAppModalProps> = ({
  record,
  templates,
  onClose,
  onLogWhatsAppSent,
  onSaveTemplates,
}) => {
  const activeTemplates = templates.length > 0 ? templates : DEFAULT_WHATSAPP_TEMPLATES;
  const [selectedId, setSelectedId] = useState<string>(activeTemplates[0].id);
  const [messageText, setMessageText] = useState('');
  const [logToHistory, setLogToHistory] = useState(true);

  // Direct Template Editor State (available directly to every servant)
  const [editorMode, setEditorMode] = useState<'none' | 'edit' | 'new'>('none');
  const [draftTitle, setDraftTitle] = useState('');
  const [draftSubtitle, setDraftSubtitle] = useState('');
  const [draftBody, setDraftBody] = useState('');
  const [editorError, setEditorError] = useState('');
  const [savingTpl, setSavingTpl] = useState(false);

  useEffect(() => {
    if (!record) return;
    const preferred =
      record.consecutive_absent >= 4
        ? activeTemplates.find((t) => t.id === 'long_absence') || activeTemplates[0]
        : activeTemplates.find((t) => t.id === 'two_weeks') || activeTemplates[0];
    setSelectedId(preferred.id);
    setMessageText(renderWhatsAppTemplate(preferred, record));
    setLogToHistory(true);
    setEditorMode('none');
    setEditorError('');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [record]);

  if (!record) return null;

  const currentTpl = activeTemplates.find((t) => t.id === selectedId) || activeTemplates[0];

  const handleSelectTemplate = (tpl: CustomWhatsAppTemplate) => {
    setSelectedId(tpl.id);
    setMessageText(renderWhatsAppTemplate(tpl, record));
    setEditorMode('none');
    setEditorError('');
  };

  const openEditCurrent = () => {
    if (!currentTpl) return;
    setEditorMode('edit');
    setDraftTitle(currentTpl.title);
    setDraftSubtitle(currentTpl.subtitle || '');
    setDraftBody(currentTpl.body);
    setEditorError('');
  };

  const openNewTemplate = () => {
    setEditorMode('new');
    setDraftTitle('');
    setDraftSubtitle('');
    setDraftBody('سلام ونعمة يا {الاسم} 🤍\n');
    setEditorError('');
  };

  const handleSaveEditor = async (e: React.FormEvent) => {
    e.preventDefault();
    setEditorError('');
    const title = draftTitle.trim();
    const body = draftBody.trim();
    if (!title) {
      setEditorError('يرجى كتابة عنوان القالب.');
      return;
    }
    if (!body) {
      setEditorError('يرجى كتابة نص القالب.');
      return;
    }

    setSavingTpl(true);
    try {
      let nextList: CustomWhatsAppTemplate[];
      let targetTemplate: CustomWhatsAppTemplate;

      if (editorMode === 'new') {
        targetTemplate = {
          id: `tpl_${Date.now()}`,
          title,
          subtitle: draftSubtitle.trim() || 'قالب رسالة مخصص',
          body,
        };
        nextList = [...activeTemplates, targetTemplate];
      } else {
        targetTemplate = {
          ...currentTpl,
          title,
          subtitle: draftSubtitle.trim() || currentTpl.subtitle || 'قالب رسالة مخصص',
          body,
        };
        nextList = activeTemplates.map((t) => (t.id === currentTpl.id ? targetTemplate : t));
      }

      await onSaveTemplates(nextList);
      setSelectedId(targetTemplate.id);
      setMessageText(renderWhatsAppTemplate(targetTemplate, record));
      setEditorMode('none');
    } finally {
      setSavingTpl(false);
    }
  };

  const handleDeleteCurrent = async () => {
    if (activeTemplates.length <= 1 || !currentTpl) return;
    setSavingTpl(true);
    try {
      const nextList = activeTemplates.filter((t) => t.id !== currentTpl.id);
      await onSaveTemplates(nextList);
      const fallback = nextList[0];
      setSelectedId(fallback.id);
      setMessageText(renderWhatsAppTemplate(fallback, record));
      setEditorMode('none');
    } finally {
      setSavingTpl(false);
    }
  };

  const handleRestoreDefaults = async () => {
    setSavingTpl(true);
    try {
      await onSaveTemplates(DEFAULT_WHATSAPP_TEMPLATES);
      const first = DEFAULT_WHATSAPP_TEMPLATES[0];
      setSelectedId(first.id);
      setMessageText(renderWhatsAppTemplate(first, record));
      setEditorMode('none');
    } finally {
      setSavingTpl(false);
    }
  };

  const hasValidPhone = Boolean(getWhatsAppNumber(record.phone));
  const personalWaHref = hasValidPhone ? buildPersonalWhatsAppUrl(record.phone, messageText) : '';
  const webWaHref = hasValidPhone ? buildWebWhatsAppUrl(record.phone, messageText) : '';

  const handleSentClick = () => {
    if (logToHistory) {
      onLogWhatsAppSent(record, currentTpl?.title || 'رسالة واتساب');
    }
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/55 backdrop-blur-xs p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-lg max-h-[92vh] flex flex-col rounded-t-3xl sm:rounded-2xl bg-white border border-slate-200 shadow-2xl overflow-hidden"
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
          {/* Dynamic Template Selector + Direct Servant Controls */}
          <div>
            <div className="flex items-center justify-between gap-2 mb-2">
              <p className="text-xs font-bold text-slate-600">قوالب الرسائل الجاهزة:</p>
              <div className="flex items-center gap-1.5">
                {editorMode === 'none' && currentTpl && (
                  <button
                    type="button"
                    onClick={openEditCurrent}
                    className="px-2.5 py-1 rounded-lg border border-slate-200 bg-white text-[11px] font-bold text-slate-700 hover:bg-slate-100 flex items-center gap-1 cursor-pointer"
                  >
                    <Edit3 className="w-3 h-3" />
                    <span>تعديل القالب</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={openNewTemplate}
                  className="px-2.5 py-1 rounded-lg bg-blue-900/10 text-[11px] font-bold text-blue-950 hover:bg-blue-900/15 flex items-center gap-1 cursor-pointer"
                >
                  <Plus className="w-3 h-3" />
                  <span>قالب جديد</span>
                </button>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2 max-h-44 overflow-y-auto pr-0.5">
              {activeTemplates.map((tpl) => {
                const active = selectedId === tpl.id && editorMode !== 'new';
                return (
                  <button
                    key={tpl.id}
                    type="button"
                    onClick={() => handleSelectTemplate(tpl)}
                    className={`min-h-[52px] text-right rounded-xl border px-3 py-2 transition-all cursor-pointer ${
                      active
                        ? 'border-blue-900 bg-blue-900/5 text-blue-950'
                        : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300'
                    }`}
                  >
                    <p className="text-xs font-bold truncate">{tpl.title}</p>
                    {tpl.subtitle && (
                      <p className="text-[10px] text-slate-500 mt-0.5 line-clamp-1">{tpl.subtitle}</p>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Inline Template Editor for Direct Customization */}
          {editorMode !== 'none' ? (
            <form
              onSubmit={handleSaveEditor}
              className="rounded-2xl border border-blue-900/20 bg-blue-50/40 p-4 space-y-3"
            >
              <div className="flex items-center justify-between gap-2">
                <h4 className="text-xs sm:text-sm font-bold text-blue-950">
                  {editorMode === 'new' ? 'إضافة قالب رسالة جديد' : `تعديل قالب: ${currentTpl?.title}`}
                </h4>
                <button
                  type="button"
                  onClick={() => {
                    setEditorMode('none');
                    setEditorError('');
                  }}
                  className="text-xs font-semibold text-slate-500 hover:text-slate-800 cursor-pointer"
                >
                  إلغاء
                </button>
              </div>

              <div className="space-y-2.5">
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">
                    عنوان القالب
                  </label>
                  <input
                    type="text"
                    required
                    value={draftTitle}
                    onChange={(e) => setDraftTitle(e.target.value)}
                    placeholder="مثال: دعوة للاجتماع أو تهنئة عيد"
                    className="w-full min-h-[40px] rounded-xl border border-slate-300 bg-white px-3 text-xs sm:text-sm text-slate-900 focus:border-blue-900 focus:outline-none"
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <label className="text-[11px] font-bold text-slate-700">
                      نص القالب (يُستبدل {'{الاسم}'} تلقائياً باسم الشاب)
                    </label>
                    <button
                      type="button"
                      onClick={() => setDraftBody((prev) => `${prev}{الاسم}`)}
                      className="px-2 py-0.5 rounded-md bg-blue-900/10 text-blue-950 text-[11px] font-bold hover:bg-blue-900/15 cursor-pointer"
                    >
                      + {'{الاسم}'}
                    </button>
                  </div>
                  <textarea
                    rows={4}
                    required
                    value={draftBody}
                    onChange={(e) => setDraftBody(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 bg-white p-3 text-xs sm:text-sm leading-relaxed text-slate-900 focus:border-blue-900 focus:outline-none"
                  />
                </div>
              </div>

              {editorError && <p className="text-xs font-semibold text-rose-700">{editorError}</p>}

              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                <div className="flex items-center gap-2">
                  <button
                    type="submit"
                    disabled={savingTpl}
                    className="min-h-[40px] px-4 rounded-xl bg-blue-900 text-white text-xs font-bold hover:bg-blue-800 disabled:opacity-60 flex items-center gap-1.5 cursor-pointer"
                  >
                    <Check className="w-3.5 h-3.5" />
                    <span>{savingTpl ? 'جاري الحفظ...' : 'حفظ القالب'}</span>
                  </button>
                  {editorMode === 'edit' && activeTemplates.length > 1 && (
                    <button
                      type="button"
                      disabled={savingTpl}
                      onClick={() => void handleDeleteCurrent()}
                      className="min-h-[40px] px-3 rounded-xl border border-rose-200 bg-white text-rose-700 text-xs font-bold hover:bg-rose-50 flex items-center gap-1 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>حذف</span>
                    </button>
                  )}
                </div>

                <button
                  type="button"
                  disabled={savingTpl}
                  onClick={() => void handleRestoreDefaults()}
                  className="text-[11px] font-semibold text-slate-500 hover:text-blue-900 flex items-center gap-1 cursor-pointer"
                >
                  <RotateCcw className="w-3 h-3" />
                  <span>استعادة الافتراضي</span>
                </button>
              </div>
            </form>
          ) : (
            <>
              {/* Editable Live Message Preview */}
              <div>
                <label
                  htmlFor="wa-message-body"
                  className="block text-xs font-semibold text-slate-500 mb-1.5"
                >
                  نص الرسالة (جاهز للإرسال ويمكنك التعديل عليه مباشرة):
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
                <span>إضافة سجل تلقائي في سجل التواصل عند فتح واتساب</span>
              </label>
            </>
          )}
        </div>

        {editorMode === 'none' && (
          <div className="px-5 py-4 border-t border-slate-200 bg-slate-50 space-y-2 pb-safe">
            {hasValidPhone ? (
              <>
                <a
                  href={personalWaHref}
                  target={personalWaHref.startsWith('http') ? '_blank' : undefined}
                  rel={personalWaHref.startsWith('http') ? 'noopener noreferrer' : undefined}
                  onClick={handleSentClick}
                  className="w-full min-h-[48px] flex items-center justify-center gap-2 rounded-xl bg-emerald-600 text-white text-sm font-bold hover:bg-emerald-700 transition-colors"
                >
                  <MessageCircle className="w-4 h-4 shrink-0" />
                  <span>إرسال عبر الواتساب العادي (الشخصي)</span>
                </a>
                <div className="text-center">
                  <a
                    href={webWaHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={handleSentClick}
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-500 hover:text-blue-900"
                  >
                    <ExternalLink className="w-3 h-3" />
                    <span>فتح عبر المتصفح / واتساب ويب (بديل)</span>
                  </a>
                </div>
              </>
            ) : (
              <span className="w-full min-h-[48px] flex items-center justify-center rounded-xl bg-slate-200 text-slate-500 text-sm font-semibold">
                لا يوجد رقم هاتف صالح
              </span>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

