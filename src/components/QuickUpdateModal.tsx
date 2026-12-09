import React, { useEffect, useState } from 'react';
import {
  Archive,
  ArchiveRestore,
  Briefcase,
  Cake,
  Calendar,
  CalendarCheck,
  Check,
  CheckCircle2,
  ChevronDown,
  ClipboardEdit,
  Clock,
  FileText,
  Flag,
  Heart,
  History,
  Home,
  MapPin,
  MessageCircle,
  Phone,
  Plus,
  Save,
  Trash2,
  UserCheck,
  X,
} from 'lucide-react';
import {
  ABSENCE_REASON_CHIPS,
  ARCHIVE_REASON_CHIPS,
  EMIRATE_CHIPS,
  IN_OUT_UAE_OPTIONS,
  RESIDENCY_OPTIONS,
  TIME_IN_COUNTRY_CHIPS,
  YES_NO_OPTIONS,
  type CallHistoryEntry,
  type FollowUpType,
  type YouthPriority,
  type YouthRecord,
} from '../types/visitation';
import { addDaysToToday, formatArabicDateTime, formatPhoneDisplay } from '../utils/helpers';

export type YouthModalTab = 'details' | 'timeline';

interface QuickUpdateModalProps {
  record: YouthRecord | null;
  initialTab?: YouthModalTab;
  isAdmin: boolean;
  allServants: string[];
  actorName: string;
  saving: boolean;
  onClose: () => void;
  onSave: (
    updated: YouthRecord,
    options?: { keepOpen?: boolean; toastMessage?: string }
  ) => Promise<void>;
}

const FOLLOWUP_TYPES: Array<{
  key: FollowUpType;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  activeClass: string;
  defaultNote: string;
}> = [
  {
    key: 'call',
    label: 'مكالمة',
    icon: Phone,
    activeClass: 'border-blue-900 bg-blue-900 text-white',
    defaultNote: 'مكالمة هاتفية للاطمئنان على الشاب',
  },
  {
    key: 'whatsapp',
    label: 'واتساب',
    icon: MessageCircle,
    activeClass: 'border-emerald-700 bg-emerald-700 text-white',
    defaultNote: 'تواصل عبر رسالة واتساب',
  },
  {
    key: 'visit',
    label: 'زيارة',
    icon: Home,
    activeClass: 'border-amber-600 bg-amber-600 text-white',
    defaultNote: 'تمت زيارة الشاب والاطمئنان عليه',
  },
  {
    key: 'attendance',
    label: 'حضور اجتماع',
    icon: CalendarCheck,
    activeClass: 'border-emerald-700 bg-emerald-700 text-white',
    defaultNote: 'حضر اجتماع الشباب',
  },
  {
    key: 'note',
    label: 'ملاحظة',
    icon: FileText,
    activeClass: 'border-slate-800 bg-slate-800 text-white',
    defaultNote: 'ملاحظة متابعة',
  },
];

function getEntryMeta(entry: CallHistoryEntry) {
  if (entry.type === 'attendance') {
    return {
      label: 'حضور اجتماع',
      icon: CalendarCheck,
      tone: 'text-emerald-800',
      iconBg: 'bg-emerald-100 text-emerald-800',
    };
  }
  if (entry.type === 'visit') {
    return {
      label: 'زيارة افتقاد',
      icon: Home,
      tone: 'text-amber-800',
      iconBg: 'bg-amber-100 text-amber-800',
    };
  }
  if (entry.type === 'whatsapp' || entry.note.includes('واتساب')) {
    return {
      label: 'واتساب',
      icon: MessageCircle,
      tone: 'text-emerald-700',
      iconBg: 'bg-emerald-50 text-emerald-700',
    };
  }
  if (entry.type === 'call') {
    return {
      label: 'مكالمة',
      icon: Phone,
      tone: 'text-blue-900',
      iconBg: 'bg-blue-900/10 text-blue-900',
    };
  }
  if (entry.type === 'note') {
    return {
      label: 'ملاحظة',
      icon: FileText,
      tone: 'text-slate-700',
      iconBg: 'bg-slate-100 text-slate-700',
    };
  }
  return {
    label: 'تحديث متابعة',
    icon: ClipboardEdit,
    tone: 'text-blue-900',
    iconBg: 'bg-slate-100 text-blue-900',
  };
}

