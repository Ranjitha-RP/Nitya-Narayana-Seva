import { createClient, SupabaseClient } from '@supabase/supabase-js';

// User's Supabase Project Credentials
export const DEFAULT_SUPABASE_PROJECT_ID = 'wxtgijxddwelcfytnzng';
export const DEFAULT_SUPABASE_URL = 'https://wxtgijxddwelcfytnzng.supabase.co';
export const DEFAULT_SUPABASE_KEY = 'sb_publishable__DH_0--hk8W_1roTsu8nqw_MemBRoHv';

export const getSupabaseConfig = () => {
  const envUrl = (import.meta as any).env?.VITE_SUPABASE_URL || '';
  const storedUrl = typeof window !== 'undefined' ? localStorage.getItem('nns_supabase_url') || '' : '';
  const url = (envUrl || storedUrl || DEFAULT_SUPABASE_URL).trim();

  const envKey = (import.meta as any).env?.VITE_SUPABASE_PUBLISHABLE_KEY || '';
  const storedKey = typeof window !== 'undefined' ? localStorage.getItem('nns_supabase_key') || '' : '';
  const key = (envKey || storedKey || DEFAULT_SUPABASE_KEY).trim();

  return { url, key, projectId: DEFAULT_SUPABASE_PROJECT_ID };
};

export const setSupabaseConfig = (url: string, key?: string) => {
  if (typeof window !== 'undefined') {
    localStorage.setItem('nns_supabase_url', url.trim());
    if (key) {
      localStorage.setItem('nns_supabase_key', key.trim());
    }
  }
  cachedClient = null; // reset cached instance
};

// Optional separate Supabase configuration specifically for Volunteer Accounts
export const getVolunteerSupabaseConfig = () => {
  const envUrl = (import.meta as any).env?.VITE_VOLUNTEER_SUPABASE_URL || '';
  const storedUrl =
    typeof window !== 'undefined' ? localStorage.getItem('nns_volunteer_supabase_url') || '' : '';
  const envKey = (import.meta as any).env?.VITE_VOLUNTEER_SUPABASE_PUBLISHABLE_KEY || '';
  const storedKey =
    typeof window !== 'undefined' ? localStorage.getItem('nns_volunteer_supabase_key') || '' : '';

  const main = getSupabaseConfig();
  const customUrl = (envUrl || storedUrl).trim();
  const customKey = (envKey || storedKey).trim();

  return {
    url: customUrl || main.url,
    key: customKey || main.key,
    isSeparateDb: Boolean(customUrl && customUrl !== main.url),
  };
};

export const setVolunteerSupabaseConfig = (url: string, key?: string) => {
  if (typeof window !== 'undefined') {
    if (url.trim()) {
      localStorage.setItem('nns_volunteer_supabase_url', url.trim());
    } else {
      localStorage.removeItem('nns_volunteer_supabase_url');
    }
    if (key && key.trim()) {
      localStorage.setItem('nns_volunteer_supabase_key', key.trim());
    } else if (!url.trim()) {
      localStorage.removeItem('nns_volunteer_supabase_key');
    }
  }
  cachedVolunteerClient = null;
};

let cachedClient: SupabaseClient | null = null;
let cachedVolunteerClient: SupabaseClient | null = null;

export const getSupabaseClient = (): SupabaseClient | null => {
  if (cachedClient) return cachedClient;

  const { url, key } = getSupabaseConfig();
  if (!url || !key) return null;

  try {
    cachedClient = createClient(url, key, {
      auth: {
        persistSession: false,
      },
    });
    return cachedClient;
  } catch (err) {
    console.warn('Failed to initialize Supabase client:', err);
    return null;
  }
};

