export const SUPABASE_SETUP_SQL = `-- =========================================================
-- نظام راعِينا | Ra'eena — إعداد قاعدة بيانات Supabase
-- انسخ هذا الكود وشغّله داخل Supabase SQL Editor
-- =========================================================

-- 1. جدول متابعة افتقاد الشباب (مطابق لـ 18 عمود إكسل + حقول النظام)
CREATE TABLE IF NOT EXISTS public.youth_visitation (
  youth_code TEXT PRIMARY KEY,
  week_label TEXT DEFAULT '',
  servant_name TEXT NOT NULL DEFAULT '',
  youth_name TEXT NOT NULL DEFAULT '',
  phone TEXT DEFAULT '',
  last_attendance TEXT DEFAULT '',
  reference_date TEXT DEFAULT '',
  total_weeks_2026 INTEGER DEFAULT 0,
  attended_count INTEGER DEFAULT 0,
  consecutive_absent INTEGER DEFAULT 0,
  total_absent_2026 INTEGER DEFAULT 0,
  in_or_out_uae TEXT DEFAULT '',
  emirate_area TEXT DEFAULT '',
  absence_reason TEXT DEFAULT '',
  another_church TEXT DEFAULT '',
  residency_status TEXT DEFAULT '',
  visit_required TEXT DEFAULT '',
  notes TEXT DEFAULT '',
  is_latest_batch BOOLEAN DEFAULT TRUE,
  call_history JSONB DEFAULT '[]'::jsonb,
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- فهارس لتسريع البحث والتصفية
CREATE INDEX IF NOT EXISTS idx_youth_visitation_servant
  ON public.youth_visitation (servant_name);

CREATE INDEX IF NOT EXISTS idx_youth_visitation_latest
  ON public.youth_visitation (is_latest_batch);

CREATE INDEX IF NOT EXISTS idx_youth_visitation_visit_req
  ON public.youth_visitation (visit_required);

-- 2. جدول إعدادات النظام وأكواد الدخول (اختياري وموصى به لمزامنة PIN بين الأجهزة)
CREATE TABLE IF NOT EXISTS public.raeena_settings (
  id TEXT PRIMARY KEY DEFAULT 'default',
  admin_pin TEXT NOT NULL DEFAULT '1234',
  servant_pins JSONB DEFAULT '{}'::jsonb,
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

INSERT INTO public.raeena_settings (id, admin_pin, servant_pins)
VALUES ('default', '1234', '{}'::jsonb)
ON CONFLICT (id) DO NOTHING;

-- 3. تفعيل Row Level Security مع سياسات الوصول لتطبيق الخدام
ALTER TABLE public.youth_visitation ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.raeena_settings ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Allow full access for Ra'eena app" ON public.youth_visitation;
CREATE POLICY "Allow full access for Ra'eena app"
  ON public.youth_visitation
  FOR ALL
  USING (true)
  WITH CHECK (true);

DROP POLICY IF EXISTS "Allow settings access for Ra'eena app" ON public.raeena_settings;
CREATE POLICY "Allow settings access for Ra'eena app"
  ON public.raeena_settings
  FOR ALL
  USING (true)
  WITH CHECK (true);
`;
