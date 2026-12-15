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
  User,
  UserCheck,
  X,
} from 'lucide-react';
import {
  ABSENCE_REASON_CHIPS,
  ARCHIVE_REASON_CHIPS,
  EMIRATE_CHIPS,
  RESIDENCY_OPTIONS,
  TIME_IN_COUNTRY_CHIPS,
  YES_NO_OPTIONS,
  type CallHistoryEntry,
  type FollowUpType,
  type YouthPriority,
  type YouthRecord,
} from '../types/visitation';
import {
  formatArabicDateTime,
  formatPhoneDisplay,
  normalizeUAEPhone,
} from '../utils/helpers';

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
  if (entry.type === 'update' || entry.note.trim().startsWith('تحديث بيانات')) {
    return {
      label: 'تحديث بيانات',
      icon: ClipboardEdit,
      tone: 'text-blue-900',
      iconBg: 'bg-blue-50 text-blue-900',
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
    label: 'تحديث بيانات',
    icon: ClipboardEdit,
    tone: 'text-blue-900',
    iconBg: 'bg-blue-50 text-blue-900',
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
  // Profile / Qualitative fields state
  const [assignedServant, setAssignedServant] = useState('');
  const [youthName, setYouthName] = useState('');
  const [phone, setPhone] = useState('');
  const [profileError, setProfileError] = useState('');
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
    setAssignedServant(record.servant_name || '');
    setYouthName(record.youth_name || '');
    setPhone(record.phone || '');
    setProfileError('');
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
    setInOrOutUae('داخل الإمارات');
    const trimmed = emirateArea.trim();
    if (!trimmed || trimmed === 'خارج الإمارات') {
      setEmirateArea(emirate);
      return;
    }
    const existingEmirate = EMIRATE_CHIPS.find((c) => trimmed.startsWith(c));
    if (existingEmirate) {
      const rest = trimmed.slice(existingEmirate.length).replace(/^\s*[-–]\s*/, '').trim();
      setEmirateArea(rest ? `${emirate} - ${rest}` : emirate);
    } else {
      setEmirateArea(`${emirate} - ${trimmed}`);
    }
  };

  const handleSelectOutsideUae = () => {
    if (inOrOutUae === 'خارج الإمارات') {
      setInOrOutUae('');
      return;
    }
    setInOrOutUae('خارج الإمارات');
    const trimmed = emirateArea.trim();
    if (EMIRATE_CHIPS.some((c) => trimmed.startsWith(c))) {
      setEmirateArea('');
    }
  };

  const handleSaveProfileDetails = async (e: React.FormEvent) => {
    e.preventDefault();
    setProfileError('');

    const cleanYouthName = youthName.trim().replace(/\s+/g, ' ');
    if (!cleanYouthName) {
      setProfileError('يرجى إدخال اسم الشاب.');
      return;
    }

    const normalizedNewPhone = normalizeUAEPhone(phone);
    const oldNormalizedPhone = normalizeUAEPhone(record.phone);
    const nameChanged = cleanYouthName !== (record.youth_name || '').trim();
    const phoneChanged = normalizedNewPhone !== oldNormalizedPhone;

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

    const cleanInOut = inOrOutUae.trim();
    const cleanEmirate = emirateArea.trim();
    const cleanReason = absenceReason.trim();
    const cleanResidency = residencyStatus.trim();
    const cleanVisitReq = visitRequired.trim();
    const cleanVisitDate = cleanVisitReq === 'نعم' ? visitDate.trim() : '';
    const cleanVisitCompanion = cleanVisitReq === 'نعم' ? visitCompanion.trim() : '';
    const cleanNextFollowUp = nextFollowUpDate.trim();
    const cleanJob = job.trim();
    const cleanBirthDate = birthDate.trim();
    const cleanTimeInCountry = timeInCountry.trim();
    const cleanConfessionFather = confessionFather.trim();
    const cleanPrayer = prayerRequest.trim();
    const cleanNotes = notes.trim();

    const priorityLabelMap: Record<YouthPriority, string> = {
      urgent: 'عاجل',
      attention: 'متابعة',
      normal: 'عادي',
    };

    // Build a concise diff of every field that actually changed
    const changedPieces: string[] = [];
    if (nameChanged) changedPieces.push(`الاسم: ${cleanYouthName}`);
    if (phoneChanged) {
      changedPieces.push(
        `الرقم: ${normalizedNewPhone ? formatPhoneDisplay(normalizedNewPhone) : 'تم مسحه'}`
      );
    }
    if (servantChanged) changedPieces.push(`الخادم: ${finalServant}`);
    if (cleanInOut !== (record.in_or_out_uae || '').trim() && cleanInOut) {
      changedPieces.push(cleanInOut);
    }
    if (cleanEmirate !== (record.emirate_area || '').trim() && cleanEmirate) {
      changedPieces.push(`المنطقة: ${cleanEmirate}`);
    }
    if (cleanReason !== (record.absence_reason || '').trim() && cleanReason) {
      changedPieces.push(`السبب: ${cleanReason}`);
    }
    if (formattedAnotherChurch !== (record.another_church || '').trim() && formattedAnotherChurch) {
      changedPieces.push(`كنيسة أخرى: ${formattedAnotherChurch}`);
    }
    if (cleanResidency !== (record.residency_status || '').trim() && cleanResidency) {
      changedPieces.push(`الإقامة: ${cleanResidency}`);
    }
    if (cleanVisitReq !== (record.visit_required || '').trim() && cleanVisitReq) {
      changedPieces.push(cleanVisitReq === 'نعم' ? 'مطلوب زيارة' : 'غير مطلوب زيارة');
    }
    if (cleanVisitDate !== (record.visit_date || '').trim() && cleanVisitDate) {
      changedPieces.push(`موعد الزيارة: ${cleanVisitDate}`);
    }
    if (cleanVisitCompanion !== (record.visit_companion || '').trim() && cleanVisitCompanion) {
      changedPieces.push(`مرافق الزيارة: ${cleanVisitCompanion}`);
    }
    if (cleanNextFollowUp !== (record.next_followup_date || '').trim() && cleanNextFollowUp) {
      changedPieces.push(`المتابعة القادمة: ${cleanNextFollowUp}`);
    }
    if (cleanJob !== (record.job || '').trim() && cleanJob) {
      changedPieces.push(`الوظيفة: ${cleanJob}`);
    }
    if (cleanBirthDate !== (record.birth_date || '').trim() && cleanBirthDate) {
      changedPieces.push(`تاريخ الميلاد: ${cleanBirthDate}`);
    }
    if (cleanTimeInCountry !== (record.time_in_country || '').trim() && cleanTimeInCountry) {
      changedPieces.push(`المدة في البلد: ${cleanTimeInCountry}`);
    }
    if (cleanConfessionFather !== (record.confession_father || '').trim() && cleanConfessionFather) {
      changedPieces.push(`أب الاعتراف: ${cleanConfessionFather}`);
    }
    if (cleanPrayer !== (record.prayer_request || '').trim() && cleanPrayer) {
      changedPieces.push(`طلبة صلاة: ${cleanPrayer}`);
    }
    if (priority !== (record.priority || 'normal')) {
      changedPieces.push(`الأولوية: ${priorityLabelMap[priority]}`);
    }

    // Fallback summary if user saved existing profile details without changing individual fields
    const summaryPieces =
      changedPieces.length > 0
        ? changedPieces
        : [
            cleanInOut || null,
            cleanEmirate ? `المنطقة: ${cleanEmirate}` : null,
            cleanReason ? `السبب: ${cleanReason}` : null,
            cleanVisitReq === 'نعم' ? 'مطلوب زيارة' : null,
            cleanNextFollowUp ? `المتابعة القادمة: ${cleanNextFollowUp}` : null,
          ].filter((p): p is string => Boolean(p));

    const summaryText =
      summaryPieces.length > 0 && cleanNotes
        ? `تحديث بيانات: ${summaryPieces.join(' · ')} — ملاحظة: ${cleanNotes}`
        : summaryPieces.length > 0
        ? `تحديث بيانات: ${summaryPieces.join(' · ')}`
        : cleanNotes
        ? `تحديث بيانات — ملاحظة: ${cleanNotes}`
        : 'تم تحديث بيانات الشاب';

    const newLogEntry: CallHistoryEntry = {
      date: new Date().toISOString(),
      eventDate: new Date().toISOString().slice(0, 10),
      servant: actorName,
      type: 'update',
      note: summaryText,
    };

    const updatedRecord: YouthRecord = {
      ...record,
      youth_name: cleanYouthName,
      phone: normalizedNewPhone,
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
      keepOpen: false,
      toastMessage: `تم حفظ تحديث بيانات ${cleanYouthName} بنجاح.`,
    });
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
      keepOpen: false,
      toastMessage: `تم تسجيل تمام زيارة ${record.youth_name} وإضافتها للسجل.`,
    });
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
      keepOpen: false,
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

  const normalizedPhone = normalizeUAEPhone(record.phone);
  const absenceBadgeTone =
    record.consecutive_absent >= 4
      ? 'bg-rose-50 text-rose-700 border-rose-200/80'
      : record.consecutive_absent >= 2
      ? 'bg-amber-50 text-amber-800 border-amber-200/80'
      : 'bg-emerald-50 text-emerald-700 border-emerald-200/80';

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/55 backdrop-blur-xs p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-2xl max-h-[93vh] flex flex-col rounded-t-3xl sm:rounded-2xl bg-white border border-slate-200 shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="w-10 h-1.5 bg-slate-300 rounded-full mx-auto mt-2.5 sm:hidden" />

        {/* Focused, Compact Modal Header */}
        <div
          className={`px-3.5 sm:px-5 border-b border-slate-200 bg-slate-50/80 shrink-0 ${
            initialTab === 'timeline' ? 'py-2.5' : 'pt-3.5 pb-3'
          }`}
        >
          <div className="flex items-start justify-between gap-2.5">
            <div className="flex items-start gap-2.5 min-w-0">
              <div
                className={`${
                  initialTab === 'timeline' ? 'w-8 h-8 rounded-lg mt-0.5' : 'w-10 h-10 rounded-xl mt-0.5'
                } flex items-center justify-center shrink-0 ${
                  initialTab === 'timeline'
                    ? 'bg-amber-600/15 text-amber-700'
                    : 'bg-blue-900/10 text-blue-900'
                }`}
              >
                {initialTab === 'timeline' ? (
                  <History className="w-4 h-4" />
                ) : (
                  <ClipboardEdit className="w-5 h-5" />
                )}
              </div>

              <div className="min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <h3
                    className={`font-extrabold text-slate-900 truncate leading-snug ${
                      initialTab === 'timeline' ? 'text-sm sm:text-base' : 'text-base sm:text-lg'
                    }`}
                  >
                    {record.youth_name}
                  </h3>
                  <span
                    className={`text-[10.5px] font-bold px-1.5 py-0.5 rounded-md ${
                      initialTab === 'timeline'
                        ? 'bg-amber-50 text-amber-700 border border-amber-200/70'
                        : 'bg-blue-50 text-blue-900 border border-blue-200/70'
                    }`}
                  >
                    {initialTab === 'timeline' ? 'سجل المتابعة' : 'تحديث البيانات'}
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 mt-1 text-[11px] sm:text-xs">
                  <span className="font-code text-slate-600 font-bold">#{record.youth_code}</span>
                  {normalizedPhone && (
                    <>
                      <span aria-hidden="true" className="text-slate-300">·</span>
                      <a
                        href={`tel:${normalizedPhone}`}
                        dir="ltr"
                        className="font-code font-semibold text-blue-900 hover:underline inline-flex items-center gap-1"
                      >
                        {formatPhoneDisplay(record.phone)}
                      </a>
                    </>
                  )}
                  <span aria-hidden="true" className="text-slate-300">·</span>
                  <span
                    className={`px-1.5 py-0.5 rounded-md border text-[10.5px] font-bold tabular-nums ${absenceBadgeTone}`}
                  >
                    {record.consecutive_absent > 0
                      ? `انقطاع ${record.consecutive_absent} ${record.consecutive_absent === 1 ? 'أسبوع' : 'أسابيع'}`
                      : 'منتظم'}
                  </span>
                  {initialTab !== 'timeline' && (
                    <span className="text-[11px] font-semibold text-slate-500 tabular-nums">
                      حضور {record.attended_count}
                    </span>
                  )}
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={onClose}
              className="min-h-[34px] min-w-[34px] flex items-center justify-center rounded-xl text-slate-500 hover:bg-slate-200/70 cursor-pointer shrink-0"
              aria-label="إغلاق"
            >
              <X className="w-4 h-4 sm:w-5 sm:h-5" />
            </button>
          </div>
        </div>

        {/* MODE 1: Update Profile Details (Compact, Servant-Friendly Layout) */}
        {initialTab === 'details' && (
          <>
            <form
              id="quick-update-form"
              onSubmit={handleSaveProfileDetails}
              className="p-4 sm:p-5 overflow-y-auto space-y-3.5 flex-1"
            >
              {/* Admin Only: Compact Inline Reassign Servant */}
              {isAdmin && (
                <div className="rounded-xl bg-blue-50/60 border border-blue-200/70 px-3.5 py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <label
                    htmlFor="reassign-servant-select"
                    className="flex items-center gap-1.5 text-xs font-bold text-blue-950 whitespace-nowrap"
                  >
                    <UserCheck className="w-4 h-4 text-blue-900 shrink-0" />
                    <span>الخادم المسؤول</span>
                  </label>
                  <div className="relative sm:w-56">
                    <select
                      id="reassign-servant-select"
                      value={assignedServant}
                      onChange={(e) => setAssignedServant(e.target.value)}
                      className="w-full min-h-[38px] appearance-none rounded-xl border border-slate-300 bg-white pr-3 pl-9 text-xs sm:text-sm font-semibold text-slate-900 focus:border-blue-900 focus:outline-none"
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
                    <ChevronDown className="w-4 h-4 text-slate-500 pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2" />
                  </div>
                </div>
              )}

              {/* CARD 1 (Topmost): Personal & Spiritual Info — Name, Phone, Residency & inline inputs */}
              <section className="rounded-2xl border border-slate-200/90 bg-slate-50/70 p-3.5 sm:p-4 space-y-2.5">
                <p className="text-xs font-extrabold text-blue-950 flex items-center gap-1.5">
                  <Briefcase className="w-4 h-4 text-blue-900 shrink-0" />
                  <span>البيانات الشخصية والروحية للشاب</span>
                </p>

                {/* Editable Name & Phone (Available to both Servants and Admins) */}
                <div className="space-y-2 pb-2.5 border-b border-slate-200/70">
                  <div className="flex items-center gap-2.5">
                    <label
                      htmlFor="youth-edit-name"
                      className="w-24 sm:w-28 shrink-0 flex items-center gap-1 text-xs font-bold text-slate-700 whitespace-nowrap"
                    >
                      <User className="w-3.5 h-3.5 text-blue-900 shrink-0" />
                      <span>اسم الشاب</span>
                    </label>
                    <input
                      id="youth-edit-name"
                      type="text"
                      value={youthName}
                      onChange={(e) => {
                        setYouthName(e.target.value);
                        if (profileError) setProfileError('');
                      }}
                      placeholder="الاسم الثلاثي للشاب..."
                      required
                      className="flex-1 min-w-0 min-h-[36px] rounded-xl border border-slate-300 bg-white px-3 text-xs sm:text-sm font-semibold text-slate-900 focus:border-blue-900 focus:outline-none focus:ring-2 focus:ring-blue-900/15"
                    />
                  </div>

                  <div className="flex items-center gap-2.5">
                    <label
                      htmlFor="youth-edit-phone"
                      className="w-24 sm:w-28 shrink-0 flex items-center gap-1 text-xs font-bold text-slate-700 whitespace-nowrap"
                    >
                      <Phone className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
                      <span>رقم التليفون</span>
                    </label>
                    <input
                      id="youth-edit-phone"
                      type="tel"
                      dir="ltr"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="050 123 4567"
                      className="flex-1 min-w-0 min-h-[36px] rounded-xl border border-slate-300 bg-white px-3 text-xs sm:text-sm font-code font-semibold text-slate-900 text-left focus:border-blue-900 focus:outline-none focus:ring-2 focus:ring-blue-900/15"
                    />
                  </div>

                  {profileError && (
                    <p className="text-[11px] font-semibold text-rose-700">{profileError}</p>
                  )}
                </div>

                {/* Residency or Visit (inline) */}
                <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-200/70">
                  <span className="text-xs font-bold text-slate-800 whitespace-nowrap">إقامة أو زيارة</span>
                  <div className="flex items-center gap-1.5">
                    {RESIDENCY_OPTIONS.map((opt) => {
                      const active = residencyStatus === opt;
                      return (
                        <button
                          key={opt}
                          type="button"
                          onClick={() => setResidencyStatus(active ? '' : opt)}
                          className={`min-h-[32px] min-w-[66px] px-3 rounded-lg border text-xs font-bold transition-colors cursor-pointer ${
                            active
                              ? 'border-blue-900 bg-blue-900 text-white'
                              : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300'
                          }`}
                        >
                          {opt}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Inline compact rows: Job, Birth Date, Confession Father, Time in Country */}
                <div className="space-y-2">
                  <div className="flex items-center gap-2.5">
                    <label
                      htmlFor="youth-job"
                      className="w-24 sm:w-28 shrink-0 flex items-center gap-1 text-xs font-bold text-slate-700 whitespace-nowrap"
                    >
                      <Briefcase className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                      <span>الوظيفة</span>
                    </label>
                    <input
                      id="youth-job"
                      type="text"
                      value={job}
                      onChange={(e) => setJob(e.target.value)}
                      placeholder="مهندس، محاسب، مبيعات..."
                      className="flex-1 min-w-0 min-h-[36px] rounded-xl border border-slate-300 bg-white px-3 text-xs sm:text-sm text-slate-900 focus:border-blue-900 focus:outline-none focus:ring-2 focus:ring-blue-900/15"
                    />
                  </div>

                  <div className="flex items-center gap-2.5">
                    <label
                      htmlFor="youth-birth-date"
                      className="w-24 sm:w-28 shrink-0 flex items-center gap-1 text-xs font-bold text-slate-700 whitespace-nowrap"
                    >
                      <Cake className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                      <span>تاريخ الميلاد</span>
                    </label>
                    <input
                      id="youth-birth-date"
                      type="date"
                      value={birthDate}
                      onChange={(e) => setBirthDate(e.target.value)}
                      className="flex-1 min-w-0 min-h-[36px] rounded-xl border border-slate-300 bg-white px-3 text-xs sm:text-sm font-code text-slate-900 focus:border-blue-900 focus:outline-none"
                    />
                  </div>

                  <div className="flex items-center gap-2.5">
                    <label
                      htmlFor="youth-confession-father"
                      className="w-24 sm:w-28 shrink-0 flex items-center gap-1 text-xs font-bold text-slate-700 whitespace-nowrap"
                    >
                      <UserCheck className="w-3.5 h-3.5 text-blue-900 shrink-0" />
                      <span>أب الاعتراف</span>
                    </label>
                    <input
                      id="youth-confession-father"
                      type="text"
                      value={confessionFather}
                      onChange={(e) => setConfessionFather(e.target.value)}
                      placeholder="أبونا يوحنا / أبونا بيشوي..."
                      className="flex-1 min-w-0 min-h-[36px] rounded-xl border border-slate-300 bg-white px-3 text-xs sm:text-sm text-slate-900 focus:border-blue-900 focus:outline-none focus:ring-2 focus:ring-blue-900/15"
                    />
                  </div>

                  <div className="flex items-center gap-2.5">
                    <label
                      htmlFor="youth-time-in-country"
                      className="w-24 sm:w-28 shrink-0 flex items-center gap-1 text-xs font-bold text-slate-700 whitespace-nowrap"
                    >
                      <Clock className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                      <span>المدة في البلد</span>
                    </label>
                    <input
                      id="youth-time-in-country"
                      type="text"
                      value={timeInCountry}
                      onChange={(e) => setTimeInCountry(e.target.value)}
                      placeholder="اختر أدناه أو اكتب المدة..."
                      className="flex-1 min-w-0 min-h-[36px] rounded-xl border border-slate-300 bg-white px-3 text-xs sm:text-sm text-slate-900 focus:border-blue-900 focus:outline-none focus:ring-2 focus:ring-blue-900/15"
                    />
                  </div>
                </div>

                <div className="flex flex-wrap gap-1.5 pt-0.5">
                  {TIME_IN_COUNTRY_CHIPS.map((duration) => {
                    const active = timeInCountry === duration;
                    return (
                      <button
                        key={duration}
                        type="button"
                        onClick={() => setTimeInCountry(active ? '' : duration)}
                        className={`min-h-[28px] px-2.5 rounded-lg border text-[11px] font-bold transition-colors cursor-pointer ${
                          active
                            ? 'border-blue-900 bg-blue-900 text-white'
                            : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-100'
                        }`}
                      >
                        {duration}
                      </button>
                    );
                  })}
                </div>
              </section>

              {/* CARD 2: Location (7 Emirates + Outside UAE chip) */}
              <section className="rounded-2xl border border-slate-200/90 bg-white p-3.5 sm:p-4 space-y-2">
                <span className="text-xs font-bold text-slate-800 block">الإمارة والمنطقة الحالية</span>
                <div className="flex flex-wrap gap-1.5">
                  {EMIRATE_CHIPS.map((emirate) => {
                    const active = inOrOutUae !== 'خارج الإمارات' && emirateArea.startsWith(emirate);
                    return (
                      <button
                        key={emirate}
                        type="button"
                        onClick={() => handleSelectEmirate(emirate)}
                        className={`min-h-[30px] px-2.5 rounded-lg border text-[11px] font-bold transition-colors cursor-pointer ${
                          active
                            ? 'border-blue-900 bg-blue-900 text-white'
                            : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                        }`}
                      >
                        {emirate}
                      </button>
                    );
                  })}
                  <button
                    type="button"
                    onClick={handleSelectOutsideUae}
                    className={`min-h-[30px] px-2.5 rounded-lg border text-[11px] font-bold transition-colors cursor-pointer ${
                      inOrOutUae === 'خارج الإمارات'
                        ? 'border-amber-600 bg-amber-600 text-white'
                        : 'border-amber-200 bg-amber-50/70 text-amber-900 hover:bg-amber-100/70'
                    }`}
                  >
                    خارج الإمارات
                  </button>
                </div>
                <input
                  type="text"
                  value={emirateArea}
                  onChange={(e) => {
                    const val = e.target.value;
                    setEmirateArea(val);
                    if (EMIRATE_CHIPS.some((c) => val.trim().startsWith(c))) {
                      setInOrOutUae('داخل الإمارات');
                    }
                  }}
                  placeholder={
                    inOrOutUae === 'خارج الإمارات'
                      ? 'اكتب الدولة أو المدينة (مثال: مصر - القاهرة)...'
                      : 'مثال: دبي - النهدة أو الشارقة - التعاون'
                  }
                  className="w-full min-h-[36px] rounded-xl border border-slate-300 px-3 text-xs sm:text-sm text-slate-900 focus:border-blue-900 focus:outline-none focus:ring-2 focus:ring-blue-900/15"
                />
              </section>

              {/* CARD 3: Absence, Another Church, Home Visit, Priority & Reminder */}
              <section className="rounded-2xl border border-slate-200/90 bg-white p-3.5 sm:p-4 divide-y divide-slate-100">
                {/* Absence Reason */}
                <div className="pb-2.5 space-y-2">
                  <span className="text-xs font-bold text-slate-800 block">سبب الغياب</span>
                  <div className="flex flex-wrap gap-1.5">
                    {ABSENCE_REASON_CHIPS.map((reason) => {
                      const active = absenceReason === reason;
                      return (
                        <button
                          key={reason}
                          type="button"
                          onClick={() => setAbsenceReason(active ? '' : reason)}
                          className={`min-h-[30px] px-2.5 rounded-lg border text-[11px] font-bold transition-colors cursor-pointer ${
                            active
                              ? 'border-amber-600 bg-amber-600 text-white'
                              : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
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
                    className="w-full min-h-[36px] rounded-xl border border-slate-300 px-3 text-xs sm:text-sm text-slate-900 focus:border-blue-900 focus:outline-none focus:ring-2 focus:ring-blue-900/15"
                  />
                </div>

                {/* Inline Row: Another Church */}
                <div className="py-2.5 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-slate-800 whitespace-nowrap">كنيسة أخرى</span>
                    <div className="flex items-center gap-1.5">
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
                            className={`min-h-[32px] min-w-[58px] px-3 rounded-lg border text-xs font-bold transition-colors cursor-pointer ${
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
                  {anotherChurchChoice === 'نعم' && (
                    <input
                      type="text"
                      value={anotherChurchName}
                      onChange={(e) => setAnotherChurchName(e.target.value)}
                      placeholder="اكتب اسم الكنيسة الأخرى..."
                      className="w-full min-h-[36px] rounded-xl border border-slate-300 px-3 text-xs sm:text-sm text-slate-900 focus:border-blue-900 focus:outline-none focus:ring-2 focus:ring-blue-900/15"
                    />
                  )}
                </div>

                {/* Inline Row: Visit Required + Conditional Coordination Panel */}
                <div className="py-2.5 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-slate-800 whitespace-nowrap">هل مطلوب زيارة افتقاد؟</span>
                    <div className="flex items-center gap-1.5">
                      {YES_NO_OPTIONS.map((opt) => {
                        const active = visitRequired === opt;
                        return (
                          <button
                            key={opt}
                            type="button"
                            onClick={() => setVisitRequired(opt)}
                            className={`min-h-[32px] min-w-[58px] px-3 rounded-lg border text-xs font-bold transition-colors cursor-pointer ${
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

                  {visitRequired === 'نعم' && (
                    <div className="rounded-xl bg-rose-50/60 border border-rose-200/80 p-3 space-y-2.5">
                      <div className="flex items-center justify-between gap-2 flex-wrap">
                        <p className="text-xs font-bold text-rose-900 flex items-center gap-1.5">
                          <Home className="w-3.5 h-3.5" />
                          <span>تنسيق الزيارة المنزلية</span>
                        </p>
                        <button
                          type="button"
                          onClick={() => void handleMarkVisitCompleted()}
                          disabled={saving}
                          className="min-h-[32px] px-2.5 rounded-lg bg-emerald-700 text-white text-[11px] font-bold hover:bg-emerald-800 flex items-center gap-1 transition-colors cursor-pointer"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>تمت الزيارة الآن</span>
                        </button>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        <div>
                          <label htmlFor="visit-date" className="block text-[11px] font-semibold text-rose-900 mb-1">
                            موعد الزيارة المقترح
                          </label>
                          <input
                            id="visit-date"
                            type="date"
                            value={visitDate}
                            onChange={(e) => setVisitDate(e.target.value)}
                            className="w-full min-h-[36px] rounded-xl border border-rose-200 bg-white px-2.5 text-xs font-code text-slate-900 focus:border-blue-900 focus:outline-none"
                          />
                        </div>
                        <div>
                          <label htmlFor="visit-companion" className="block text-[11px] font-semibold text-rose-900 mb-1">
                            الخادم المرافق
                          </label>
                          <input
                            id="visit-companion"
                            type="text"
                            value={visitCompanion}
                            onChange={(e) => setVisitCompanion(e.target.value)}
                            placeholder="بيشوي عادل أو أبونا..."
                            className="w-full min-h-[36px] rounded-xl border border-rose-200 bg-white px-2.5 text-xs text-slate-900 focus:border-blue-900 focus:outline-none"
                          />
                        </div>
                      </div>

                      <div>
                        <label htmlFor="visit-map-url" className="flex items-center gap-1 text-[11px] font-semibold text-rose-900 mb-1">
                          <MapPin className="w-3.5 h-3.5" />
                          <span>رابط خرائط جوجل</span>
                        </label>
                        <input
                          id="visit-map-url"
                          type="url"
                          dir="ltr"
                          value={visitMapUrl}
                          onChange={(e) => setVisitMapUrl(e.target.value)}
                          placeholder="https://maps.app.goo.gl/..."
                          className="w-full min-h-[36px] rounded-xl border border-rose-200 bg-white px-2.5 text-xs font-code text-slate-900 focus:border-blue-900 focus:outline-none"
                        />
                      </div>
                    </div>
                  )}
                </div>

                {/* Single-Line Row: Priority Level */}
                <div className="py-2.5 flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-slate-800 flex items-center gap-1 whitespace-nowrap shrink-0">
                    <Flag className="w-3.5 h-3.5 text-rose-600 shrink-0" />
                    <span>أولوية المتابعة</span>
                  </span>
                  <div className="flex items-center gap-1 shrink-0">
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
                          className={`min-h-[32px] px-2 sm:px-2.5 rounded-lg border text-[11px] font-bold whitespace-nowrap transition-colors cursor-pointer ${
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

                {/* Single-Line Row: Next Follow-up Reminder Date (date picker only, no quick chips) */}
                <div className="pt-2.5 flex items-center justify-between gap-2.5">
                  <label
                    htmlFor="next-followup-date"
                    className="text-xs font-bold text-slate-800 flex items-center gap-1 whitespace-nowrap shrink-0"
                  >
                    <Calendar className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                    <span>تذكير المتابعة</span>
                  </label>
                  <div className="flex items-center gap-1.5 flex-1 min-w-0 max-w-[220px]">
                    <input
                      id="next-followup-date"
                      type="date"
                      value={nextFollowUpDate}
                      onChange={(e) => setNextFollowUpDate(e.target.value)}
                      className="flex-1 min-w-0 min-h-[34px] rounded-xl border border-slate-300 px-2.5 text-xs font-code text-slate-900 focus:border-blue-900 focus:outline-none"
                    />
                    {nextFollowUpDate && (
                      <button
                        type="button"
                        onClick={() => setNextFollowUpDate('')}
                        aria-label="مسح التاريخ"
                        title="مسح التاريخ"
                        className="min-h-[32px] min-w-[32px] flex items-center justify-center rounded-lg text-slate-400 hover:text-rose-700 hover:bg-rose-50 cursor-pointer shrink-0"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              </section>

              {/* CARD 4: Prayer Request & Update Notes */}
              <section className="rounded-2xl border border-slate-200/90 bg-white p-3.5 sm:p-4 space-y-3">
                <div>
                  <label
                    htmlFor="youth-prayer-request"
                    className="flex items-center gap-1.5 text-xs font-bold text-slate-800 mb-1"
                  >
                    <Heart className="w-3.5 h-3.5 text-amber-600" />
                    <span>طلبة صلاة خاصة بالشاب (اختياري)</span>
                  </label>
                  <input
                    id="youth-prayer-request"
                    type="text"
                    value={prayerRequest}
                    onChange={(e) => setPrayerRequest(e.target.value)}
                    placeholder="صلاة لأجل الشفاء / توفيق في عمل جديد / امتحانات..."
                    className="w-full min-h-[36px] rounded-xl border border-slate-300 px-3 text-xs sm:text-sm text-slate-900 focus:border-blue-900 focus:outline-none focus:ring-2 focus:ring-blue-900/15"
                  />
                </div>

                <div>
                  <label htmlFor="youth-notes" className="block text-xs font-bold text-slate-800 mb-1">
                    ملاحظات التحديث
                  </label>
                  <textarea
                    id="youth-notes"
                    rows={2}
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="مثال: يفضل الاتصال مساءً..."
                    className="w-full rounded-xl border border-slate-300 p-2.5 text-xs sm:text-sm text-slate-900 focus:border-blue-900 focus:outline-none focus:ring-2 focus:ring-blue-900/15"
                  />
                </div>
              </section>

              {/* Archive Workflow */}
              <div className="pt-1">
                {record.archive_status === 'archived' ? (
                  <div className="rounded-2xl border border-slate-300 bg-slate-100/80 p-3.5 space-y-2">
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
                          className="min-h-[36px] px-3 rounded-xl bg-blue-900 text-white text-xs font-bold hover:bg-blue-800 flex items-center gap-1.5 shrink-0 cursor-pointer"
                        >
                          <ArchiveRestore className="w-3.5 h-3.5" />
                          <span>استرجاع للقائمة</span>
                        </button>
                      )}
                    </div>
                  </div>
                ) : record.archive_status === 'pending_archive' ? (
                  <div className="rounded-2xl border border-amber-300 bg-amber-50/80 p-3.5 space-y-2.5">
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
                          className="min-h-[36px] px-3.5 rounded-xl bg-amber-700 text-white text-xs font-bold hover:bg-amber-800 flex items-center gap-1.5 cursor-pointer"
                        >
                          <Check className="w-3.5 h-3.5" />
                          <span>موافقة ونقل للأرشيف</span>
                        </button>
                      )}
                      <button
                        type="button"
                        disabled={saving}
                        onClick={() => void handleCancelOrRejectArchive()}
                        className="min-h-[36px] px-3 rounded-xl border border-amber-300 bg-white text-amber-950 text-xs font-bold hover:bg-amber-100/50 cursor-pointer"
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
                    className="w-full min-h-[40px] rounded-xl border border-dashed border-slate-300 text-slate-600 hover:border-rose-300 hover:text-rose-700 hover:bg-rose-50/40 text-xs font-bold flex items-center justify-center gap-2 transition-colors cursor-pointer"
                  >
                    <Archive className="w-4 h-4" />
                    <span>
                      {isAdmin
                        ? 'نقل الشاب للأرشيف (مع إمكانية الاسترجاع لاحقاً)'
                        : 'طلب نقل الشاب للأرشيف (بعد موافقة أمين الخدمة)'}
                    </span>
                  </button>
                ) : (
                  <div className="rounded-2xl border border-rose-200 bg-rose-50/40 p-3.5 space-y-2.5">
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
                            className={`min-h-[30px] px-2.5 rounded-lg border text-[11px] font-bold transition-colors cursor-pointer ${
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
                      className="w-full min-h-[38px] rounded-xl border border-rose-200 bg-white px-3 text-xs sm:text-sm text-slate-900 focus:border-rose-700 focus:outline-none"
                    />

                    {archiveError && <p className="text-xs font-semibold text-rose-700">{archiveError}</p>}

                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => void handleRequestArchive()}
                      className="w-full min-h-[40px] rounded-xl bg-rose-700 text-white text-xs sm:text-sm font-bold hover:bg-rose-800 disabled:opacity-60 transition-colors cursor-pointer"
                    >
                      {isAdmin
                        ? 'تأكيد نقل الشاب للأرشيف'
                        : 'إرسال طلب الأرشفة لأمين الخدمة'}
                    </button>
                  </div>
                )}
              </div>
            </form>

            <div className="px-4 sm:px-5 py-3 border-t border-slate-200 bg-slate-50 flex items-center gap-2.5 pb-safe">
              <button
                type="submit"
                form="quick-update-form"
                disabled={saving}
                className="flex-1 min-h-[44px] flex items-center justify-center gap-2 rounded-xl bg-blue-900 text-white text-sm font-bold hover:bg-blue-800 disabled:opacity-60 transition-colors cursor-pointer"
              >
                <Save className="w-4 h-4" />
                <span>{saving ? 'جاري الحفظ...' : 'حفظ التحديث'}</span>
              </button>
              <button
                type="button"
                onClick={onClose}
                className="min-h-[44px] px-5 rounded-xl border border-slate-300 bg-white text-sm font-semibold text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer"
              >
                إغلاق
              </button>
            </div>
          </>
        )}

        {/* MODE 2: Dedicated Follow-up & Attendance Logbook (Compact Composer + Spacious Scrollable Timeline) */}
        {initialTab === 'timeline' && (
          <div className="flex-1 min-h-0 flex flex-col overflow-hidden">
            {/* Slim 1-Line Summary Metrics Strip */}
            <div className="px-3.5 sm:px-5 py-1.5 bg-white border-b border-slate-100 flex items-center justify-between gap-2 text-[11px] shrink-0">
              <div className="flex items-center gap-1.5">
                <span className="text-slate-400 font-medium">المتابعات:</span>
                <strong className="font-code text-xs font-extrabold text-blue-950 tabular-nums">
                  {historyList.length}
                </strong>
              </div>
              <span aria-hidden="true" className="text-slate-200">|</span>
              <div className="flex items-center gap-1.5">
                <span className="text-slate-400 font-medium">الحضور:</span>
                <strong className="font-code text-xs font-extrabold text-emerald-700 tabular-nums">
                  {record.attended_count}
                </strong>
                {attendanceLogCount > 0 && (
                  <span className="text-[10px] text-slate-400 hidden sm:inline">
                    ({attendanceLogCount} بالسجل)
                  </span>
                )}
              </div>
              <span aria-hidden="true" className="text-slate-200">|</span>
              <div className="flex items-center gap-1.5 min-w-0">
                <span className="text-slate-400 font-medium whitespace-nowrap">آخر حضور:</span>
                <strong dir="ltr" className="font-code text-[11px] font-bold text-slate-700 tabular-nums truncate">
                  {record.last_attendance || '—'}
                </strong>
              </div>
            </div>

            {/* Ultra-Compact Follow-up Composer (stays slim so maximum room goes to timeline below) */}
            <form
              onSubmit={handleAddFollowUpEntry}
              className="px-3.5 sm:px-5 py-2.5 bg-slate-50/90 border-b border-slate-200/90 space-y-2 shrink-0 max-h-[52vh] overflow-y-auto"
            >
              {/* Row 1: Compact Follow-up Type Chips */}
              <div className="flex items-center gap-1 overflow-x-auto no-scrollbar pb-0.5">
                {FOLLOWUP_TYPES.map((item) => {
                  const Icon = item.icon;
                  const active = followUpType === item.key;
                  return (
                    <button
                      key={item.key}
                      type="button"
                      onClick={() => setFollowUpType(item.key)}
                      className={`min-h-[30px] px-2.5 rounded-lg border text-[11px] font-bold flex items-center gap-1 whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                        active
                          ? item.activeClass
                          : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-100'
                      }`}
                    >
                      <Icon className="w-3.5 h-3.5 shrink-0" />
                      <span>{item.key === 'attendance' ? 'حضور' : item.label}</span>
                    </button>
                  );
                })}
              </div>

              {/* Row 2: Details Input */}
              <input
                id="followup-text"
                type="text"
                value={followUpText}
                onChange={(e) => setFollowUpText(e.target.value)}
                aria-label={followUpType === 'attendance' ? 'تفاصيل الحضور' : 'تفاصيل المتابعة'}
                placeholder={
                  followUpType === 'attendance'
                    ? 'تفاصيل الحضور (مثال: حضر الاجتماع وكان مبسوط...)'
                    : 'اكتب تفاصيل المتابعة (مثال: كلمته واطمأنيت عليه ووعد يحضر الجمعة...)'
                }
                className="w-full min-h-[36px] rounded-xl border border-slate-300 bg-white px-3 text-xs sm:text-sm text-slate-900 focus:border-blue-900 focus:outline-none focus:ring-2 focus:ring-blue-900/15"
              />

              {/* Row 3: Compact Dual Date Row (Event Date + Optional Next Reminder) */}
              <div className="grid grid-cols-2 gap-1.5">
                <label
                  htmlFor="followup-date"
                  className="flex items-center justify-between gap-1.5 rounded-lg border border-slate-200 bg-white px-2 py-1 focus-within:border-blue-900"
                >
                  <span className="text-[10.5px] font-bold text-slate-500 whitespace-nowrap shrink-0">
                    التاريخ
                  </span>
                  <input
                    id="followup-date"
                    type="date"
                    value={eventDate}
                    onChange={(e) => setEventDate(e.target.value)}
                    className="min-w-0 flex-1 bg-transparent text-[11px] font-code font-semibold text-slate-800 focus:outline-none text-left"
                  />
                </label>

                <label
                  htmlFor="composer-next-date"
                  className="flex items-center justify-between gap-1.5 rounded-lg border border-slate-200 bg-white px-2 py-1 focus-within:border-amber-600"
                >
                  <span className="text-[10.5px] font-bold text-amber-700 whitespace-nowrap shrink-0">
                    تذكير
                  </span>
                  <input
                    id="composer-next-date"
                    type="date"
                    value={nextFollowUpDate}
                    onChange={(e) => setNextFollowUpDate(e.target.value)}
                    className="min-w-0 flex-1 bg-transparent text-[11px] font-code font-semibold text-slate-800 focus:outline-none text-left"
                  />
                  {nextFollowUpDate && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.preventDefault();
                        setNextFollowUpDate('');
                      }}
                      aria-label="مسح التذكير"
                      className="text-slate-400 hover:text-rose-700 cursor-pointer shrink-0"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  )}
                </label>
              </div>

              {followUpType === 'attendance' && (
                <label className="flex items-center gap-2 text-[11px] font-medium text-emerald-900 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={syncAttendanceStats}
                    onChange={(e) => setSyncAttendanceStats(e.target.checked)}
                    className="w-3.5 h-3.5 rounded border-emerald-400 text-emerald-700 focus:ring-emerald-700"
                  />
                  <span>تحديث آخر حضور وزيادة اللقاءات وتصفير الانقطاع تلقائياً</span>
                </label>
              )}

              {/* Row 4: Action Buttons */}
              <div className="flex items-center gap-2">
                <button
                  type="submit"
                  disabled={saving}
                  className={`flex-1 min-h-[36px] px-3 rounded-xl text-white text-xs font-bold flex items-center justify-center gap-1.5 transition-colors disabled:opacity-60 cursor-pointer ${
                    followUpType === 'attendance'
                      ? 'bg-emerald-700 hover:bg-emerald-800'
                      : 'bg-blue-900 hover:bg-blue-800'
                  }`}
                >
                  <Plus className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">
                    {saving
                      ? 'جاري التسجيل...'
                      : followUpType === 'attendance'
                      ? 'تسجيل حضور بالسجل'
                      : 'إضافة المتابعة للسجل'}
                  </span>
                </button>

                {record.archive_status !== 'archived' && record.archive_status !== 'pending_archive' && (
                  <button
                    type="button"
                    onClick={() => {
                      setShowArchiveForm((prev) => {
                        const next = !prev;
                        if (next && !archiveReasonDraft.trim() && followUpText.trim()) {
                          setArchiveReasonDraft(followUpText.trim());
                        }
                        return next;
                      });
                      setArchiveError('');
                    }}
                    className={`min-h-[36px] px-2.5 rounded-xl border text-[11px] font-bold flex items-center justify-center gap-1 whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                      showArchiveForm
                        ? 'border-rose-700 bg-rose-700 text-white'
                        : 'border-rose-200 bg-white text-rose-700 hover:bg-rose-50'
                    }`}
                    title={
                      isAdmin
                        ? 'نقل الشاب للأرشيف مباشرة'
                        : 'طلب نقل الشاب للأرشيف (بعد موافقة أمين الخدمة)'
                    }
                  >
                    <Archive className="w-3.5 h-3.5 shrink-0" />
                    <span>نقل للأرشيف</span>
                  </button>
                )}
              </div>

              {/* Inline Archive Workflow inside Follow-up screen */}
              {record.archive_status === 'archived' ? (
                <div className="rounded-xl border border-slate-300 bg-slate-100/80 px-3 py-2 flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-[11px] font-bold text-slate-900 flex items-center gap-1.5">
                      <Archive className="w-3.5 h-3.5 text-slate-600 shrink-0" />
                      <span>الشاب موجود حالياً في الأرشيف</span>
                    </p>
                    {record.archive_reason && (
                      <p className="text-[11px] text-slate-600 mt-0.5 truncate">
                        السبب: <strong>{record.archive_reason}</strong>
                      </p>
                    )}
                  </div>
                  {isAdmin && (
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => void handleRestoreFromArchive()}
                      className="min-h-[30px] px-2.5 rounded-lg bg-blue-900 text-white text-[11px] font-bold hover:bg-blue-800 flex items-center gap-1 shrink-0 cursor-pointer"
                    >
                      <ArchiveRestore className="w-3.5 h-3.5" />
                      <span>استرجاع</span>
                    </button>
                  )}
                </div>
              ) : record.archive_status === 'pending_archive' ? (
                <div className="rounded-xl border border-amber-300 bg-amber-50/90 px-3 py-2 space-y-1.5">
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <p className="text-[11px] font-bold text-amber-950 flex items-center gap-1.5">
                      <Archive className="w-3.5 h-3.5 text-amber-700 shrink-0" />
                      <span>طلب أرشفة قيد مراجعة أمين الخدمة</span>
                    </p>
                    <div className="flex items-center gap-1.5">
                      {isAdmin && (
                        <button
                          type="button"
                          disabled={saving}
                          onClick={() => void handleApproveArchive()}
                          className="min-h-[28px] px-2.5 rounded-lg bg-amber-700 text-white text-[11px] font-bold hover:bg-amber-800 flex items-center gap-1 cursor-pointer"
                        >
                          <Check className="w-3 h-3" />
                          <span>موافقة</span>
                        </button>
                      )}
                      <button
                        type="button"
                        disabled={saving}
                        onClick={() => void handleCancelOrRejectArchive()}
                        className="min-h-[28px] px-2.5 rounded-lg border border-amber-300 bg-white text-amber-950 text-[11px] font-bold hover:bg-amber-100/50 cursor-pointer"
                      >
                        {isAdmin ? 'رفض' : 'إلغاء الطلب'}
                      </button>
                    </div>
                  </div>
                  <p className="text-[11px] text-amber-900">
                    السبب: <strong>{record.archive_reason || 'غير محدد'}</strong>
                  </p>
                </div>
              ) : showArchiveForm ? (
                <div className="rounded-xl border border-rose-200 bg-rose-50/60 p-2.5 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-[11px] font-bold text-rose-950 flex items-center gap-1.5">
                      <Archive className="w-3.5 h-3.5 text-rose-700" />
                      <span>
                        {isAdmin ? 'نقل الشاب للأرشيف مباشرة' : 'طلب نقل الشاب للأرشيف (بموافقة أمين الخدمة)'}
                      </span>
                    </p>
                    <button
                      type="button"
                      onClick={() => setShowArchiveForm(false)}
                      className="text-[11px] font-semibold text-slate-500 hover:text-slate-800 cursor-pointer"
                    >
                      إلغاء
                    </button>
                  </div>

                  <div className="flex flex-wrap gap-1">
                    {ARCHIVE_REASON_CHIPS.map((chip) => {
                      const active = archiveReasonDraft === chip;
                      return (
                        <button
                          key={chip}
                          type="button"
                          onClick={() => setArchiveReasonDraft(chip)}
                          className={`min-h-[26px] px-2 rounded-lg border text-[10.5px] font-bold transition-colors cursor-pointer ${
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

                  <div className="flex items-center gap-1.5">
                    <input
                      type="text"
                      value={archiveReasonDraft}
                      onChange={(e) => setArchiveReasonDraft(e.target.value)}
                      placeholder="سبب النقل للأرشيف (مطلوب)..."
                      className="flex-1 min-w-0 min-h-[34px] rounded-lg border border-rose-200 bg-white px-2.5 text-xs text-slate-900 focus:border-rose-700 focus:outline-none"
                    />
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => void handleRequestArchive()}
                      className="min-h-[34px] px-3 rounded-lg bg-rose-700 text-white text-xs font-bold hover:bg-rose-800 disabled:opacity-60 whitespace-nowrap transition-colors cursor-pointer"
                    >
                      {isAdmin ? 'تأكيد الأرشفة' : 'إرسال الطلب'}
                    </button>
                  </div>

                  {archiveError && <p className="text-[11px] font-semibold text-rose-700">{archiveError}</p>}
                </div>
              ) : null}
            </form>

            {/* Spacious Dedicated Timeline Section */}
            <div className="flex-1 min-h-0 flex flex-col bg-white overflow-hidden">
              {/* Sub-header Bar for History List */}
              <div className="px-3.5 sm:px-5 py-2 border-b border-slate-100 flex items-center justify-between gap-2 shrink-0 bg-white">
                <div className="flex items-center gap-1.5">
                  <h4 className="text-xs font-extrabold text-slate-800">تاريخ المتابعات والحضور</h4>
                  <span className="font-code text-[10.5px] font-bold text-blue-900 bg-blue-50 border border-blue-200/70 px-1.5 py-0.5 rounded-md tabular-nums">
                    {filteredHistory.length}
                  </span>
                </div>

                {historyList.length > 0 && (
                  <div className="flex items-center gap-0.5 bg-slate-100 p-0.5 rounded-lg text-[11px] font-bold">
                    {[
                      { key: 'all' as const, label: 'الكل' },
                      { key: 'followups' as const, label: 'متابعات' },
                      { key: 'attendance' as const, label: 'حضور' },
                    ].map((tab) => (
                      <button
                        key={tab.key}
                        type="button"
                        onClick={() => setHistoryFilter(tab.key)}
                        className={`px-2 py-0.5 rounded-md transition-colors cursor-pointer ${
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

              {/* Scrollable High-Readability Timeline Entries */}
              <div className="flex-1 min-h-0 overflow-y-auto px-3.5 sm:px-5 py-2.5 pb-safe">
                {filteredHistory.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-slate-200 py-8 px-4 text-center">
                    <History className="w-7 h-7 text-slate-300 mx-auto mb-1.5" />
                    <p className="text-xs sm:text-sm font-bold text-slate-700">لا توجد سجلات متابعة بعد</p>
                    <p className="text-[11px] text-slate-500 mt-0.5">
                      سجّل أول مكالمة أو زيارة أو حضور للشاب من الأعلى ليُحفظ هنا بشكل مرتب.
                    </p>
                  </div>
                ) : (
                  <ol className="relative space-y-2">
                    {(() => {
                      const latestUpdateEntry = historyList.find(
                        (e) =>
                          e.note.trim().startsWith('تحديث بيانات') ||
                          e.note.trim() === 'تم تحديث بيانات الشاب' ||
                          (e.type === 'update' &&
                            !e.note.includes('الأرشيف') &&
                            !e.note.includes('الأرشفة'))
                      );
                      const savedProfileNote = (record.notes || '').trim();

                      return filteredHistory.map((entry, idx) => {
                        const meta = getEntryMeta(entry);
                        const EntryIcon = meta.icon;
                        const displayDate = entry.eventDate || formatArabicDateTime(entry.date);
                        const isLatestUpdate = entry === latestUpdateEntry;
                        const rawNote = entry.note || '';

                        // Split embedded " — ملاحظة: ..." or attach saved record.notes for legacy update rows
                        let mainNoteText = rawNote;
                        let attachedUpdateNote = '';
                        const noteSplitIdx = rawNote.indexOf('— ملاحظة:');
                        if (noteSplitIdx !== -1) {
                          mainNoteText = rawNote.slice(0, noteSplitIdx).trim();
                          attachedUpdateNote = rawNote
                            .slice(noteSplitIdx + '— ملاحظة:'.length)
                            .trim();
                        } else if (
                          isLatestUpdate &&
                          savedProfileNote &&
                          !rawNote.includes(savedProfileNote)
                        ) {
                          attachedUpdateNote = savedProfileNote;
                        }

                        return (
                          <li
                            key={`${entry.date}-${idx}`}
                            className="group rounded-xl bg-slate-50/60 hover:bg-white border border-slate-200/80 hover:border-slate-300/90 px-3 py-2 transition-colors"
                          >
                            <div className="flex items-start gap-2.5">
                              <div
                                className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 mt-0.5 ${meta.iconBg}`}
                              >
                                <EntryIcon className="w-3.5 h-3.5" />
                              </div>

                              <div className="flex-1 min-w-0">
                                <div className="flex items-center justify-between gap-2">
                                  <div className="flex items-center gap-1.5 text-[11px] sm:text-xs min-w-0">
                                    <span className={`font-extrabold whitespace-nowrap ${meta.tone}`}>
                                      {meta.label}
                                    </span>
                                    <span aria-hidden="true" className="text-slate-300">
                                      ·
                                    </span>
                                    <span className="font-semibold text-slate-700 truncate">
                                      {entry.servant}
                                    </span>
                                  </div>

                                  <div className="flex items-center gap-1 shrink-0">
                                    <span
                                      dir="ltr"
                                      className="font-code text-[10.5px] font-semibold text-slate-500 tabular-nums"
                                    >
                                      {displayDate}
                                    </span>
                                    <button
                                      type="button"
                                      onClick={() => void handleDeleteHistoryEntry(idx)}
                                      disabled={saving}
                                      className="p-1 rounded-md text-slate-400 hover:text-rose-700 hover:bg-rose-50 transition-colors cursor-pointer"
                                      title="حذف هذا السجل"
                                      aria-label="حذف السجل"
                                    >
                                      <Trash2 className="w-3.5 h-3.5" />
                                    </button>
                                  </div>
                                </div>

                                {mainNoteText && (
                                  <p className="text-xs sm:text-[13px] text-slate-800 leading-relaxed mt-0.5 break-words">
                                    {mainNoteText}
                                  </p>
                                )}

                                {attachedUpdateNote && (
                                  <p className="text-xs sm:text-[13px] text-blue-950 font-semibold leading-relaxed mt-1 bg-blue-50/70 border border-blue-200/70 rounded-lg px-2.5 py-1 break-words">
                                    <span className="text-blue-800 font-bold">ملاحظة: </span>
                                    {attachedUpdateNote}
                                  </p>
                                )}
                              </div>
                            </div>
                          </li>
                        );
                      });
                    })()}
                  </ol>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