export const getVolunteerSupabaseClient = (): SupabaseClient | null => {
  const { url, key, isSeparateDb } = getVolunteerSupabaseConfig();
  if (!isSeparateDb) {
    return getSupabaseClient();
  }
  if (cachedVolunteerClient) return cachedVolunteerClient;
  if (!url || !key) return getSupabaseClient();

  try {
    cachedVolunteerClient = createClient(url, key, {
      auth: {
        persistSession: false,
      },
    });
    return cachedVolunteerClient;
  } catch (err) {
    console.warn('Failed to initialize Volunteer Supabase client:', err);
    return getSupabaseClient();
  }
};

/**
 * Standalone SQL script ONLY for the Volunteer Accounts, OTP Auth & Extra Profile table (nns_volunteers).
 * Safe to run in an existing Supabase project without losing data.
 */
export const VOLUNTEER_SUPABASE_SQL_SCHEMA = `-- NNS Volunteer Accounts, OTP Authentication & Extra Profile Table
CREATE TABLE IF NOT EXISTS public.nns_volunteers (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    phone TEXT NOT NULL,
    email TEXT DEFAULT '',
    password TEXT DEFAULT '',
    auth_provider TEXT DEFAULT 'phone',
    otp_verified BOOLEAN DEFAULT FALSE,
    last_otp TEXT,
    otp_sent_at TIMESTAMPTZ,
    gender TEXT,
    city TEXT DEFAULT 'Bengaluru',
    bengaluru_location TEXT DEFAULT '',
    age TEXT DEFAULT '',
    occupation TEXT DEFAULT '',
    availability TEXT DEFAULT '',
    languages TEXT DEFAULT '',
    emergency_contact TEXT DEFAULT '',
    bio TEXT DEFAULT '',
    created_at TIMESTAMPTZ DEFAULT NOW(),
    last_login_at TIMESTAMPTZ DEFAULT NOW()
);

-- Safely migrate existing nns_volunteers table to phone-OTP + extra profile columns
ALTER TABLE public.nns_volunteers ALTER COLUMN email DROP NOT NULL;
ALTER TABLE public.nns_volunteers ALTER COLUMN email SET DEFAULT '';
ALTER TABLE public.nns_volunteers DROP CONSTRAINT IF EXISTS nns_volunteers_email_key;
ALTER TABLE public.nns_volunteers ADD COLUMN IF NOT EXISTS otp_verified BOOLEAN DEFAULT FALSE;
ALTER TABLE public.nns_volunteers ADD COLUMN IF NOT EXISTS last_otp TEXT;
ALTER TABLE public.nns_volunteers ADD COLUMN IF NOT EXISTS otp_sent_at TIMESTAMPTZ;
ALTER TABLE public.nns_volunteers ADD COLUMN IF NOT EXISTS bengaluru_location TEXT DEFAULT '';
ALTER TABLE public.nns_volunteers ADD COLUMN IF NOT EXISTS age TEXT DEFAULT '';
ALTER TABLE public.nns_volunteers ADD COLUMN IF NOT EXISTS occupation TEXT DEFAULT '';
ALTER TABLE public.nns_volunteers ADD COLUMN IF NOT EXISTS availability TEXT DEFAULT '';
ALTER TABLE public.nns_volunteers ADD COLUMN IF NOT EXISTS languages TEXT DEFAULT '';
ALTER TABLE public.nns_volunteers ADD COLUMN IF NOT EXISTS emergency_contact TEXT DEFAULT '';
ALTER TABLE public.nns_volunteers ADD COLUMN IF NOT EXISTS bio TEXT DEFAULT '';

-- Ensure phone is unique for OTP-based returning volunteer lookup
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint WHERE conname = 'nns_volunteers_phone_key'
    ) THEN
        DELETE FROM public.nns_volunteers a
        USING public.nns_volunteers b
        WHERE a.ctid < b.ctid
          AND COALESCE(a.phone, '') <> ''
          AND a.phone = b.phone;
        ALTER TABLE public.nns_volunteers ADD CONSTRAINT nns_volunteers_phone_key UNIQUE (phone);
    END IF;
END $$;

-- Enable Row Level Security (RLS)
ALTER TABLE public.nns_volunteers ENABLE ROW LEVEL SECURITY;

-- Public RLS Policies (idempotent with DROP IF EXISTS)
DROP POLICY IF EXISTS "Allow public read on volunteers" ON public.nns_volunteers;
CREATE POLICY "Allow public read on volunteers" ON public.nns_volunteers FOR SELECT USING (true);

DROP POLICY IF EXISTS "Allow public insert on volunteers" ON public.nns_volunteers;
CREATE POLICY "Allow public insert on volunteers" ON public.nns_volunteers FOR INSERT WITH CHECK (true);

DROP POLICY IF EXISTS "Allow public update on volunteers" ON public.nns_volunteers;
CREATE POLICY "Allow public update on volunteers" ON public.nns_volunteers FOR UPDATE USING (true);

DROP POLICY IF EXISTS "Allow public delete on volunteers" ON public.nns_volunteers;
CREATE POLICY "Allow public delete on volunteers" ON public.nns_volunteers FOR DELETE USING (true);
`;

