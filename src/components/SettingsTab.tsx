import React, { useState } from 'react';
import {
  Check,
  Database,
  Edit3,
  KeyRound,
  MessageCircle,
  Plus,
  RotateCcw,
  Smartphone,
  Trash2,
} from 'lucide-react';
import type { AppSettings, CustomWhatsAppTemplate } from '../types/visitation';
import { DEFAULT_WHATSAPP_TEMPLATES, normalizeDigits } from '../utils/helpers';
import { PWAInstallButton } from './PWAInstallButton';

interface SettingsTabProps {
  settings: AppSettings;
  isOnlineDatabase: boolean;
  onUpdateAdminPin: (newPin: string) => Promise<void>;
  onUpdateTemplates: (templates: CustomWhatsAppTemplate[]) => Promise<void>;
  onOpenSqlModal: () => void;
  onResetSampleData: () => Promise<void>;
}

export const SettingsTab: React.FC<SettingsTabProps> = ({
  settings,
  isOnlineDatabase,
  onUpdateAdminPin,
  onUpdateTemplates,
  onOpenSqlModal,
  onResetSampleData,
}) => {
  const [newAdminPin, setNewAdminPin] = useState(settings.admin_pin || '1234');
  const [pinSaved, setPinSaved] = useState(false);
  const [pinError, setPinError] = useState('');
  const [confirmReset, setConfirmReset] = useState(false);

  // WhatsApp Templates Editor state
  const templates =
    settings.whatsapp_templates && settings.whatsapp_templates.length > 0
      ? settings.whatsapp_templates
      : DEFAULT_WHATSAPP_TEMPLATES;
  const [editingId, setEditingId] = useState<string | null>(null);
  const [tplTitle, setTplTitle] = useState('');
  const [tplSubtitle, setTplSubtitle] = useState('');
  const [tplBody, setTplBody] = useState('');
  const [tplError, setTplError] = useState('');
  const [savingTpl, setSavingTpl] = useState(false);

  const handleSaveAdminPin = async (e: React.FormEvent) => {
    e.preventDefault();
    setPinError('');
    const clean = normalizeDigits(newAdminPin).trim();
    if (clean.length < 4) {
      setPinError('يجب أن يتكون الرقم السري من 4 أرقام على الأقل.');
      return;
    }
    await onUpdateAdminPin(clean);
    setPinSaved(true);
    setTimeout(() => setPinSaved(false), 2500);
  };

  const startNewTemplate = () => {
    setEditingId('__new__');
    setTplTitle('');
    setTplSubtitle('');
    setTplBody('سلام ونعمة يا {الاسم} 🤍\n');
    setTplError('');
  };

  const startEditTemplate = (tpl: CustomWhatsAppTemplate) => {
    setEditingId(tpl.id);
    setTplTitle(tpl.title);
    setTplSubtitle(tpl.subtitle || '');
    setTplBody(tpl.body);
    setTplError('');
  };

  const cancelTemplateEdit = () => {
    setEditingId(null);
    setTplTitle('');
    setTplSubtitle('');
    setTplBody('');
    setTplError('');
  };

  const handleSaveTemplate = async (e: React.FormEvent) => {
    e.preventDefault();
    setTplError('');
    const title = tplTitle.trim();
    const body = tplBody.trim();
    if (!title) {
      setTplError('يرجى كتابة عنوان للقالب.');
      return;
    }
    if (!body) {
      setTplError('يرجى كتابة نص الرسالة.');
      return;
    }

    setSavingTpl(true);
    try {
      let updatedList: CustomWhatsAppTemplate[];
      if (editingId === '__new__') {
        const created: CustomWhatsAppTemplate = {
          id: `tpl_${Date.now()}`,
          title,
          subtitle: tplSubtitle.trim() || 'رسالة مخصصة من أمين الخدمة',
          body,
        };
        updatedList = [...templates, created];
      } else {
        updatedList = templates.map((t) =>
          t.id === editingId
            ? {
                ...t,
                title,
                subtitle: tplSubtitle.trim() || 'رسالة افتقاد مخصصة',
                body,
              }
            : t
        );
      }
      await onUpdateTemplates(updatedList);
      cancelTemplateEdit();
    } finally {
      setSavingTpl(false);
    }
  };

  const handleDeleteTemplate = async (id: string) => {
    if (templates.length <= 1) return;
    setSavingTpl(true);
    try {
      await onUpdateTemplates(templates.filter((t) => t.id !== id));
      if (editingId === id) cancelTemplateEdit();
    } finally {
      setSavingTpl(false);
    }
  };

  const handleRestoreDefaultTemplates = async () => {
    setSavingTpl(true);
    try {
      await onUpdateTemplates(DEFAULT_WHATSAPP_TEMPLATES);
      cancelTemplateEdit();
    } finally {
      setSavingTpl(false);
    }
  };

  return (
    <div className="space-y-6 max-w-3xl">
      <div>
        <h2 className="text-xl font-bold text-slate-900">إعدادات النظام وقوالب الرسائل</h2>
        <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
          تخصيص قوالب رسائل الواتساب، تغيير الرقم السري لأمين الخدمة، وتجهيز قاعدة بيانات Supabase
        </p>
      </div>

      {/* Custom WhatsApp Templates Manager */}
      <section className="bg-white rounded-2xl border border-slate-200/90 p-5 sm:p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-emerald-600/10 text-emerald-700 flex items-center justify-center shrink-0">
              <MessageCircle className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900">قوالب رسائل واتساب للخدام</h3>
              <p className="text-xs text-slate-500 mt-0.5">
                أضف رسائل جاهزة للأعياد أو المناسبات أو الدعوات — استخدم <code className="font-code text-blue-900 font-bold">{'{الاسم}'}</code> لإدراج اسم الشاب تلقائياً
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={startNewTemplate}
            className="min-h-[42px] px-4 rounded-xl bg-emerald-600 text-white text-xs sm:text-sm font-bold hover:bg-emerald-700 transition-colors flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="w-4 h-4 shrink-0" />
            <span>قالب جديد</span>
          </button>
        </div>

        {/* Add / Edit Template Form */}
        {editingId && (
          <form
            onSubmit={handleSaveTemplate}
            className="rounded-2xl border border-emerald-200 bg-emerald-50/40 p-4 space-y-3"
          >
            <div className="flex items-center justify-between">
              <h4 className="text-sm font-bold text-emerald-950">
                {editingId === '__new__' ? 'إضافة قالب رسالة جديد' : 'تعديل قالب الرسالة'}
              </h4>
              <button
                type="button"
                onClick={cancelTemplateEdit}
                className="text-xs font-semibold text-slate-500 hover:text-slate-800 cursor-pointer"
              >
                إلغاء
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  عنوان القالب (مثال: تهنئة عيد / دعوة نهضة)
                </label>
                <input
                  type="text"
                  required
                  value={tplTitle}
                  onChange={(e) => setTplTitle(e.target.value)}
                  placeholder="مثال: دعوة للاجتماع الروحي"
                  className="w-full min-h-[42px] rounded-xl border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-blue-900 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  وصف مختصر للخادم (اختياري)
                </label>
                <input
                  type="text"
                  value={tplSubtitle}
                  onChange={(e) => setTplSubtitle(e.target.value)}
                  placeholder="مثال: رسالة سريعة لتذكير الشباب بموعد الاجتماع"
                  className="w-full min-h-[42px] rounded-xl border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-blue-900 focus:outline-none"
                />
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between gap-2 mb-1">
                <label className="text-xs font-bold text-slate-700">نص الرسالة</label>
                <button
                  type="button"
                  onClick={() => setTplBody((prev) => `${prev}{الاسم}`)}
                  className="px-2.5 py-1 rounded-lg bg-blue-900/10 text-blue-950 text-[11px] font-bold hover:bg-blue-900/15 transition-colors cursor-pointer"
                >
                  + إدراج {'{الاسم}'}
                </button>
              </div>
              <textarea
                rows={4}
                required
                value={tplBody}
                onChange={(e) => setTplBody(e.target.value)}
                placeholder="اكتب نص الرسالة هنا... مثال: سلام ونعمة يا {الاسم} 🤍"
                className="w-full rounded-xl border border-slate-300 bg-white p-3 text-sm leading-relaxed text-slate-900 focus:border-blue-900 focus:outline-none"
              />
            </div>

            {tplError && <p className="text-xs font-semibold text-rose-700">{tplError}</p>}

            <div className="flex items-center gap-2">
              <button
                type="submit"
                disabled={savingTpl}
                className="min-h-[42px] px-5 rounded-xl bg-blue-900 text-white text-xs sm:text-sm font-bold hover:bg-blue-800 disabled:opacity-60 transition-colors cursor-pointer"
              >
                {savingTpl ? 'جاري الحفظ...' : 'حفظ القالب'}
              </button>
              <button
                type="button"
                onClick={cancelTemplateEdit}
                className="min-h-[42px] px-4 rounded-xl border border-slate-300 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                إلغاء
              </button>
            </div>
          </form>
        )}

        {/* Current Templates List */}
        <div className="space-y-3">
          {templates.map((tpl) => (
            <div
              key={tpl.id}
              className="rounded-xl border border-slate-200 bg-slate-50/60 p-4 space-y-2"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-sm font-bold text-slate-900">{tpl.title}</p>
                  {tpl.subtitle && <p className="text-xs text-slate-500 mt-0.5">{tpl.subtitle}</p>}
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => startEditTemplate(tpl)}
                    className="min-h-[36px] px-3 rounded-lg border border-slate-200 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-100 flex items-center gap-1 cursor-pointer"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                    <span>تعديل</span>
                  </button>
                  {templates.length > 1 && (
                    <button
                      type="button"
                      disabled={savingTpl}
                      onClick={() => void handleDeleteTemplate(tpl.id)}
                      className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-500 hover:text-rose-700 hover:border-rose-200 hover:bg-rose-50 transition-colors cursor-pointer"
                      aria-label={`حذف القالب ${tpl.title}`}
                      title="حذف القالب"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
              <p className="text-xs text-slate-700 whitespace-pre-line bg-white rounded-lg border border-slate-200/80 p-3 leading-relaxed">
                {tpl.body}
              </p>
            </div>
          ))}
        </div>

        <div className="pt-1 flex justify-end">
          <button
            type="button"
            disabled={savingTpl}
            onClick={() => void handleRestoreDefaultTemplates()}
            className="text-xs font-semibold text-slate-500 hover:text-blue-900 flex items-center gap-1.5 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>استعادة القوالب الافتراضية</span>
          </button>
        </div>
      </section>

      {/* Admin PIN Settings */}
      <section className="bg-white rounded-2xl border border-slate-200/90 p-5 sm:p-6">
        <div className="flex items-center gap-3 mb-4">
          <div className="w-10 h-10 rounded-xl bg-blue-900/10 text-blue-900 flex items-center justify-center shrink-0">
            <KeyRound className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-base font-bold text-slate-900">الرقم السري لأمين الخدمة (Admin PIN)</h3>
            <p className="text-xs text-slate-500">يُستخدم للدخول لصلاحيات الإدارة والاستيراد والتحليلات</p>
          </div>
        </div>

        <form onSubmit={handleSaveAdminPin} className="flex flex-col sm:flex-row gap-3">
          <input
            type="text"
            inputMode="numeric"
            maxLength={8}
            value={newAdminPin}
            onChange={(e) => setNewAdminPin(e.target.value)}
            dir="ltr"
            className="flex-1 min-h-[46px] rounded-xl border border-slate-300 px-4 text-center font-code text-base font-bold tracking-[0.3em] text-slate-900 focus:border-blue-900 focus:outline-none focus:ring-2 focus:ring-blue-900/15"
          />
          <button
            type="submit"
            className="min-h-[46px] px-6 rounded-xl bg-blue-900 text-white text-sm font-bold hover:bg-blue-800 transition-colors flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer"
          >
            {pinSaved ? <Check className="w-4 h-4" /> : null}
            <span>{pinSaved ? 'تم تحديث الرقم السري' : 'حفظ الرقم السري'}</span>
          </button>
        </form>
        {pinError && <p className="text-xs text-rose-700 mt-2">{pinError}</p>}
      </section>

      {/* Supabase SQL Configuration */}
      <section className="bg-white rounded-2xl border border-slate-200/90 p-5 sm:p-6 space-y-4">
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-amber-600/10 text-amber-700 flex items-center justify-center shrink-0">
              <Database className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900">
                إعدادات قاعدة البيانات (Supabase SQL)
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                {isOnlineDatabase
                  ? 'التطبيق متصل حالياً بقاعدة بيانات Supabase للمزامنة الأونلاين.'
                  : 'يعمل حالياً في وضع المعاينة المحلي (localStorage). اربط Supabase عبر متغيرات البيئة في Vercel.'}
              </p>
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={onOpenSqlModal}
          className="min-h-[46px] px-5 rounded-xl bg-slate-900 text-white text-sm font-bold hover:bg-slate-800 transition-colors flex items-center gap-2 cursor-pointer"
        >
          <Database className="w-4 h-4" />
          <span>عرض ونسخ كود إنشاء الجداول (Supabase SQL)</span>
        </button>
      </section>

      {/* PWA Installation Section */}
      <section className="bg-white rounded-2xl border border-slate-200/90 p-5 sm:p-6 space-y-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-blue-900/10 text-blue-900 flex items-center justify-center shrink-0">
            <Smartphone className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-base font-bold text-slate-900">تثبيت تطبيق راعِينا على الهاتف (PWA)</h3>
            <p className="text-xs text-slate-500 mt-0.5">
              يمكن للخدام تثبيت التطبيق على الشاشة الرئيسية لأندرويد وآيفون للوصول السريع بملء الشاشة.
            </p>
          </div>
        </div>
        <div className="max-w-xs">
          <PWAInstallButton variant="full" showFallbackHint />
        </div>
      </section>

      {/* Reset Local Sample Data (Preview Mode Only) */}
      {!isOnlineDatabase && (
        <section className="bg-white rounded-2xl border border-slate-200/90 p-5 sm:p-6">
          <h3 className="text-base font-bold text-slate-900">بيانات المعاينة المحلية</h3>
          <p className="text-xs text-slate-500 mt-1 mb-4">
            في وضع المعاينة المحلي، يمكنك استعادة البيانات التجريبية الافتراضية في أي وقت.
          </p>
          {!confirmReset ? (
            <button
              type="button"
              onClick={() => setConfirmReset(true)}
              className="min-h-[44px] px-4 rounded-xl border border-slate-300 text-xs sm:text-sm font-semibold text-slate-700 hover:bg-slate-50 flex items-center gap-2 cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              <span>استعادة البيانات التجريبية الافتراضية</span>
            </button>
          ) : (
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={async () => {
                  await onResetSampleData();
                  setConfirmReset(false);
                }}
                className="min-h-[44px] px-4 rounded-xl bg-rose-700 text-white text-xs sm:text-sm font-bold hover:bg-rose-800 cursor-pointer"
              >
                تأكيد الاستعادة
              </button>
              <button
                type="button"
                onClick={() => setConfirmReset(false)}
                className="min-h-[44px] px-4 rounded-xl border border-slate-300 text-xs sm:text-sm font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                إلغاء
              </button>
            </div>
          )}
        </section>
      )}
    </div>
  );
};