export const QuickUpdateModal: React.FC<QuickUpdateModalProps> = ({
  record,
  initialTab = 'details',
  isAdmin,
  allServants,
  actorName,
  saving,
  onClose,
  onSave,
}) => {
  const [activeTab, setActiveTab] = useState<YouthModalTab>(initialTab);

  // Profile / Qualitative fields state
  const [assignedServant, setAssignedServant] = useState('');
  const [inOrOutUae, setInOrOutUae] = useState('');
  const [emirateArea, setEmirateArea] = useState('');
  const [absenceReason, setAbsenceReason] = useState('');
  const [anotherChurchChoice, setAnotherChurchChoice] = useState<'نعم' | 'لا' | ''>('');
  const [anotherChurchName, setAnotherChurchName] = useState('');
  const [residencyStatus, setResidencyStatus] = useState('');
  const [visitRequired, setVisitRequired] = useState('');
  const [visitDate, setVisitDate] = useState('');
  const [visitCompanion, setVisitCompanion] = useState('');
  const [visitMapUrl, setVisitMapUrl] = useState('');
  const [nextFollowUpDate, setNextFollowUpDate] = useState('');
  const [prayerRequest, setPrayerRequest] = useState('');
  const [priority, setPriority] = useState<YouthPriority>('normal');
  const [birthDate, setBirthDate] = useState('');
  const [job, setJob] = useState('');
  const [timeInCountry, setTimeInCountry] = useState('');
  const [confessionFather, setConfessionFather] = useState('');
  const [notes, setNotes] = useState('');
  const [quickSaveNote, setQuickSaveNote] = useState('');

  // Archive request / action state
  const [showArchiveForm, setShowArchiveForm] = useState(false);
  const [archiveReasonDraft, setArchiveReasonDraft] = useState('');
  const [archiveError, setArchiveError] = useState('');

  // Follow-up & Attendance composer state
  const [followUpType, setFollowUpType] = useState<FollowUpType>('call');
  const [eventDate, setEventDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [followUpText, setFollowUpText] = useState('');
  const [syncAttendanceStats, setSyncAttendanceStats] = useState(true);
  const [historyFilter, setHistoryFilter] = useState<'all' | 'attendance' | 'followups'>('all');

  const recordCode = record?.youth_code;

  useEffect(() => {
    if (!record) return;
    setActiveTab(initialTab);
    setAssignedServant(record.servant_name || '');
    setInOrOutUae(record.in_or_out_uae || '');
    setEmirateArea(record.emirate_area || '');
    setAbsenceReason(record.absence_reason || '');
    setResidencyStatus(record.residency_status || '');
    setVisitRequired(record.visit_required || 'لا');
    setVisitDate(record.visit_date || '');
    setVisitCompanion(record.visit_companion || '');
    setVisitMapUrl(record.visit_map_url || '');
    setNextFollowUpDate(record.next_followup_date || '');
    setPrayerRequest(record.prayer_request || '');
    setPriority(record.priority || 'normal');
    setBirthDate(record.birth_date || '');
    setJob(record.job || '');
    setTimeInCountry(record.time_in_country || '');
    setConfessionFather(record.confession_father || '');
    setNotes(record.notes || '');
    setQuickSaveNote('');
    setShowArchiveForm(false);
    setArchiveReasonDraft(record.archive_reason || '');
    setArchiveError('');
    setFollowUpType('call');
    setEventDate(new Date().toISOString().slice(0, 10));
    setFollowUpText('');
    setSyncAttendanceStats(true);
    setHistoryFilter('all');

    const rawChurch = (record.another_church || '').trim();
    if (!rawChurch) {
      setAnotherChurchChoice('');
      setAnotherChurchName('');
    } else if (rawChurch === 'لا') {
      setAnotherChurchChoice('لا');
      setAnotherChurchName('');
    } else if (rawChurch.startsWith('نعم')) {
      setAnotherChurchChoice('نعم');
      setAnotherChurchName(rawChurch.replace(/^نعم\s*[-–:]?\s*/, '').trim());
    } else {
      setAnotherChurchChoice('نعم');
      setAnotherChurchName(rawChurch);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [recordCode, initialTab]);

  if (!record) return null;

  const historyList = record.call_history || [];
  const attendanceLogCount = historyList.filter((e) => e.type === 'attendance').length;

  const filteredHistory = historyList.filter((entry) => {
    if (historyFilter === 'attendance') return entry.type === 'attendance';
    if (historyFilter === 'followups') return entry.type !== 'attendance';
    return true;
  });

  const handleSelectEmirate = (emirate: string) => {
    if (!emirateArea.trim()) {
      setEmirateArea(emirate);
      return;
    }
    const existingEmirate = EMIRATE_CHIPS.find((c) => emirateArea.startsWith(c));
    if (existingEmirate) {
      const rest = emirateArea.slice(existingEmirate.length).replace(/^\s*[-–]\s*/, '').trim();
      setEmirateArea(rest ? `${emirate} - ${rest}` : emirate);
    } else {
      setEmirateArea(`${emirate} - ${emirateArea.trim()}`);
    }
  };

  const handleSaveProfileDetails = async (e: React.FormEvent) => {
    e.preventDefault();
    const formattedAnotherChurch =
      anotherChurchChoice === 'نعم'
        ? anotherChurchName.trim()
          ? `نعم - ${anotherChurchName.trim()}`
          : 'نعم'
        : anotherChurchChoice === 'لا'
        ? 'لا'
        : '';

    const finalServant = isAdmin && assignedServant.trim() ? assignedServant.trim() : record.servant_name;
    const servantChanged = finalServant !== record.servant_name;

    const summaryPieces = [
      servantChanged ? `نقل للخادم: ${finalServant}` : null,
      inOrOutUae || null,
      emirateArea ? `المنطقة: ${emirateArea}` : null,
      absenceReason ? `السبب: ${absenceReason}` : null,
      visitRequired === 'نعم' ? 'مطلوب زيارة' : null,
      nextFollowUpDate ? `المتابعة القادمة: ${nextFollowUpDate}` : null,
    ].filter(Boolean);

    const newLogEntry: CallHistoryEntry = {
      date: new Date().toISOString(),
      eventDate: new Date().toISOString().slice(0, 10),
      servant: actorName,
      type: 'update',
      note:
        quickSaveNote.trim() ||
        (summaryPieces.length > 0 ? `تحديث بيانات: ${summaryPieces.join(' · ')}` : 'تم تحديث بيانات الشاب'),
    };

    const updatedRecord: YouthRecord = {
      ...record,
      servant_name: finalServant,
      in_or_out_uae: inOrOutUae.trim(),
      emirate_area: emirateArea.trim(),
      absence_reason: absenceReason.trim(),
      another_church: formattedAnotherChurch,
      residency_status: residencyStatus.trim(),
      visit_required: visitRequired.trim(),
      visit_date: visitRequired === 'نعم' ? visitDate.trim() : '',
      visit_companion: visitRequired === 'نعم' ? visitCompanion.trim() : '',
      visit_map_url: visitMapUrl.trim(),
      next_followup_date: nextFollowUpDate.trim(),
      prayer_request: prayerRequest.trim(),
      priority,
      birth_date: birthDate.trim(),
      job: job.trim(),
      time_in_country: timeInCountry.trim(),
      confession_father: confessionFather.trim(),
      notes: notes.trim(),
      call_history: [newLogEntry, ...historyList],
      updated_at: new Date().toISOString(),
    };

    await onSave(updatedRecord, {
      keepOpen: true,
      toastMessage: `تم حفظ تحديث ${record.youth_name} وإضافته لسجل المتابعة.`,
    });
    setQuickSaveNote('');
    setActiveTab('timeline');
  };

  const handleRequestArchive = async () => {
    const cleanReason = archiveReasonDraft.trim();
    if (!cleanReason) {
      setArchiveError('يرجى اختيار أو كتابة سبب نقل الشاب للأرشيف.');
      return;
    }
    setArchiveError('');
    const nowIso = new Date().toISOString();
    const today = nowIso.slice(0, 10);

    if (isAdmin) {
      const updatedRecord: YouthRecord = {
        ...record,
        archive_status: 'archived',
        archive_reason: cleanReason,
        archive_requested_by: actorName,
        archive_requested_at: today,
        archived_at: today,
        call_history: [
          {
            date: nowIso,
            eventDate: today,
            servant: actorName,
            type: 'update',
            note: `نقل الشاب للأرشيف مباشرة — السبب: ${cleanReason}`,
          },
          ...historyList,
        ],
        updated_at: nowIso,
      };
      await onSave(updatedRecord, {
        keepOpen: false,
        toastMessage: `تم نقل ${record.youth_name} إلى الأرشيف بنجاح.`,
      });
    } else {
      const updatedRecord: YouthRecord = {
        ...record,
        archive_status: 'pending_archive',
        archive_reason: cleanReason,
        archive_requested_by: actorName,
        archive_requested_at: today,
        call_history: [
          {
            date: nowIso,
            eventDate: today,
            servant: actorName,
            type: 'update',
            note: `طلب نقل للأرشيف (بانتظار موافقة أمين الخدمة) — السبب: ${cleanReason}`,
          },
          ...historyList,
        ],
        updated_at: nowIso,
      };
      await onSave(updatedRecord, {
        keepOpen: true,
        toastMessage: `تم إرسال طلب أرشفة ${record.youth_name} لأمين الخدمة للموافقة.`,
      });
      setShowArchiveForm(false);
    }
  };

  const handleApproveArchive = async () => {
    const nowIso = new Date().toISOString();
    const today = nowIso.slice(0, 10);
    const reasonText = record.archive_reason || archiveReasonDraft.trim() || 'موافقة أمين الخدمة';
    const updatedRecord: YouthRecord = {
      ...record,
      archive_status: 'archived',
      archive_reason: reasonText,
      archived_at: today,
      call_history: [
        {
          date: nowIso,
          eventDate: today,
          servant: actorName,
          type: 'update',
          note: `تمت الموافقة على نقل الشاب للأرشيف — السبب: ${reasonText}`,
        },
        ...historyList,
      ],
      updated_at: nowIso,
    };
    await onSave(updatedRecord, {
      keepOpen: false,
      toastMessage: `تمت الموافقة ونقل ${record.youth_name} إلى الأرشيف.`,
    });
  };

  const handleCancelOrRejectArchive = async () => {
    const nowIso = new Date().toISOString();
    const today = nowIso.slice(0, 10);
    const updatedRecord: YouthRecord = {
      ...record,
      archive_status: 'active',
      archive_reason: '',
      archive_requested_by: '',
      archive_requested_at: '',
      archived_at: '',
      call_history: [
        {
          date: nowIso,
          eventDate: today,
          servant: actorName,
          type: 'update',
          note: isAdmin
            ? 'تم رفض طلب الأرشفة وإبقاء الشاب في القائمة النشطة'
            : 'تم إلغاء طلب نقل الشاب للأرشيف',
        },
        ...historyList,
      ],
      updated_at: nowIso,
    };
    await onSave(updatedRecord, {
      keepOpen: true,
      toastMessage: isAdmin
        ? `تم رفض طلب الأرشفة وإبقاء ${record.youth_name} نشطاً.`
        : `تم إلغاء طلب أرشفة ${record.youth_name}.`,
    });
  };

  const handleRestoreFromArchive = async () => {
    const nowIso = new Date().toISOString();
    const today = nowIso.slice(0, 10);
    const updatedRecord: YouthRecord = {
      ...record,
      archive_status: 'active',
      archive_reason: '',
      archive_requested_by: '',
      archive_requested_at: '',
      archived_at: '',
      call_history: [
        {
          date: nowIso,
          eventDate: today,
          servant: actorName,
          type: 'update',
          note: 'تم استرجاع الشاب من الأرشيف إلى قائمة المتابعة النشطة',
        },
        ...historyList,
      ],
      updated_at: nowIso,
    };
    await onSave(updatedRecord, {
      keepOpen: false,
      toastMessage: `تم استرجاع ${record.youth_name} إلى قائمة المتابعة النشطة.`,
    });
  };

  const handleMarkVisitCompleted = async () => {
    const today = new Date().toISOString().slice(0, 10);
    const companionPart = visitCompanion.trim() ? ` بمرافقة ${visitCompanion.trim()}` : '';
    const visitEntry: CallHistoryEntry = {
      date: new Date().toISOString(),
      eventDate: visitDate || today,
      servant: actorName,
      type: 'visit',
      note: `تمت الزيارة المنزلية بنجاح${companionPart}.`,
    };

    setVisitRequired('لا');
    setVisitDate('');
    setVisitCompanion('');

    const updatedRecord: YouthRecord = {
      ...record,
      visit_required: 'لا',
      visit_date: '',
      visit_companion: '',
      visit_map_url: visitMapUrl.trim(),
      call_history: [visitEntry, ...historyList],
      updated_at: new Date().toISOString(),
    };

    await onSave(updatedRecord, {
      keepOpen: true,
      toastMessage: `تم تسجيل تمام زيارة ${record.youth_name} وإضافتها للسجل.`,
    });
    setActiveTab('timeline');
  };

  const handleAddFollowUpEntry = async (e: React.FormEvent) => {
    e.preventDefault();
    const chosenType = FOLLOWUP_TYPES.find((t) => t.key === followUpType) || FOLLOWUP_TYPES[0];
    const finalNote = followUpText.trim() || chosenType.defaultNote;
    const cleanDate = eventDate || new Date().toISOString().slice(0, 10);

    const newEntry: CallHistoryEntry = {
      date: new Date().toISOString(),
      eventDate: cleanDate,
      servant: actorName,
      type: followUpType,
      note: finalNote,
    };

    const updatedRecord: YouthRecord = {
      ...record,
      next_followup_date: nextFollowUpDate.trim(),
      call_history: [newEntry, ...historyList],
      updated_at: new Date().toISOString(),
    };

    if (followUpType === 'attendance' && syncAttendanceStats) {
      updatedRecord.attended_count = (record.attended_count || 0) + 1;
      updatedRecord.consecutive_absent = 0;
      if (!record.last_attendance || cleanDate >= record.last_attendance) {
        updatedRecord.last_attendance = cleanDate;
      }
      if (updatedRecord.attended_count > updatedRecord.total_weeks_2026) {
        updatedRecord.total_weeks_2026 = updatedRecord.attended_count;
      }
    }

    if (followUpType === 'visit' && record.visit_required === 'نعم') {
      updatedRecord.visit_required = 'لا';
      updatedRecord.visit_date = '';
      updatedRecord.visit_companion = '';
    }

    await onSave(updatedRecord, {
      keepOpen: true,
      toastMessage:
        followUpType === 'attendance'
          ? `تم تسجيل حضور ${record.youth_name} في سجل المتابعة.`
          : `تمت إضافة المتابعة الجديدة لسجل ${record.youth_name}.`,
    });
    setFollowUpText('');
  };

  const handleDeleteHistoryEntry = async (indexToDelete: number) => {
    const targetEntry = filteredHistory[indexToDelete];
    const nextHistory = historyList.filter((item) => item !== targetEntry);
    const updatedRecord: YouthRecord = {
      ...record,
      call_history: nextHistory,
      updated_at: new Date().toISOString(),
    };
    await onSave(updatedRecord, {
      keepOpen: true,
      toastMessage: 'تم حذف السجل من تاريخ المتابعة.',
    });
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/55 backdrop-blur-xs p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-2xl max-h-[92vh] flex flex-col rounded-t-3xl sm:rounded-2xl bg-white border border-slate-200 shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="w-10 h-1.5 bg-slate-300 rounded-full mx-auto mt-3 sm:hidden" />

        {/* Modal Header */}
        <div className="px-5 pt-4 pb-3 border-b border-slate-200 space-y-3">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <h3 className="text-base sm:text-lg font-bold text-slate-900 truncate">
                ملف المخدوم — {record.youth_name}
              </h3>
              <p className="text-xs text-slate-500 mt-0.5 flex flex-wrap items-center gap-x-2">
                <span className="font-code text-slate-700 font-semibold">#{record.youth_code}</span>
                <span aria-hidden="true">·</span>
                <span dir="ltr" className="font-code">
                  {formatPhoneDisplay(record.phone)}
                </span>
                <span aria-hidden="true">·</span>
                <span className="tabular-nums">
                  {record.consecutive_absent > 0
                    ? `انقطاع ${record.consecutive_absent} أسابيع`
                    : 'منتظم'}
                </span>
                <span aria-hidden="true">·</span>
                <span className="tabular-nums">حضور {record.attended_count}</span>
              </p>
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

          {/* 2-Tab Navigation inside Youth Profile */}
          <div role="tablist" className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-slate-100">
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'details'}
              onClick={() => setActiveTab('details')}
              className={`min-h-[40px] flex items-center justify-center gap-2 rounded-lg text-xs sm:text-sm font-bold transition-all cursor-pointer ${
                activeTab === 'details'
                  ? 'bg-white text-blue-950 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <ClipboardEdit className="w-4 h-4 shrink-0" />
              <span>تحديث البيانات</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'timeline'}
              onClick={() => setActiveTab('timeline')}
              className={`min-h-[40px] flex items-center justify-center gap-2 rounded-lg text-xs sm:text-sm font-bold transition-all cursor-pointer ${
                activeTab === 'timeline'
                  ? 'bg-white text-blue-950 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <History className="w-4 h-4 shrink-0" />
              <span>سجل المتابعة والحضور</span>
              <span className="font-code text-[11px] px-1.5 py-0.5 rounded-md bg-blue-900/10 text-blue-900 tabular-nums">
                {historyList.length}
              </span>
            </button>
          </div>
        </div>

        {/* TAB 1: Profile, Follow-up Date, Home Visit Coordination & Prayer Request */}
        {activeTab === 'details' && (
          <>
            <form
              id="quick-update-form"
              onSubmit={handleSaveProfileDetails}
              className="p-5 overflow-y-auto space-y-5 flex-1"
            >
              {/* Admin Only: Reassign Servant */}
              {isAdmin && (
                <div className="rounded-xl bg-slate-50 border border-slate-200/80 p-3.5">
                  <label
                    htmlFor="reassign-servant-select"
                    className="flex items-center gap-1.5 text-xs font-bold text-blue-950 mb-2"
                  >
                    <UserCheck className="w-4 h-4 text-blue-900" />
                    <span>الخادم المسؤول (يمكن النقل لخادم آخر مباشرة)</span>
                  </label>
                  <div className="relative">
                    <select
                      id="reassign-servant-select"
                      value={assignedServant}
                      onChange={(e) => setAssignedServant(e.target.value)}
                      className="w-full min-h-[44px] appearance-none rounded-xl border border-slate-300 bg-white pr-3.5 pl-10 text-sm font-semibold text-slate-900 focus:border-blue-900 focus:outline-none"
                    >
                      {!allServants.includes(assignedServant) && assignedServant && (
                        <option value={assignedServant}>{assignedServant}</option>
                      )}
                      {allServants.map((s) => (
                        <option key={s} value={s}>
                          {s}
                        </option>
                      ))}
                    </select>
                    <ChevronDown className="w-4 h-4 text-slate-500 pointer-events-none absolute left-3 top-1/2 -translate-y-1/2" />
                  </div>
                </div>
              )}

              {/* 1. Next Follow-up Reminder Date */}
              <div>
                <p className="text-xs font-bold text-slate-700 mb-2 flex items-center gap-1.5">
                  <Calendar className="w-3.5 h-3.5 text-amber-600" />
                  <span>تاريخ المتابعة القادمة (تذكير للخادم)</span>
                </p>
                <div className="flex flex-wrap items-center gap-1.5 mb-2">
                  {[
                    { label: 'غداً', date: addDaysToToday(1) },
                    { label: 'بعد 3 أيام', date: addDaysToToday(3) },
                    { label: 'الأسبوع القادم', date: addDaysToToday(7) },
                  ].map((chip) => {
                    const active = nextFollowUpDate === chip.date;
                    return (
                      <button
                        key={chip.label}
                        type="button"
                        onClick={() => setNextFollowUpDate(active ? '' : chip.date)}
                        className={`min-h-[34px] px-3 rounded-xl border text-xs font-bold transition-colors cursor-pointer ${
                          active
                            ? 'border-amber-600 bg-amber-600 text-white'
                            : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                        }`}
                      >
                        {chip.label}
                      </button>
                    );
                  })}
                  {nextFollowUpDate && (
                    <button
                      type="button"
                      onClick={() => setNextFollowUpDate('')}
                      className="min-h-[34px] px-2.5 rounded-xl text-xs font-semibold text-slate-500 hover:text-rose-700 cursor-pointer"
                    >
                      مسح الموعد
                    </button>
                  )}
                </div>
                <input
                  type="date"
                  value={nextFollowUpDate}
                  onChange={(e) => setNextFollowUpDate(e.target.value)}
                  className="w-full min-h-[44px] rounded-xl border border-slate-300 px-3.5 text-sm font-code text-slate-900 focus:border-blue-900 focus:outline-none"
                />
              </div>

              {/* 2. Inside or Outside UAE */}
              <div>
                <p className="text-xs font-bold text-slate-700 mb-2">داخل أو خارج الإمارات</p>
                <div className="grid grid-cols-2 gap-2">
                  {IN_OUT_UAE_OPTIONS.map((opt) => {
                    const active = inOrOutUae === opt;
                    return (
                      <button
                        key={opt}
                        type="button"
                        onClick={() => setInOrOutUae(active ? '' : opt)}
                        className={`min-h-[44px] flex items-center justify-center gap-1.5 rounded-xl border text-sm font-bold transition-colors cursor-pointer ${
                          active
                            ? 'border-blue-900 bg-blue-900 text-white'
                            : 'border-slate-200 bg-slate-50 text-slate-700 hover:border-slate-300'
                        }`}
                      >
                        {active && <Check className="w-4 h-4" />}
                        <span>{opt}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* 3. Emirate & Area Quick Chips + Text Input */}
              <div>
                <p className="text-xs font-bold text-slate-700 mb-2">الإمارة والمنطقة الحالية</p>
                <div className="flex flex-wrap gap-1.5 mb-2.5">
                  {EMIRATE_CHIPS.map((emirate) => {
                    const active = emirateArea.startsWith(emirate);
                    return (
                      <button
                        key={emirate}
                        type="button"
                        onClick={() => handleSelectEmirate(emirate)}
                        className={`min-h-[38px] px-3 rounded-xl border text-xs font-bold transition-colors cursor-pointer ${
                          active
                            ? 'border-blue-900 bg-blue-900 text-white'
                            : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                        }`}
                      >
                        {emirate}
                      </button>
                    );
                  })}
                </div>
                <input
                  type="text"
                  value={emirateArea}
                  onChange={(e) => setEmirateArea(e.target.value)}
                  placeholder="مثال: دبي - النهدة أو الشارقة - التعاون"
                  className="w-full min-h-[44px] rounded-xl border border-slate-300 px-3.5 text-sm text-slate-900 focus:border-blue-900 focus:outline-none focus:ring-2 focus:ring-blue-900/15"
                />
              </div>

              {/* 4. Absence Reason Quick Chips + Text Input */}
              <div>
                <p className="text-xs font-bold text-slate-700 mb-2">سبب الغياب</p>
                <div className="flex flex-wrap gap-1.5 mb-2.5">
                  {ABSENCE_REASON_CHIPS.map((reason) => {
                    const active = absenceReason === reason;
                    return (
                      <button
                        key={reason}
                        type="button"
                        onClick={() => setAbsenceReason(active ? '' : reason)}
                        className={`min-h-[38px] px-3 rounded-xl border text-xs font-bold transition-colors cursor-pointer ${
                          active
                            ? 'border-amber-600 bg-amber-600 text-white'
                            : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                        }`}
                      >
                        {reason}
                      </button>
                    );
                  })}
                </div>
                <input
                  type="text"
                  value={absenceReason}
                  onChange={(e) => setAbsenceReason(e.target.value)}
                  placeholder="اختر من الأعلى أو اكتب السبب بالتفصيل..."
                  className="w-full min-h-[44px] rounded-xl border border-slate-300 px-3.5 text-sm text-slate-900 focus:border-blue-900 focus:outline-none focus:ring-2 focus:ring-blue-900/15"
                />
              </div>

              {/* 5. Residency & Visit Required */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <p className="text-xs font-bold text-slate-700 mb-2">اقامة او زيارة</p>
                  <div className="grid grid-cols-2 gap-2">
                    {RESIDENCY_OPTIONS.map((opt) => {
                      const active = residencyStatus === opt;
                      return (
                        <button
                          key={opt}
                          type="button"
                          onClick={() => setResidencyStatus(active ? '' : opt)}
                          className={`min-h-[44px] rounded-xl border text-sm font-bold transition-colors cursor-pointer ${
                            active
                              ? 'border-blue-900 bg-blue-900 text-white'
                              : 'border-slate-200 bg-slate-50 text-slate-700 hover:border-slate-300'
                          }`}
                        >
                          {opt}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <p className="text-xs font-bold text-slate-700 mb-2">زيارة مطلوبة للشاب</p>
                  <div className="grid grid-cols-2 gap-2">
                    {YES_NO_OPTIONS.map((opt) => {
                      const active = visitRequired === opt;
                      return (
                        <button
                          key={opt}
                          type="button"
                          onClick={() => setVisitRequired(opt)}
                          className={`min-h-[44px] rounded-xl border text-sm font-bold transition-colors cursor-pointer ${
                            active
                              ? opt === 'نعم'
                                ? 'border-rose-700 bg-rose-700 text-white'
                                : 'border-blue-900 bg-blue-900 text-white'
                              : 'border-slate-200 bg-slate-50 text-slate-700 hover:border-slate-300'
                          }`}
                        >
                          {opt}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Home Visit Coordination Details (when Visit Required === 'نعم') */}
              {visitRequired === 'نعم' && (
                <div className="rounded-2xl bg-rose-50/60 border border-rose-200/80 p-4 space-y-3">
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <p className="text-xs font-bold text-rose-900 flex items-center gap-1.5">
                      <Home className="w-4 h-4" />
                      <span>تنسيق الزيارة المنزلية</span>
                    </p>
                    <button
                      type="button"
                      onClick={() => void handleMarkVisitCompleted()}
                      disabled={saving}
                      className="min-h-[34px] px-3 rounded-lg bg-emerald-700 text-white text-xs font-bold hover:bg-emerald-800 flex items-center gap-1.5 transition-colors cursor-pointer"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>تمت الزيارة الآن</span>
                    </button>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label htmlFor="visit-date" className="block text-[11px] font-semibold text-rose-900 mb-1">
                        موعد الزيارة المقترح
                      </label>
                      <input
                        id="visit-date"
                        type="date"
                        value={visitDate}
                        onChange={(e) => setVisitDate(e.target.value)}
                        className="w-full min-h-[40px] rounded-xl border border-rose-200 bg-white px-3 text-xs font-code text-slate-900 focus:border-blue-900 focus:outline-none"
                      />
                    </div>
                    <div>
                      <label htmlFor="visit-companion" className="block text-[11px] font-semibold text-rose-900 mb-1">
                        الخادم المرافق في الزيارة
                      </label>
                      <input
                        id="visit-companion"
                        type="text"
                        value={visitCompanion}
                        onChange={(e) => setVisitCompanion(e.target.value)}
                        placeholder="مثال: بيشوي عادل أو أبونا..."
                        className="w-full min-h-[40px] rounded-xl border border-rose-200 bg-white px-3 text-xs sm:text-sm text-slate-900 focus:border-blue-900 focus:outline-none"
                      />
                    </div>
                  </div>

                  <div>
                    <label htmlFor="visit-map-url" className="flex items-center gap-1 text-[11px] font-semibold text-rose-900 mb-1">
                      <MapPin className="w-3.5 h-3.5" />
                      <span>رابط الموقع على خرائط جوجل (Google Maps)</span>
                    </label>
                    <input
                      id="visit-map-url"
                      type="url"
                      dir="ltr"
                      value={visitMapUrl}
                      onChange={(e) => setVisitMapUrl(e.target.value)}
                      placeholder="https://maps.app.goo.gl/..."
                      className="w-full min-h-[40px] rounded-xl border border-rose-200 bg-white px-3 text-xs font-code text-slate-900 focus:border-blue-900 focus:outline-none"
                    />
                  </div>
                </div>
              )}

              {/* 6. Another Church */}
              <div>
                <p className="text-xs font-bold text-slate-700 mb-2">كنيسة أخرى</p>
                <div className="grid grid-cols-2 gap-2 mb-2.5">
                  {YES_NO_OPTIONS.map((opt) => {
                    const active = anotherChurchChoice === opt;
                    return (
                      <button
                        key={opt}
                        type="button"
                        onClick={() => {
                          const next = active ? '' : opt;
                          setAnotherChurchChoice(next);
                          if (next !== 'نعم') setAnotherChurchName('');
                        }}
                        className={`min-h-[44px] rounded-xl border text-sm font-bold transition-colors cursor-pointer ${
                          active
                            ? 'border-blue-900 bg-blue-900 text-white'
                            : 'border-slate-200 bg-slate-50 text-slate-700 hover:border-slate-300'
                        }`}
                      >
                        {opt}
                      </button>
                    );
                  })}
                </div>
                {anotherChurchChoice === 'نعم' && (
                  <input
                    type="text"
                    value={anotherChurchName}
                    onChange={(e) => setAnotherChurchName(e.target.value)}
                    placeholder="اكتب اسم الكنيسة الأخرى..."
                    className="w-full min-h-[44px] rounded-xl border border-slate-300 px-3.5 text-sm text-slate-900 focus:border-blue-900 focus:outline-none focus:ring-2 focus:ring-blue-900/15"
                  />
                )}
              </div>

              {/* 7. Personal & Spiritual Info (Job, Birth Date, Time in Country, Confession Father) */}
              <div className="rounded-2xl border border-slate-200/90 bg-slate-50/60 p-4 space-y-4">
                <p className="text-xs font-extrabold text-blue-950 flex items-center gap-1.5">
                  <Briefcase className="w-4 h-4 text-blue-900" />
                  <span>البيانات الشخصية والروحية للشاب</span>
                </p>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div>
                    <label
                      htmlFor="youth-job"
                      className="flex items-center gap-1.5 text-xs font-bold text-slate-700 mb-1.5"
                    >
                      <Briefcase className="w-3.5 h-3.5 text-slate-500" />
                      <span>الوظيفة / بيشتغل إيه</span>
                    </label>
                    <input
                      id="youth-job"
                      type="text"
                      value={job}
                      onChange={(e) => setJob(e.target.value)}
                      placeholder="مثال: مهندس، محاسب، مبيعات، طالب..."
                      className="w-full min-h-[42px] rounded-xl border border-slate-300 bg-white px-3.5 text-sm text-slate-900 focus:border-blue-900 focus:outline-none focus:ring-2 focus:ring-blue-900/15"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="youth-birth-date"
                      className="flex items-center gap-1.5 text-xs font-bold text-slate-700 mb-1.5"
                    >
                      <Cake className="w-3.5 h-3.5 text-amber-600" />
                      <span>تاريخ الميلاد (للتنبيه بأعياد الميلاد)</span>
                    </label>
                    <input
                      id="youth-birth-date"
                      type="date"
                      value={birthDate}
                      onChange={(e) => setBirthDate(e.target.value)}
                      className="w-full min-h-[42px] rounded-xl border border-slate-300 bg-white px-3 text-sm font-code text-slate-900 focus:border-blue-900 focus:outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="youth-time-in-country"
                    className="flex items-center gap-1.5 text-xs font-bold text-slate-700 mb-1.5"
                  >
                    <Clock className="w-3.5 h-3.5 text-slate-500" />
                    <span>بقاله قد إيه في البلد</span>
                  </label>
                  <div className="flex flex-wrap gap-1.5 mb-2">
                    {TIME_IN_COUNTRY_CHIPS.map((duration) => {
                      const active = timeInCountry === duration;
                      return (
                        <button
                          key={duration}
                          type="button"
                          onClick={() => setTimeInCountry(active ? '' : duration)}
                          className={`min-h-[34px] px-2.5 rounded-xl border text-xs font-bold transition-colors cursor-pointer ${
                            active
                              ? 'border-blue-900 bg-blue-900 text-white'
                              : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                          }`}
                        >
                          {duration}
                        </button>
                      );
                    })}
                  </div>
                  <input
                    id="youth-time-in-country"
                    type="text"
                    value={timeInCountry}
                    onChange={(e) => setTimeInCountry(e.target.value)}
                    placeholder="اختر من الأعلى أو اكتب المدة (مثال: سنتين / 8 شهور)..."
                    className="w-full min-h-[42px] rounded-xl border border-slate-300 bg-white px-3.5 text-sm text-slate-900 focus:border-blue-900 focus:outline-none focus:ring-2 focus:ring-blue-900/15"
                  />
                </div>

                <div>
                  <label
                    htmlFor="youth-confession-father"
                    className="flex items-center gap-1.5 text-xs font-bold text-slate-700 mb-1.5"
                  >
                    <UserCheck className="w-3.5 h-3.5 text-blue-900" />
                    <span>أب الاعتراف</span>
                  </label>
                  <input
                    id="youth-confession-father"
                    type="text"
                    value={confessionFather}
                    onChange={(e) => setConfessionFather(e.target.value)}
                    placeholder="مثال: أبونا يوحنا / أبونا بيشوي / لم يحدد بعد..."
                    className="w-full min-h-[42px] rounded-xl border border-slate-300 bg-white px-3.5 text-sm text-slate-900 focus:border-blue-900 focus:outline-none focus:ring-2 focus:ring-blue-900/15"
                  />
                </div>
              </div>

              {/* 8. Priority Level */}
              <div>
                <p className="text-xs font-bold text-slate-700 mb-2 flex items-center gap-1.5">
                  <Flag className="w-3.5 h-3.5 text-rose-600" />
                  <span>مستوى أولوية المتابعة</span>
                </p>
                <div className="grid grid-cols-3 gap-2">
                  {[
                    {
                      key: 'normal' as YouthPriority,
                      label: 'عادي',
                      activeClass: 'border-blue-900 bg-blue-900 text-white',
                    },
                    {
                      key: 'attention' as YouthPriority,
                      label: 'اهتمام خاص',
                      activeClass: 'border-amber-600 bg-amber-600 text-white',
                    },
                    {
                      key: 'urgent' as YouthPriority,
                      label: 'عاجل',
                      activeClass: 'border-rose-700 bg-rose-700 text-white',
                    },
                  ].map((opt) => {
                    const active = priority === opt.key;
                    return (
                      <button
                        key={opt.key}
                        type="button"
                        onClick={() => setPriority(opt.key)}
                        className={`min-h-[42px] px-2 rounded-xl border text-xs sm:text-sm font-bold transition-colors cursor-pointer ${
                          active
                            ? opt.activeClass
                            : 'border-slate-200 bg-slate-50 text-slate-700 hover:border-slate-300'
                        }`}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* 8. Prayer Request */}
              <div>
                <label
                  htmlFor="youth-prayer-request"
                  className="flex items-center gap-1.5 text-xs font-bold text-slate-700 mb-1.5"
                >
                  <Heart className="w-3.5 h-3.5 text-amber-600" />
                  <span>طلبة صلاة خاصة بالشاب (اختياري)</span>
                </label>
                <input
                  id="youth-prayer-request"
                  type="text"
                  value={prayerRequest}
                  onChange={(e) => setPrayerRequest(e.target.value)}
                  placeholder="مثال: صلاة لأجل الشفاء / توفيق في عمل جديد / امتحانات..."
                  className="w-full min-h-[44px] rounded-xl border border-slate-300 px-3.5 text-sm text-slate-900 focus:border-blue-900 focus:outline-none focus:ring-2 focus:ring-blue-900/15"
                />
              </div>

              {/* 9. Permanent Notes & Summary Log */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="youth-notes" className="block text-xs font-bold text-slate-700 mb-1.5">
                    ملاحظات دائمة (تظهر في الإكسل)
                  </label>
                  <textarea
                    id="youth-notes"
                    rows={3}
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="مثال: يفضل الاتصال مساءً..."
                    className="w-full rounded-xl border border-slate-300 p-3 text-sm text-slate-900 focus:border-blue-900 focus:outline-none focus:ring-2 focus:ring-blue-900/15"
                  />
                </div>
                <div>
                  <label htmlFor="call-log-note" className="block text-xs font-bold text-slate-700 mb-1.5">
                    ملخص متابعة اليوم (يُضاف للسجل تلقائياً)
                  </label>
                  <textarea
                    id="call-log-note"
                    rows={3}
                    value={quickSaveNote}
                    onChange={(e) => setQuickSaveNote(e.target.value)}
                    placeholder="مثال: تم الاتصال واطمأنينا عليه ووعد يحضر الجمعة..."
                    className="w-full rounded-xl border border-slate-300 p-3 text-sm text-slate-900 focus:border-blue-900 focus:outline-none focus:ring-2 focus:ring-blue-900/15"
                  />
                </div>
              </div>

              {/* 10. Archive Workflow (Servant Request -> Admin Approval -> Restore Anytime) */}
              <div className="pt-3 border-t border-slate-200">
                {record.archive_status === 'archived' ? (
                  <div className="rounded-2xl border border-slate-300 bg-slate-100/80 p-4 space-y-2.5">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
                          <Archive className="w-4 h-4 text-slate-600" />
                          <span>هذا الشاب موجود حالياً في الأرشيف</span>
                        </p>
                        {record.archive_reason && (
                          <p className="text-xs text-slate-600 mt-1">
                            السبب: <strong>{record.archive_reason}</strong>
                          </p>
                        )}
                      </div>
                      {isAdmin && (
                        <button
                          type="button"
                          disabled={saving}
                          onClick={() => void handleRestoreFromArchive()}
                          className="min-h-[38px] px-3.5 rounded-xl bg-blue-900 text-white text-xs font-bold hover:bg-blue-800 flex items-center gap-1.5 shrink-0 cursor-pointer"
                        >
                          <ArchiveRestore className="w-3.5 h-3.5" />
                          <span>استرجاع للقائمة</span>
                        </button>
                      )}
                    </div>
                  </div>
                ) : record.archive_status === 'pending_archive' ? (
                  <div className="rounded-2xl border border-amber-300 bg-amber-50/80 p-4 space-y-3">
                    <div>
                      <p className="text-xs font-bold text-amber-950 flex items-center gap-1.5">
                        <Archive className="w-4 h-4 text-amber-700" />
                        <span>طلب نقل للأرشيف قيد مراجعة أمين الخدمة</span>
                      </p>
                      <p className="text-xs text-amber-900 mt-1">
                        السبب: <strong>{record.archive_reason || 'غير محدد'}</strong>
                        {record.archive_requested_by ? ` · بواسطة: ${record.archive_requested_by}` : ''}
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      {isAdmin && (
                        <button
                          type="button"
                          disabled={saving}
                          onClick={() => void handleApproveArchive()}
                          className="min-h-[38px] px-4 rounded-xl bg-amber-700 text-white text-xs font-bold hover:bg-amber-800 flex items-center gap-1.5 cursor-pointer"
                        >
                          <Check className="w-3.5 h-3.5" />
                          <span>موافقة ونقل للأرشيف</span>
                        </button>
                      )}
                      <button
                        type="button"
                        disabled={saving}
                        onClick={() => void handleCancelOrRejectArchive()}
                        className="min-h-[38px] px-3.5 rounded-xl border border-amber-300 bg-white text-amber-950 text-xs font-bold hover:bg-amber-100/50 cursor-pointer"
                      >
                        {isAdmin ? 'رفض الطلب وإبقاؤه نشطاً' : 'إلغاء طلب الأرشفة'}
                      </button>
                    </div>
                  </div>
                ) : !showArchiveForm ? (
                  <button
                    type="button"
                    onClick={() => {
                      setShowArchiveForm(true);
                      setArchiveError('');
                    }}
                    className="w-full min-h-[42px] rounded-xl border border-dashed border-slate-300 text-slate-600 hover:border-rose-300 hover:text-rose-700 hover:bg-rose-50/40 text-xs font-bold flex items-center justify-center gap-2 transition-colors cursor-pointer"
                  >
                    <Archive className="w-4 h-4" />
                    <span>
                      {isAdmin
                        ? 'نقل الشاب للأرشيف (مع إمكانية الاسترجاع لاحقاً)'
                        : 'طلب نقل الشاب للأرشيف (بعد موافقة أمين الخدمة)'}
                    </span>
                  </button>
                ) : (
                  <div className="rounded-2xl border border-rose-200 bg-rose-50/40 p-4 space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-xs font-bold text-rose-950 flex items-center gap-1.5">
                        <Archive className="w-4 h-4 text-rose-700" />
                        <span>
                          {isAdmin ? 'نقل الشاب للأرشيف مباشرة' : 'طلب نقل الشاب للأرشيف'}
                        </span>
                      </p>
                      <button
                        type="button"
                        onClick={() => setShowArchiveForm(false)}
                        className="text-xs font-semibold text-slate-500 hover:text-slate-800 cursor-pointer"
                      >
                        إلغاء
                      </button>
                    </div>

                    <div className="flex flex-wrap gap-1.5">
                      {ARCHIVE_REASON_CHIPS.map((chip) => {
                        const active = archiveReasonDraft === chip;
                        return (
                          <button
                            key={chip}
                            type="button"
                            onClick={() => setArchiveReasonDraft(chip)}
                            className={`min-h-[34px] px-2.5 rounded-xl border text-[11px] font-bold transition-colors cursor-pointer ${
                              active
                                ? 'border-rose-700 bg-rose-700 text-white'
                                : 'border-rose-200 bg-white text-slate-700 hover:bg-rose-50'
                            }`}
                          >
                            {chip}
                          </button>
                        );
                      })}
                    </div>

                    <input
                      type="text"
                      value={archiveReasonDraft}
                      onChange={(e) => setArchiveReasonDraft(e.target.value)}
                      placeholder="اكتب سبب الأرشفة بالتفصيل (مطلوب)..."
                      className="w-full min-h-[42px] rounded-xl border border-rose-200 bg-white px-3 text-xs sm:text-sm text-slate-900 focus:border-rose-700 focus:outline-none"
                    />

                    {archiveError && <p className="text-xs font-semibold text-rose-700">{archiveError}</p>}

                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => void handleRequestArchive()}
                      className="w-full min-h-[42px] rounded-xl bg-rose-700 text-white text-xs sm:text-sm font-bold hover:bg-rose-800 disabled:opacity-60 transition-colors cursor-pointer"
                    >
                      {isAdmin
                        ? 'تأكيد نقل الشاب للأرشيف'
                        : 'إرسال طلب الأرشفة لأمين الخدمة'}
                    </button>
                  </div>
                )}
              </div>
            </form>

            <div className="px-5 py-4 border-t border-slate-200 bg-slate-50 flex items-center gap-3 pb-safe">
              <button
                type="submit"
                form="quick-update-form"
                disabled={saving}
                className="flex-1 min-h-[48px] flex items-center justify-center gap-2 rounded-xl bg-blue-900 text-white text-sm font-bold hover:bg-blue-800 disabled:opacity-60 transition-colors cursor-pointer"
              >
                <Save className="w-4 h-4" />
                <span>{saving ? 'جاري الحفظ...' : 'حفظ التحديث وإضافته للسجل'}</span>
              </button>
              <button
                type="button"
                onClick={onClose}
                className="min-h-[48px] px-5 rounded-xl border border-slate-300 bg-white text-sm font-semibold text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer"
              >
                إغلاق
              </button>
            </div>
          </>
        )}

        {/* TAB 2: Dedicated Follow-up & Attendance Logbook */}
        {activeTab === 'timeline' && (
          <>
            <div className="p-5 overflow-y-auto space-y-5 flex-1">
              {/* Compact Attendance & Follow-up Summary Strip */}
              <div className="grid grid-cols-3 gap-3 pb-4 border-b border-slate-100 text-xs">
                <div>
                  <p className="text-slate-400">إجمالي المتابعات</p>
                  <p className="text-lg font-extrabold text-blue-950 tabular-nums mt-0.5">
                    {historyList.length}
                  </p>
                </div>
                <div>
                  <p className="text-slate-400">حضور مسجّل</p>
                  <p className="text-lg font-extrabold text-emerald-700 tabular-nums mt-0.5">
                    {record.attended_count}
                    {attendanceLogCount > 0 && (
                      <span className="text-[11px] font-medium text-slate-400 mr-1">
                        ({attendanceLogCount} بالسجل)
                      </span>
                    )}
                  </p>
                </div>
                <div>
                  <p className="text-slate-400">آخر حضور</p>
                  <p className="text-sm font-bold text-slate-800 tabular-nums mt-1">
                    {record.last_attendance || 'غير مسجل'}
                  </p>
                </div>
              </div>

              {/* New Follow-up / Attendance Composer */}
              <form
                onSubmit={handleAddFollowUpEntry}
                className="rounded-2xl bg-slate-50 border border-slate-200/90 p-4 space-y-3.5"
              >
                <p className="text-xs font-bold text-slate-800">تسجيل متابعة جديدة أو حضور</p>

                <div className="flex flex-wrap gap-1.5">
                  {FOLLOWUP_TYPES.map((item) => {
                    const Icon = item.icon;
                    const active = followUpType === item.key;
                    return (
                      <button
                        key={item.key}
                        type="button"
                        onClick={() => setFollowUpType(item.key)}
                        className={`min-h-[38px] px-3 rounded-xl border text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer ${
                          active
                            ? item.activeClass
                            : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-100'
                        }`}
                      >
                        <Icon className="w-3.5 h-3.5 shrink-0" />
                        <span>{item.label}</span>
                      </button>
                    );
                  })}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
                  <div className="sm:col-span-4">
                    <label htmlFor="followup-date" className="block text-[11px] font-semibold text-slate-500 mb-1">
                      تاريخ اليوم / الحدث
                    </label>
                    <input
                      id="followup-date"
                      type="date"
                      value={eventDate}
                      onChange={(e) => setEventDate(e.target.value)}
                      className="w-full min-h-[42px] rounded-xl border border-slate-300 bg-white px-3 text-xs font-code text-slate-900 focus:border-blue-900 focus:outline-none"
                    />
                  </div>
                  <div className="sm:col-span-8">
                    <label htmlFor="followup-text" className="block text-[11px] font-semibold text-slate-500 mb-1">
                      {followUpType === 'attendance' ? 'تفاصيل الحضور (اختياري)' : 'تفاصيل المتابعة'}
                    </label>
                    <input
                      id="followup-text"
                      type="text"
                      value={followUpText}
                      onChange={(e) => setFollowUpText(e.target.value)}
                      placeholder={
                        followUpType === 'attendance'
                          ? 'مثال: حضر اجتماع الشباب وكان مبسوط جداً...'
                          : 'مثال: كلمته واطمأنيت عليه ووعد يحضر الجمعة...'
                      }
                      className="w-full min-h-[42px] rounded-xl border border-slate-300 bg-white px-3.5 text-sm text-slate-900 focus:border-blue-900 focus:outline-none focus:ring-2 focus:ring-blue-900/15"
                    />
                  </div>
                </div>

                {/* Optional quick reminder date right inside composer */}
                <div className="flex flex-col sm:flex-row sm:items-center gap-2 pt-1">
                  <label htmlFor="composer-next-date" className="text-[11px] font-semibold text-slate-600 whitespace-nowrap">
                    تذكير للمتابعة القادمة (اختياري):
                  </label>
                  <input
                    id="composer-next-date"
                    type="date"
                    value={nextFollowUpDate}
                    onChange={(e) => setNextFollowUpDate(e.target.value)}
                    className="min-h-[38px] rounded-xl border border-slate-300 bg-white px-3 text-xs font-code text-slate-900 focus:border-blue-900 focus:outline-none"
                  />
                </div>

                {followUpType === 'attendance' && (
                  <label className="flex items-center gap-2 text-xs text-emerald-900 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={syncAttendanceStats}
                      onChange={(e) => setSyncAttendanceStats(e.target.checked)}
                      className="w-4 h-4 rounded border-emerald-400 text-emerald-700 focus:ring-emerald-700"
                    />
                    <span>تحديث «آخر حضور» وزيادة عدد اللقاءات وتصفير أسابيع الانقطاع تلقائياً</span>
                  </label>
                )}

                <button
                  type="submit"
                  disabled={saving}
                  className={`w-full min-h-[44px] rounded-xl text-white text-xs sm:text-sm font-bold flex items-center justify-center gap-2 transition-colors disabled:opacity-60 cursor-pointer ${
                    followUpType === 'attendance'
                      ? 'bg-emerald-700 hover:bg-emerald-800'
                      : 'bg-blue-900 hover:bg-blue-800'
                  }`}
                >
                  <Plus className="w-4 h-4 shrink-0" />
                  <span>
                    {saving
                      ? 'جاري التسجيل...'
                      : followUpType === 'attendance'
                      ? 'تسجيل حضور الشاب في السجل'
                      : 'إضافة المتابعة إلى السجل'}
                  </span>
                </button>
              </form>

              {/* Filter & Chronological Timeline */}
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <h4 className="text-xs font-bold text-slate-700">تاريخ المتابعات والحضور</h4>
                  {historyList.length > 0 && (
                    <div className="flex items-center gap-1 bg-slate-100 p-0.5 rounded-lg text-[11px] font-bold">
                      {[
                        { key: 'all' as const, label: 'الكل' },
                        { key: 'followups' as const, label: 'متابعات' },
                        { key: 'attendance' as const, label: 'حضور' },
                      ].map((tab) => (
                        <button
                          key={tab.key}
                          type="button"
                          onClick={() => setHistoryFilter(tab.key)}
                          className={`px-2.5 py-1 rounded-md transition-colors cursor-pointer ${
                            historyFilter === tab.key
                              ? 'bg-white text-blue-950 shadow-2xs'
                              : 'text-slate-500 hover:text-slate-800'
                          }`}
                        >
                          {tab.label}
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                {filteredHistory.length === 0 ? (
                  <div className="rounded-2xl border border-dashed border-slate-200 p-8 text-center">
                    <History className="w-8 h-8 text-slate-300 mx-auto mb-2" />
                    <p className="text-sm font-bold text-slate-700">لا توجد سجلات متابعة بعد</p>
                    <p className="text-xs text-slate-500 mt-1">
                      سجّل أول مكالمة أو زيارة أو حضور للشاب من النموذج بالأعلى ليُحفظ هنا بشكل منسّق.
                    </p>
                  </div>
                ) : (
                  <ol className="space-y-2.5">
                    {filteredHistory.map((entry, idx) => {
                      const meta = getEntryMeta(entry);
                      const EntryIcon = meta.icon;
                      return (
                        <li
                          key={`${entry.date}-${idx}`}
                          className="rounded-xl bg-white border border-slate-200/90 p-3.5 flex items-start gap-3"
                        >
                          <div
                            className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 mt-0.5 ${meta.iconBg}`}
                          >
                            <EntryIcon className="w-4 h-4" />
                          </div>

                          <div className="flex-1 min-w-0">
                            <div className="flex items-center justify-between gap-2 flex-wrap">
                              <div className="flex items-center gap-2 text-xs">
                                <span className={`font-bold ${meta.tone}`}>{meta.label}</span>
                                <span aria-hidden="true" className="text-slate-300">
                                  ·
                                </span>
                                <span className="font-semibold text-slate-700">{entry.servant}</span>
                              </div>

                              <div className="flex items-center gap-1.5">
                                <span className="text-[11px] text-slate-500 tabular-nums">
                                  {entry.eventDate || formatArabicDateTime(entry.date)}
                                </span>
                                <button
                                  type="button"
                                  onClick={() => void handleDeleteHistoryEntry(idx)}
                                  disabled={saving}
                                  className="p-1 rounded-lg text-slate-400 hover:text-rose-700 hover:bg-rose-50 transition-colors cursor-pointer"
                                  title="حذف هذا السجل"
                                  aria-label="حذف السجل"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </div>

                            <p className="text-xs sm:text-sm text-slate-800 leading-relaxed mt-1">
                              {entry.note}
                            </p>
                          </div>
                        </li>
                      );
                    })}
                  </ol>
                )}
              </div>
            </div>

            <div className="px-5 py-3.5 border-t border-slate-200 bg-slate-50 flex items-center justify-end pb-safe">
              <button
                type="button"
                onClick={onClose}
                className="min-h-[44px] px-6 rounded-xl border border-slate-300 bg-white text-sm font-semibold text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer"
              >
                إغلاق الملف
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
};