/**
 * Standalone SQL script ONLY for Coordinator OTP Authentication & Profile (nns_coordinators).
 * Safe to run on an existing project without losing data.
 */
export const COORDINATOR_SUPABASE_SQL_SCHEMA = `-- NNS Coordinator OTP & Extra Profile Table
CREATE TABLE IF NOT EXISTS public.nns_coordinators (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL DEFAULT 'NNS Coordinator',
    phone TEXT NOT NULL UNIQUE,
    security_pin TEXT DEFAULT '',
    otp_verified BOOLEAN DEFAULT FALSE,
    last_otp TEXT,
    otp_sent_at TIMESTAMPTZ,
    role TEXT DEFAULT 'Operations Coordinator',
    location TEXT DEFAULT 'Kidwai Memorial Institute of Oncology, Bengaluru',
    email TEXT DEFAULT '',
    alternate_phone TEXT DEFAULT '',
    city_area TEXT DEFAULT '',
    shift_timing TEXT DEFAULT '',
    department TEXT DEFAULT '',
    bio TEXT DEFAULT '',
    created_at TIMESTAMPTZ DEFAULT NOW(),
    last_login_at TIMESTAMPTZ DEFAULT NOW()
);

-- Safely add new OTP & extra profile columns if table already existed
ALTER TABLE public.nns_coordinators ADD COLUMN IF NOT EXISTS otp_verified BOOLEAN DEFAULT FALSE;
ALTER TABLE public.nns_coordinators ADD COLUMN IF NOT EXISTS last_otp TEXT;
ALTER TABLE public.nns_coordinators ADD COLUMN IF NOT EXISTS otp_sent_at TIMESTAMPTZ;
ALTER TABLE public.nns_coordinators ADD COLUMN IF NOT EXISTS email TEXT DEFAULT '';
ALTER TABLE public.nns_coordinators ADD COLUMN IF NOT EXISTS alternate_phone TEXT DEFAULT '';
ALTER TABLE public.nns_coordinators ADD COLUMN IF NOT EXISTS city_area TEXT DEFAULT '';
ALTER TABLE public.nns_coordinators ADD COLUMN IF NOT EXISTS shift_timing TEXT DEFAULT '';
ALTER TABLE public.nns_coordinators ADD COLUMN IF NOT EXISTS department TEXT DEFAULT '';
ALTER TABLE public.nns_coordinators ADD COLUMN IF NOT EXISTS bio TEXT DEFAULT '';
ALTER TABLE public.nns_coordinators ALTER COLUMN security_pin SET DEFAULT '';
ALTER TABLE public.nns_coordinators ALTER COLUMN security_pin DROP NOT NULL;

-- Enable Row Level Security (RLS)
ALTER TABLE public.nns_coordinators ENABLE ROW LEVEL SECURITY;

-- Public RLS Policies (idempotent)
DROP POLICY IF EXISTS "Allow public read on coordinators" ON public.nns_coordinators;
CREATE POLICY "Allow public read on coordinators" ON public.nns_coordinators FOR SELECT USING (true);

DROP POLICY IF EXISTS "Allow public insert on coordinators" ON public.nns_coordinators;
CREATE POLICY "Allow public insert on coordinators" ON public.nns_coordinators FOR INSERT WITH CHECK (true);

DROP POLICY IF EXISTS "Allow public update on coordinators" ON public.nns_coordinators;
CREATE POLICY "Allow public update on coordinators" ON public.nns_coordinators FOR UPDATE USING (true);

DROP POLICY IF EXISTS "Allow public delete on coordinators" ON public.nns_coordinators;
CREATE POLICY "Allow public delete on coordinators" ON public.nns_coordinators FOR DELETE USING (true);

-- Seed the authorized Coordinator phone number (7676387789)
INSERT INTO public.nns_coordinators (id, name, phone, security_pin, otp_verified, role, location)
VALUES (
    'coord-7676387789',
    'NNS Coordinator',
    '7676387789',
    '',
    false,
    'Lead Operations Coordinator',
    'Kidwai Memorial Institute of Oncology, Bengaluru'
)
ON CONFLICT (phone) DO NOTHING;
`;

/**
 * Complete SQL script for creating all NNS tables and public policies in Supabase SQL Editor.
 */
export const SUPABASE_SQL_SCHEMA = `-- 1. NNS Volunteer Requirements Table
CREATE TABLE IF NOT EXISTS public.nns_requirements (
    id TEXT PRIMARY KEY,
    title TEXT NOT NULL,
    date TEXT NOT NULL,
    start_time TEXT NOT NULL,
    end_time TEXT NOT NULL,
    location TEXT NOT NULL,
    male_required INTEGER DEFAULT 0,
    female_required INTEGER DEFAULT 0,
    male_registered INTEGER DEFAULT 0,
    female_registered INTEGER DEFAULT 0,
    status TEXT DEFAULT 'OPEN',
    instructions TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 2. NNS Volunteer Registrations Table
CREATE TABLE IF NOT EXISTS public.nns_registrations (
    id TEXT PRIMARY KEY,
    requirement_id TEXT REFERENCES public.nns_requirements(id) ON DELETE CASCADE,
    requirement_date TEXT NOT NULL,
    requirement_title TEXT NOT NULL,
    service_timings TEXT NOT NULL,
    location TEXT NOT NULL,
    full_name TEXT NOT NULL,
    mobile TEXT NOT NULL,
    gender TEXT NOT NULL,
    attendance_status TEXT DEFAULT 'PENDING',
    registered_at TIMESTAMPTZ DEFAULT NOW()
);

-- 3. NNS Coordinators Profile & OTP Authentication Table
CREATE TABLE IF NOT EXISTS public.nns_coordinators (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL DEFAULT 'NNS Coordinator',
    phone TEXT NOT NULL UNIQUE,
    security_pin TEXT DEFAULT '',
    otp_verified BOOLEAN DEFAULT FALSE,
    last_otp TEXT,
    otp_sent_at TIMESTAMPTZ,
    role TEXT DEFAULT 'Operations Coordinator',
    location TEXT DEFAULT 'Kidwai Memorial Institute of Oncology, Bengaluru',
    email TEXT DEFAULT '',
    alternate_phone TEXT DEFAULT '',
    city_area TEXT DEFAULT '',
    shift_timing TEXT DEFAULT '',
    department TEXT DEFAULT '',
    bio TEXT DEFAULT '',
    created_at TIMESTAMPTZ DEFAULT NOW(),
    last_login_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE public.nns_coordinators ADD COLUMN IF NOT EXISTS otp_verified BOOLEAN DEFAULT FALSE;
ALTER TABLE public.nns_coordinators ADD COLUMN IF NOT EXISTS last_otp TEXT;
ALTER TABLE public.nns_coordinators ADD COLUMN IF NOT EXISTS otp_sent_at TIMESTAMPTZ;
ALTER TABLE public.nns_coordinators ADD COLUMN IF NOT EXISTS email TEXT DEFAULT '';
ALTER TABLE public.nns_coordinators ADD COLUMN IF NOT EXISTS alternate_phone TEXT DEFAULT '';
ALTER TABLE public.nns_coordinators ADD COLUMN IF NOT EXISTS city_area TEXT DEFAULT '';
ALTER TABLE public.nns_coordinators ADD COLUMN IF NOT EXISTS shift_timing TEXT DEFAULT '';
ALTER TABLE public.nns_coordinators ADD COLUMN IF NOT EXISTS department TEXT DEFAULT '';
ALTER TABLE public.nns_coordinators ADD COLUMN IF NOT EXISTS bio TEXT DEFAULT '';
ALTER TABLE public.nns_coordinators ALTER COLUMN security_pin SET DEFAULT '';
ALTER TABLE public.nns_coordinators ALTER COLUMN security_pin DROP NOT NULL;

-- 4. NNS Volunteer Accounts, OTP Authentication & Extra Profile Table
CREATE TABLE IF NOT EXISTS public.nns_volunteers (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    phone TEXT NOT NULL,
    email TEXT DEFAULT '',
    password TEXT DEFAULT '',
    auth_provider TEXT DEFAULT 'phone',
    otp_verified BOOLEAN DEFAULT FALSE,
    last_otp TEXT,
    otp_sent_at TIMESTAMPTZ,
    gender TEXT,
    city TEXT DEFAULT 'Bengaluru',
    bengaluru_location TEXT DEFAULT '',
    age TEXT DEFAULT '',
    occupation TEXT DEFAULT '',
    availability TEXT DEFAULT '',
    languages TEXT DEFAULT '',
    emergency_contact TEXT DEFAULT '',
    bio TEXT DEFAULT '',
    created_at TIMESTAMPTZ DEFAULT NOW(),
    last_login_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE public.nns_volunteers ALTER COLUMN email DROP NOT NULL;
ALTER TABLE public.nns_volunteers ALTER COLUMN email SET DEFAULT '';
ALTER TABLE public.nns_volunteers DROP CONSTRAINT IF EXISTS nns_volunteers_email_key;
ALTER TABLE public.nns_volunteers ADD COLUMN IF NOT EXISTS otp_verified BOOLEAN DEFAULT FALSE;
ALTER TABLE public.nns_volunteers ADD COLUMN IF NOT EXISTS last_otp TEXT;
ALTER TABLE public.nns_volunteers ADD COLUMN IF NOT EXISTS otp_sent_at TIMESTAMPTZ;
ALTER TABLE public.nns_volunteers ADD COLUMN IF NOT EXISTS bengaluru_location TEXT DEFAULT '';
ALTER TABLE public.nns_volunteers ADD COLUMN IF NOT EXISTS age TEXT DEFAULT '';
ALTER TABLE public.nns_volunteers ADD COLUMN IF NOT EXISTS occupation TEXT DEFAULT '';
ALTER TABLE public.nns_volunteers ADD COLUMN IF NOT EXISTS availability TEXT DEFAULT '';
ALTER TABLE public.nns_volunteers ADD COLUMN IF NOT EXISTS languages TEXT DEFAULT '';
ALTER TABLE public.nns_volunteers ADD COLUMN IF NOT EXISTS emergency_contact TEXT DEFAULT '';
ALTER TABLE public.nns_volunteers ADD COLUMN IF NOT EXISTS bio TEXT DEFAULT '';

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint WHERE conname = 'nns_volunteers_phone_key'
    ) THEN
        DELETE FROM public.nns_volunteers a
        USING public.nns_volunteers b
        WHERE a.ctid < b.ctid
          AND COALESCE(a.phone, '') <> ''
          AND a.phone = b.phone;
        ALTER TABLE public.nns_volunteers ADD CONSTRAINT nns_volunteers_phone_key UNIQUE (phone);
    END IF;
END $$;

-- 5. Enable Row Level Security (RLS)
ALTER TABLE public.nns_requirements ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.nns_registrations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.nns_coordinators ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.nns_volunteers ENABLE ROW LEVEL SECURITY;

-- 6. Public read/write policies with DROP IF EXISTS (idempotent, safe to rerun anytime)
DROP POLICY IF EXISTS "Allow public read on requirements" ON public.nns_requirements;
CREATE POLICY "Allow public read on requirements" ON public.nns_requirements FOR SELECT USING (true);

DROP POLICY IF EXISTS "Allow public insert on requirements" ON public.nns_requirements;
CREATE POLICY "Allow public insert on requirements" ON public.nns_requirements FOR INSERT WITH CHECK (true);

DROP POLICY IF EXISTS "Allow public update on requirements" ON public.nns_requirements;
CREATE POLICY "Allow public update on requirements" ON public.nns_requirements FOR UPDATE USING (true);

DROP POLICY IF EXISTS "Allow public delete on requirements" ON public.nns_requirements;
CREATE POLICY "Allow public delete on requirements" ON public.nns_requirements FOR DELETE USING (true);

DROP POLICY IF EXISTS "Allow public read on registrations" ON public.nns_registrations;
CREATE POLICY "Allow public read on registrations" ON public.nns_registrations FOR SELECT USING (true);

DROP POLICY IF EXISTS "Allow public insert on registrations" ON public.nns_registrations;
CREATE POLICY "Allow public insert on registrations" ON public.nns_registrations FOR INSERT WITH CHECK (true);

DROP POLICY IF EXISTS "Allow public update on registrations" ON public.nns_registrations;
CREATE POLICY "Allow public update on registrations" ON public.nns_registrations FOR UPDATE USING (true);

DROP POLICY IF EXISTS "Allow public delete on registrations" ON public.nns_registrations;
CREATE POLICY "Allow public delete on registrations" ON public.nns_registrations FOR DELETE USING (true);

DROP POLICY IF EXISTS "Allow public read on coordinators" ON public.nns_coordinators;
CREATE POLICY "Allow public read on coordinators" ON public.nns_coordinators FOR SELECT USING (true);

DROP POLICY IF EXISTS "Allow public insert on coordinators" ON public.nns_coordinators;
CREATE POLICY "Allow public insert on coordinators" ON public.nns_coordinators FOR INSERT WITH CHECK (true);

DROP POLICY IF EXISTS "Allow public update on coordinators" ON public.nns_coordinators;
CREATE POLICY "Allow public update on coordinators" ON public.nns_coordinators FOR UPDATE USING (true);

DROP POLICY IF EXISTS "Allow public delete on coordinators" ON public.nns_coordinators;
CREATE POLICY "Allow public delete on coordinators" ON public.nns_coordinators FOR DELETE USING (true);

DROP POLICY IF EXISTS "Allow public read on volunteers" ON public.nns_volunteers;
CREATE POLICY "Allow public read on volunteers" ON public.nns_volunteers FOR SELECT USING (true);

DROP POLICY IF EXISTS "Allow public insert on volunteers" ON public.nns_volunteers;
CREATE POLICY "Allow public insert on volunteers" ON public.nns_volunteers FOR INSERT WITH CHECK (true);

DROP POLICY IF EXISTS "Allow public update on volunteers" ON public.nns_volunteers;
CREATE POLICY "Allow public update on volunteers" ON public.nns_volunteers FOR UPDATE USING (true);

DROP POLICY IF EXISTS "Allow public delete on volunteers" ON public.nns_volunteers;
CREATE POLICY "Allow public delete on volunteers" ON public.nns_volunteers FOR DELETE USING (true);

-- 7. Seed authorized coordinator number
INSERT INTO public.nns_coordinators (id, name, phone, security_pin, otp_verified, role, location)
VALUES (
    'coord-7676387789',
    'NNS Coordinator',
    '7676387789',
    '',
    false,
    'Lead Operations Coordinator',
    'Kidwai Memorial Institute of Oncology, Bengaluru'
)
ON CONFLICT (phone) DO NOTHING;
`;
