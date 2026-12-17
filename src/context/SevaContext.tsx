import React, { createContext, useContext, useState, useEffect } from 'react';
import {
  VolunteerRequirement,
  VolunteerRegistration,
  Gender,
  OpportunityStatus,
  AttendanceStatus,
  CoordinatorProfile,
  VolunteerProfile,
} from '../types';

import {
  getSupabaseClient,
  getSupabaseConfig,
  setSupabaseConfig,
  getVolunteerSupabaseClient,
  getVolunteerSupabaseConfig,
  setVolunteerSupabaseConfig,
} from '../lib/supabase';

interface SevaContextType {
  requirements: VolunteerRequirement[];
  registrations: VolunteerRegistration[];
  currentVolunteerMobile: string;
  setCurrentVolunteerMobile: (mobile: string) => void;
  isCoordinatorLoggedIn: boolean;
  coordinatorEmail: string;
  currentCoordinator: CoordinatorProfile | null;
  requestCoordinatorLogin: (phone: string) => Promise<{
    status: 'OTP_SENT' | 'ALREADY_REGISTERED' | 'NOT_REGISTERED' | 'INVALID';
    phone?: string;
    codePreview?: string;
    error?: string;
  }>;
  verifyCoordinatorOtp: (
    phone: string,
    code: string
  ) => Promise<{ success: boolean; error?: string }>;
  updateCoordinatorProfile: (
    updates: Partial<CoordinatorProfile>
  ) => Promise<{ success: boolean; error?: string }>;
  logoutCoordinator: () => void;
  registerVolunteer: (data: {
    requirementId: string;
    fullName: string;
    mobile: string;
    gender: Gender;
  }) => { success: boolean; error?: string; registration?: VolunteerRegistration };
  cancelRegistration: (registrationId: string) => { success: boolean; error?: string };
  createRequirement: (data: {
    title: string;
    date: string;
    startTime: string;
    endTime: string;
    location: string;
    maleRequired: number;
    femaleRequired: number;
    instructions: string;
    registrationDeadline?: string;
  }) => VolunteerRequirement;
  updateRequirementStatus: (id: string, status: OpportunityStatus) => void;
  updateRequirementSlots: (id: string, maleRequired: number, femaleRequired: number) => void;
  deleteRequirement: (id: string) => void;
  markAttendance: (registrationId: string, status: AttendanceStatus) => void;
  resetDemoData: () => void;
  generateWhatsAppAnnouncement: (requirementId: string) => string;
  // Volunteer Authentication & Account
  isVolunteerLoggedIn: boolean;
  currentVolunteer: VolunteerProfile | null;
  requestVolunteerLogin: (params: {
    name: string;
    phone: string;
    bengaluruLocation: string;
  }) => Promise<{
    status: 'OTP_SENT' | 'ALREADY_VERIFIED' | 'INVALID';
    phone?: string;
    codePreview?: string;
    error?: string;
  }>;
  verifyVolunteerOtp: (
    phone: string,
    code: string
  ) => Promise<{ success: boolean; error?: string }>;
  updateVolunteerProfile: (
    updates: Partial<VolunteerProfile>
  ) => Promise<{ success: boolean; error?: string }>;
  logoutVolunteer: () => void;
  // Supabase Backend Integration
  isSupabaseConnected: boolean;
  supabaseProjectUrl: string;
  updateSupabaseUrl: (url: string) => Promise<{ success: boolean; error?: string }>;
  volunteerSupabaseUrl: string;
  isSeparateVolunteerDb: boolean;
  updateVolunteerSupabaseConfig: (
    url: string,
    key: string
  ) => Promise<{ success: boolean; error?: string }>;
  isSyncing: boolean;
  syncWithSupabase: () => Promise<void>;
}

const STORAGE_KEY_REQ = 'nns_requirements_clean_v5';
const STORAGE_KEY_REG = 'nns_registrations_clean_v5';
const STORAGE_KEY_VOL_MOBILE = 'nns_volunteer_mobile_clean_v5';
const STORAGE_KEY_COORD_AUTH = 'nns_coord_auth_clean_v5';
const STORAGE_KEY_COORD_PROFILE = 'nns_coord_profile_v5';
const STORAGE_KEY_COORD_VERIFIED = 'nns_coord_verified_phones_v1';
const STORAGE_KEY_VOL_AUTH = 'nns_vol_auth_v5';
const STORAGE_KEY_VOL_PROFILE = 'nns_vol_profile_v5';
const STORAGE_KEY_VOL_ACCOUNTS = 'nns_vol_accounts_v5';
const STORAGE_KEY_VOL_VERIFIED = 'nns_vol_verified_phones_v1';

const AUTHORIZED_COORDINATOR_PHONE = '7676387789';

// Clear out legacy mock data from previous version if present in localStorage
try {
  localStorage.removeItem('nns_requirements_v1');
  localStorage.removeItem('nns_registrations_v1');
  localStorage.removeItem('nns_volunteer_mobile_v1');
  localStorage.removeItem('nns_requirements_clean_v2');
  localStorage.removeItem('nns_registrations_clean_v2');
  localStorage.removeItem('nns_requirements_clean_v3');
  localStorage.removeItem('nns_registrations_clean_v3');
  localStorage.removeItem('nns_requirements_clean_v4');
  localStorage.removeItem('nns_registrations_clean_v4');
} catch {
  // ignore
}

const mapRowToRequirement = (row: any): VolunteerRequirement => ({
  id: row.id,
  title: row.title,
  date: row.date,
  startTime: row.start_time || row.startTime,
  endTime: row.end_time || row.endTime,
  location: row.location,
  maleRequired: Number(row.male_required ?? row.maleRequired) || 0,
  femaleRequired: Number(row.female_required ?? row.femaleRequired) || 0,
  maleRegistered: Number(row.male_registered ?? row.maleRegistered) || 0,
  femaleRegistered: Number(row.female_registered ?? row.femaleRegistered) || 0,
  status: (row.status as OpportunityStatus) || 'OPEN',
  instructions: row.instructions || '',
  registrationDeadline: row.registration_deadline || row.registrationDeadline,
  createdAt: row.created_at || row.createdAt || new Date().toISOString(),
});

const mapRowToRegistration = (row: any): VolunteerRegistration => ({
  id: row.id,
  requirementId: row.requirement_id || row.requirementId,
  requirementDate: row.requirement_date || row.requirementDate,
  requirementTitle: row.requirement_title || row.requirementTitle,
  serviceTimings: row.service_timings || row.serviceTimings,
  location: row.location,
  fullName: row.full_name || row.fullName,
  mobile: row.mobile,
  gender: (row.gender as Gender) || 'Male',
  registeredAt: row.registered_at || row.registeredAt || new Date().toISOString(),
  attendanceStatus: (row.attendance_status as AttendanceStatus) || 'PENDING',
});

const SevaContext = createContext<SevaContextType | undefined>(undefined);

export const SevaProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  // Start with completely empty state: only events created by coordinators will reflect
  const [requirements, setRequirements] = useState<VolunteerRequirement[]>(() => {
    try {
      const stored = localStorage.getItem(STORAGE_KEY_REQ);
      if (stored) return JSON.parse(stored);
    } catch {
      // fallback
    }
    return [];
  });

  // Start with completely empty state: only volunteers who actually register will reflect
  const [registrations, setRegistrations] = useState<VolunteerRegistration[]>(() => {
    try {
      const stored = localStorage.getItem(STORAGE_KEY_REG);
      if (stored) return JSON.parse(stored);
    } catch {
      // fallback
    }
    return [];
  });

  // Phone number starts completely empty by default
  const [currentVolunteerMobile, setCurrentVolunteerMobile] = useState<string>(() => {
    try {
      return localStorage.getItem(STORAGE_KEY_VOL_MOBILE) || '';
    } catch {
      return '';
    }
  });

  const [isCoordinatorLoggedIn, setIsCoordinatorLoggedIn] = useState<boolean>(() => {
    try {
      return localStorage.getItem(STORAGE_KEY_COORD_AUTH) === 'true';
    } catch {
      return false;
    }
  });

  const [currentCoordinator, setCurrentCoordinator] = useState<CoordinatorProfile | null>(() => {
    try {
      const stored = localStorage.getItem(STORAGE_KEY_COORD_PROFILE);
      if (stored) return JSON.parse(stored);
    } catch {
      // fallback
    }
    return null;
  });

  const [isVolunteerLoggedIn, setIsVolunteerLoggedIn] = useState<boolean>(() => {
    try {
      return localStorage.getItem(STORAGE_KEY_VOL_AUTH) === 'true';
    } catch {
      return false;
    }
  });

  const [currentVolunteer, setCurrentVolunteer] = useState<VolunteerProfile | null>(() => {
    try {
      const stored = localStorage.getItem(STORAGE_KEY_VOL_PROFILE);
      if (stored) return JSON.parse(stored);
    } catch {
      // fallback
    }
    return null;
  });

  const [volunteerAccounts, setVolunteerAccounts] = useState<VolunteerProfile[]>(() => {
    try {
      const stored = localStorage.getItem(STORAGE_KEY_VOL_ACCOUNTS);
      if (stored) return JSON.parse(stored);
    } catch {
      // fallback
    }
    return [];
  });

  // Supabase state
  const [isSupabaseConnected, setIsSupabaseConnected] = useState<boolean>(false);
  const [supabaseProjectUrl, setSupabaseProjectUrl] = useState<string>(() => {
    return getSupabaseConfig().url;
  });
  const [volunteerSupabaseUrl, setVolunteerSupabaseUrl] = useState<string>(() => {
    return getVolunteerSupabaseConfig().url;
  });
  const [isSeparateVolunteerDb, setIsSeparateVolunteerDb] = useState<boolean>(() => {
    return getVolunteerSupabaseConfig().isSeparateDb;
  });
  const [isSyncing, setIsSyncing] = useState<boolean>(false);

  const syncWithSupabase = async () => {
    const client = getSupabaseClient();
    if (!client) {
      setIsSupabaseConnected(false);
      return;
    }
    setIsSyncing(true);
    try {
      const { data: reqData, error: reqErr } = await client
        .from('nns_requirements')
        .select('*')
        .order('date', { ascending: true });

      if (!reqErr && reqData && reqData.length > 0) {
        const mappedReqs = reqData.map(mapRowToRequirement);
        setRequirements(mappedReqs);
        localStorage.setItem(STORAGE_KEY_REQ, JSON.stringify(mappedReqs));
      }

      const { data: regData, error: regErr } = await client
        .from('nns_registrations')
        .select('*')
        .order('registered_at', { ascending: false });

      if (!regErr && regData && regData.length > 0) {
        const mappedRegs = regData.map(mapRowToRegistration);
        setRegistrations(mappedRegs);
        localStorage.setItem(STORAGE_KEY_REG, JSON.stringify(mappedRegs));
      }

      // Sync coordinator profiles from Supabase
      try {
        const { data: coordData, error: coordErr } = await client
          .from('nns_coordinators')
          .select('*');

        if (!coordErr && coordData && coordData.length > 0) {
          const storedCoordStr = localStorage.getItem(STORAGE_KEY_COORD_PROFILE);
          const localCoord = storedCoordStr ? JSON.parse(storedCoordStr) : null;
          
          if (localCoord?.phone) {
            const match = coordData.find((c: any) => c.phone === localCoord.phone);
            if (match) {
              const updatedCoord: CoordinatorProfile = {
                id: match.id,
                name: match.name || 'NNS Coordinator',
                phone: match.phone,
                securityPin: match.security_pin || match.securityPin || '',
                otpVerified: Boolean(match.otp_verified ?? match.otpVerified ?? true),
                role: match.role || 'Lead Operations Coordinator',
                location: match.location || 'Kidwai Memorial Institute of Oncology, Bengaluru',
                email: match.email || localCoord.email || '',
                alternatePhone: match.alternate_phone || localCoord.alternatePhone || '',
                cityArea: match.city_area || localCoord.cityArea || '',
                shiftTiming: match.shift_timing || localCoord.shiftTiming || '',
                department: match.department || localCoord.department || '',
                bio: match.bio || localCoord.bio || '',
                createdAt: match.created_at || match.createdAt,
                lastLoginAt: match.last_login_at || match.lastLoginAt,
              };
              setCurrentCoordinator(updatedCoord);
              localStorage.setItem(STORAGE_KEY_COORD_PROFILE, JSON.stringify(updatedCoord));
            }
          }
        }
      } catch (cErr) {
        // non-blocking
      }

      // Sync volunteer accounts from Supabase (main or separate volunteer DB)
      try {
        const volClient = getVolunteerSupabaseClient() || client;
        const { data: volData, error: volErr } = await volClient
          .from('nns_volunteers')
          .select('*');

        if (!volErr && volData && volData.length > 0) {
          const mappedVols: VolunteerProfile[] = volData.map((v: any) => ({
            id: v.id,
            name: v.name,
            phone: normalizeIndianPhone(v.phone || ''),
            email: (v.email || '').toLowerCase(),
            password: v.password || '',
            authProvider: (v.auth_provider as 'phone' | 'email' | 'google') || 'phone',
            otpVerified: Boolean(v.otp_verified ?? v.otpVerified ?? false),
            gender: v.gender as Gender | undefined,
            city: v.city || v.bengaluru_location || 'Bengaluru',
            bengaluruLocation: v.bengaluru_location || v.city || '',
            age: v.age || '',
            occupation: v.occupation || '',
            availability: v.availability || '',
            languages: v.languages || '',
            emergencyContact: v.emergency_contact || '',
            bio: v.bio || '',
            createdAt: v.created_at || new Date().toISOString(),
            lastLoginAt: v.last_login_at || new Date().toISOString(),
          }));
          setVolunteerAccounts(mappedVols);
          localStorage.setItem(STORAGE_KEY_VOL_ACCOUNTS, JSON.stringify(mappedVols));

          const storedVolStr = localStorage.getItem(STORAGE_KEY_VOL_PROFILE);
          const localVol = storedVolStr ? JSON.parse(storedVolStr) : null;
          if (localVol?.phone || localVol?.id) {
            const match = mappedVols.find(
              (v) =>
                (localVol.phone && v.phone === normalizeIndianPhone(localVol.phone)) ||
                v.id === localVol.id
            );
            if (match) {
              setCurrentVolunteer(match);
              localStorage.setItem(STORAGE_KEY_VOL_PROFILE, JSON.stringify(match));
            }
          }
        }
      } catch {
        // non-blocking
      }

      if (!reqErr && !regErr) {
        setIsSupabaseConnected(true);
      }
    } catch (err) {
      console.warn('Supabase fetch notice:', err);
    } finally {
      setIsSyncing(false);
    }
  };

  useEffect(() => {
    syncWithSupabase();
  }, [supabaseProjectUrl]);

  const updateSupabaseUrl = async (url: string) => {
    setSupabaseConfig(url);
    setSupabaseProjectUrl(url.trim());
    const client = getSupabaseClient();
    if (!client) {
      setIsSupabaseConnected(false);
      return { success: false, error: 'Please enter a valid Supabase Project URL (e.g. https://your-project.supabase.co).' };
    }
    try {
      const { error } = await client.from('nns_requirements').select('id').limit(1);
      if (error) {
        if (error.message.includes('relation') || error.message.includes('does not exist')) {
          setIsSupabaseConnected(true);
          return {
            success: true,
            error: 'Project connected! Please run the SQL schema in your Supabase SQL Editor to create the nns_requirements and nns_registrations tables.',
          };
        }
        return { success: false, error: error.message };
      }
      setIsSupabaseConnected(true);
      await syncWithSupabase();
      return { success: true };
    } catch (err: any) {
      return { success: false, error: err?.message || 'Failed to connect to Supabase.' };
    }
  };

  const updateVolunteerSupabaseConfig = async (url: string, key: string) => {
    setVolunteerSupabaseConfig(url, key);
    const cfg = getVolunteerSupabaseConfig();
    setVolunteerSupabaseUrl(cfg.url);
    setIsSeparateVolunteerDb(cfg.isSeparateDb);

    const volClient = getVolunteerSupabaseClient();
    if (!volClient) {
      return { success: false, error: 'Please enter a valid Volunteer Supabase URL and Publishable Key.' };
    }
    try {
      const { error } = await volClient.from('nns_volunteers').select('id').limit(1);
      if (error) {
        if (error.message.includes('relation') || error.message.includes('does not exist') || error.message.includes('schema cache')) {
          return {
            success: true,
            error: 'Connected to Volunteer Supabase project! Please run the nns_volunteers SQL query in your Supabase SQL Editor.',
          };
        }
        return { success: false, error: error.message };
      }
      await syncWithSupabase();
      return { success: true };
    } catch (err: any) {
      return { success: false, error: err?.message || 'Failed to connect to Volunteer Supabase database.' };
    }
  };

  const coordinatorEmail = 'coordinator@nityanarayanaseva.org';

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY_REQ, JSON.stringify(requirements));
    } catch (err) {
      console.error('Failed to save requirements to localStorage', err);
    }
  }, [requirements]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY_REG, JSON.stringify(registrations));
    } catch (err) {
      console.error('Failed to save registrations to localStorage', err);
    }
  }, [registrations]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY_VOL_MOBILE, currentVolunteerMobile);
    } catch {
      // ignore
    }
  }, [currentVolunteerMobile]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY_COORD_AUTH, String(isCoordinatorLoggedIn));
    } catch {
      // ignore
    }
  }, [isCoordinatorLoggedIn]);

  const pendingCoordinatorCodeRef = React.useRef<{ phone: string; code: string } | null>(null);

  const normalizeIndianPhone = (raw: string): string => {
    const digits = raw.trim().replace(/\D/g, '');
    if (digits.length === 12 && digits.startsWith('91')) {
      return digits.slice(2);
    }
    if (digits.length === 11 && digits.startsWith('0')) {
      return digits.slice(1);
    }
    return digits;
  };

  const generateFourDigitCode = (): string => {
    try {
      if (typeof window !== 'undefined' && window.crypto?.getRandomValues) {
        const arr = new Uint32Array(1);
        window.crypto.getRandomValues(arr);
        return String(1000 + (arr[0] % 9000));
      }
    } catch {
      // fallback
    }
    return String(Math.floor(1000 + Math.random() * 9000));
  };

  const getVerifiedCoordinatorPhones = (): string[] => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY_COORD_VERIFIED);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {
      // ignore
    }
    return [];
  };

  const setCoordinatorPhoneVerifiedLocally = (phone: string, verified: boolean) => {
    try {
      const current = getVerifiedCoordinatorPhones().filter((p) => p !== phone);
      if (verified) current.push(phone);
      localStorage.setItem(STORAGE_KEY_COORD_VERIFIED, JSON.stringify(current));
    } catch {
      // ignore
    }
  };

  const completeCoordinatorSession = (profile: CoordinatorProfile) => {
    setCurrentCoordinator(profile);
    setIsCoordinatorLoggedIn(true);
    try {
      localStorage.setItem(STORAGE_KEY_COORD_PROFILE, JSON.stringify(profile));
      localStorage.setItem(STORAGE_KEY_COORD_AUTH, 'true');
    } catch {
      // ignore
    }
  };

  const mapDbRowToCoordinator = (dbRow: any, fallbackPhone: string, now: string): CoordinatorProfile => ({
    id: dbRow?.id || `coord-${fallbackPhone}`,
    name: dbRow?.name || 'NNS Coordinator',
    phone: fallbackPhone,
    securityPin: dbRow?.security_pin || '',
    otpVerified: Boolean(dbRow?.otp_verified ?? true),
    role: dbRow?.role || 'Lead Operations Coordinator',
    location: dbRow?.location || 'Kidwai Memorial Institute of Oncology, Bengaluru',
    email: dbRow?.email || '',
    alternatePhone: dbRow?.alternate_phone || '',
    cityArea: dbRow?.city_area || '',
    shiftTiming: dbRow?.shift_timing || '',
    department: dbRow?.department || '',
    bio: dbRow?.bio || '',
    createdAt: dbRow?.created_at || now,
    lastLoginAt: now,
  });

  const requestCoordinatorLogin = async (
    rawPhone: string
  ): Promise<{
    status: 'OTP_SENT' | 'ALREADY_REGISTERED' | 'NOT_REGISTERED' | 'INVALID';
    phone?: string;
    codePreview?: string;
    error?: string;
  }> => {
    const cleanPhone = normalizeIndianPhone(rawPhone);
    if (cleanPhone.length !== 10) {
      return {
        status: 'INVALID',
        error: 'Please enter a valid 10-digit mobile number.',
      };
    }

    const client = getSupabaseClient();
    let dbRow: any = null;

    if (client) {
      try {
        const { data, error } = await client
          .from('nns_coordinators')
          .select('*')
          .eq('phone', cleanPhone)
          .maybeSingle();

        if (!error && data) {
          dbRow = data;
        }
      } catch {
        // fallback to authorized number check
      }
    }

    const isAuthorized = cleanPhone === AUTHORIZED_COORDINATOR_PHONE || Boolean(dbRow);
    if (!isAuthorized) {
      return {
        status: 'NOT_REGISTERED',
        error: 'Number not registered',
      };
    }

    const localVerified = getVerifiedCoordinatorPhones().includes(cleanPhone);
    const hasExplicitDbFlag = dbRow && typeof dbRow.otp_verified === 'boolean';
    const isAlreadyVerified = hasExplicitDbFlag
      ? Boolean(dbRow.otp_verified)
      : localVerified;

    if (hasExplicitDbFlag) {
      setCoordinatorPhoneVerifiedLocally(cleanPhone, Boolean(dbRow.otp_verified));
    }

    const now = new Date().toISOString();

    if (isAlreadyVerified) {
      const profile = mapDbRowToCoordinator(dbRow, cleanPhone, now);
      completeCoordinatorSession(profile);

      if (client) {
        (async () => {
          try {
            await client.from('nns_coordinators').upsert(
              {
                id: profile.id,
                name: profile.name,
                phone: profile.phone,
                security_pin: profile.securityPin || '',
                otp_verified: true,
                last_otp: null,
                role: profile.role,
                location: profile.location,
                email: profile.email || '',
                alternate_phone: profile.alternatePhone || '',
                city_area: profile.cityArea || '',
                shift_timing: profile.shiftTiming || '',
                department: profile.department || '',
                bio: profile.bio || '',
                created_at: profile.createdAt,
                last_login_at: now,
              },
              { onConflict: 'phone' }
            );
          } catch (e) {
            console.warn('Coordinator returning login sync notice:', e);
          }
        })();
      }

      return {
        status: 'ALREADY_REGISTERED',
        phone: cleanPhone,
      };
    }

    // First-time human verification: generate 4-digit code to display on screen
    const code = generateFourDigitCode();
    pendingCoordinatorCodeRef.current = { phone: cleanPhone, code };

    if (client) {
      try {
        await client.from('nns_coordinators').upsert(
          {
            id: dbRow?.id || `coord-${cleanPhone}`,
            name: dbRow?.name || 'NNS Coordinator',
            phone: cleanPhone,
            security_pin: dbRow?.security_pin || '',
            otp_verified: false,
            last_otp: code,
            otp_sent_at: now,
            role: dbRow?.role || 'Lead Operations Coordinator',
            location: dbRow?.location || 'Kidwai Memorial Institute of Oncology, Bengaluru',
            email: dbRow?.email || '',
            alternate_phone: dbRow?.alternate_phone || '',
            city_area: dbRow?.city_area || '',
            shift_timing: dbRow?.shift_timing || '',
            department: dbRow?.department || '',
            bio: dbRow?.bio || '',
            created_at: dbRow?.created_at || now,
          },
          { onConflict: 'phone' }
        );
      } catch (e) {
        console.warn('Coordinator verification code sync notice:', e);
      }
    }

    return {
      status: 'OTP_SENT',
      phone: cleanPhone,
      codePreview: code,
    };
  };

  const verifyCoordinatorOtp = async (
    rawPhone: string,
    rawCode: string
  ): Promise<{ success: boolean; error?: string }> => {
    const cleanPhone = normalizeIndianPhone(rawPhone);
    const cleanCode = rawCode.trim().replace(/\D/g, '');

    if (cleanCode.length !== 4) {
      return { success: false, error: 'Code not correct. Please enter the 4-digit code shown above.' };
    }

    const client = getSupabaseClient();
    let expectedCode =
      pendingCoordinatorCodeRef.current?.phone === cleanPhone
        ? pendingCoordinatorCodeRef.current.code
        : '';
    let dbRow: any = null;

    if (client) {
      try {
        const { data } = await client
          .from('nns_coordinators')
          .select('*')
          .eq('phone', cleanPhone)
          .maybeSingle();
        if (data) {
          dbRow = data;
          if (!expectedCode && data.last_otp) {
            expectedCode = String(data.last_otp);
          }
        }
      } catch {
        // use in-memory code
      }
    }

    if (!expectedCode || cleanCode !== expectedCode) {
      return { success: false, error: 'Code not correct. Please enter the exact 4-digit code shown above.' };
    }

    pendingCoordinatorCodeRef.current = null;
    setCoordinatorPhoneVerifiedLocally(cleanPhone, true);

    const now = new Date().toISOString();
    const profile = mapDbRowToCoordinator(dbRow, cleanPhone, now);
    completeCoordinatorSession(profile);

    if (client) {
      try {
        await client.from('nns_coordinators').upsert(
          {
            id: profile.id,
            name: profile.name,
            phone: profile.phone,
            security_pin: profile.securityPin || '',
            otp_verified: true,
            last_otp: null,
            role: profile.role,
            location: profile.location,
            email: profile.email || '',
            alternate_phone: profile.alternatePhone || '',
            city_area: profile.cityArea || '',
            shift_timing: profile.shiftTiming || '',
            department: profile.department || '',
            bio: profile.bio || '',
            created_at: profile.createdAt,
            last_login_at: now,
          },
          { onConflict: 'phone' }
        );
      } catch (e) {
        console.warn('Coordinator verification sync notice:', e);
      }
    }

    return { success: true };
  };

  const updateCoordinatorProfile = async (
    updates: Partial<CoordinatorProfile>
  ): Promise<{ success: boolean; error?: string }> => {
    if (!currentCoordinator) {
      return { success: false, error: 'No logged-in coordinator session found.' };
    }
    const updated: CoordinatorProfile = {
      ...currentCoordinator,
      ...updates,
    };
    setCurrentCoordinator(updated);
    try {
      localStorage.setItem(STORAGE_KEY_COORD_PROFILE, JSON.stringify(updated));
    } catch {
      // ignore
    }

    const client = getSupabaseClient();
    if (client) {
      try {
        await client.from('nns_coordinators').upsert(
          {
            id: updated.id,
            name: updated.name,
            phone: updated.phone,
            security_pin: updated.securityPin || '',
            otp_verified: updated.otpVerified ?? true,
            role: updated.role,
            location: updated.location,
            email: updated.email || '',
            alternate_phone: updated.alternatePhone || '',
            city_area: updated.cityArea || '',
            shift_timing: updated.shiftTiming || '',
            department: updated.department || '',
            bio: updated.bio || '',
            created_at: updated.createdAt,
            last_login_at: updated.lastLoginAt,
          },
          { onConflict: 'phone' }
        );
      } catch (e) {
        console.warn('Supabase coordinator profile update notice:', e);
      }
    }

    return { success: true };
  };

  const logoutCoordinator = () => {
    setIsCoordinatorLoggedIn(false);
    setCurrentCoordinator(null);
    pendingCoordinatorCodeRef.current = null;
    try {
      localStorage.setItem(STORAGE_KEY_COORD_AUTH, 'false');
      localStorage.removeItem(STORAGE_KEY_COORD_PROFILE);
    } catch {
      // ignore
    }
  };

  // --- Volunteer Phone + 4-Digit Human Verification Code & Extra Profile ---
  const pendingVolunteerContextRef = React.useRef<{
    phone: string;
    code: string;
    name: string;
    bengaluruLocation: string;
  } | null>(null);

  const getVerifiedVolunteerPhones = (): string[] => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY_VOL_VERIFIED);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {
      // ignore
    }
    return [];
  };

  const setVolunteerPhoneVerifiedLocally = (phone: string, verified: boolean) => {
    try {
      const current = getVerifiedVolunteerPhones().filter((p) => p !== phone);
      if (verified) current.push(phone);
      localStorage.setItem(STORAGE_KEY_VOL_VERIFIED, JSON.stringify(current));
    } catch {
      // ignore
    }
  };

  const mapDbRowToVolunteer = (
    row: any,
    fallback: { name: string; phone: string; bengaluruLocation: string; now: string }
  ): VolunteerProfile => ({
    id: row?.id || `vol-${fallback.phone}`,
    name: fallback.name || row?.name || 'Volunteer',
    phone: fallback.phone,
    email: (row?.email || '').toLowerCase(),
    password: row?.password || '',
    authProvider: (row?.auth_provider as 'phone' | 'email' | 'google') || 'phone',
    otpVerified: Boolean(row?.otp_verified ?? true),
    gender: row?.gender as Gender | undefined,
    city: fallback.bengaluruLocation || row?.bengaluru_location || row?.city || 'Bengaluru',
    bengaluruLocation: fallback.bengaluruLocation || row?.bengaluru_location || row?.city || '',
    age: row?.age || '',
    occupation: row?.occupation || '',
    availability: row?.availability || '',
    languages: row?.languages || '',
    emergencyContact: row?.emergency_contact || '',
    bio: row?.bio || '',
    createdAt: row?.created_at || fallback.now,
    lastLoginAt: fallback.now,
  });

  const persistVolunteerSession = (profile: VolunteerProfile) => {
    setCurrentVolunteer(profile);
    setIsVolunteerLoggedIn(true);
    if (profile.phone) {
      setCurrentVolunteerMobile(profile.phone);
    }
    setVolunteerAccounts((prev) => {
      const idx = prev.findIndex(
        (v) =>
          (profile.phone && normalizeIndianPhone(v.phone) === normalizeIndianPhone(profile.phone)) ||
          v.id === profile.id
      );
      const next = idx >= 0 ? prev.map((v, i) => (i === idx ? profile : v)) : [profile, ...prev];
      try {
        localStorage.setItem(STORAGE_KEY_VOL_ACCOUNTS, JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
    try {
      localStorage.setItem(STORAGE_KEY_VOL_PROFILE, JSON.stringify(profile));
      localStorage.setItem(STORAGE_KEY_VOL_AUTH, 'true');
    } catch {
      // ignore
    }
  };

  const upsertVolunteerToSupabase = async (
    profile: VolunteerProfile,
    otpMeta?: { otpVerified: boolean; lastOtp: string | null; otpSentAt?: string | null }
  ) => {
    const volClient = getVolunteerSupabaseClient() || getSupabaseClient();
    if (!volClient) return;

    const cleanPhone = normalizeIndianPhone(profile.phone || '');
    const payload: Record<string, any> = {
      id: profile.id || `vol-${cleanPhone}`,
      name: profile.name,
      phone: cleanPhone,
      email: profile.email?.trim() ? profile.email.trim().toLowerCase() : null,
      password: profile.password || '',
      auth_provider: profile.authProvider || 'phone',
      otp_verified: otpMeta ? otpMeta.otpVerified : Boolean(profile.otpVerified),
      last_otp: otpMeta ? otpMeta.lastOtp : null,
      gender: profile.gender || null,
      city: profile.bengaluruLocation || profile.city || 'Bengaluru',
      bengaluru_location: profile.bengaluruLocation || profile.city || '',
      age: profile.age || '',
      occupation: profile.occupation || '',
      availability: profile.availability || '',
      languages: profile.languages || '',
      emergency_contact: profile.emergencyContact || '',
      bio: profile.bio || '',
      created_at: profile.createdAt,
      last_login_at: profile.lastLoginAt,
    };

    if (otpMeta?.otpSentAt !== undefined) {
      payload.otp_sent_at = otpMeta.otpSentAt;
    }

    try {
      const { error } = await volClient
        .from('nns_volunteers')
        .upsert(payload, { onConflict: 'phone' });

      if (error) {
        // Graceful fallback if unique constraint on phone hasn't been migrated yet
        const { data: existing } = await volClient
          .from('nns_volunteers')
          .select('id')
          .eq('phone', cleanPhone)
          .maybeSingle();

        if (existing?.id) {
          await volClient.from('nns_volunteers').update(payload).eq('id', existing.id);
        } else {
          await volClient.from('nns_volunteers').upsert(payload, { onConflict: 'id' });
        }
      }
    } catch (e) {
      console.warn('Volunteer Supabase sync notice:', e);
    }
  };

  const findVolunteerByPhone = async (cleanPhone: string): Promise<{ dbRow: any | null; localMatch: VolunteerProfile | null }> => {
    const volClient = getVolunteerSupabaseClient() || getSupabaseClient();
    let dbRow: any | null = null;

    if (volClient) {
      try {
        const { data, error } = await volClient
          .from('nns_volunteers')
          .select('*')
          .eq('phone', cleanPhone)
          .maybeSingle();

        if (!error && data) {
          dbRow = data;
        }
      } catch {
        // fallback to local registry
      }
    }

    const localMatch =
      volunteerAccounts.find((v) => normalizeIndianPhone(v.phone) === cleanPhone) || null;
    return { dbRow, localMatch };
  };

  const requestVolunteerLogin = async ({
    name,
    phone,
    bengaluruLocation,
  }: {
    name: string;
    phone: string;
    bengaluruLocation: string;
  }): Promise<{
    status: 'OTP_SENT' | 'ALREADY_VERIFIED' | 'INVALID';
    phone?: string;
    codePreview?: string;
    error?: string;
  }> => {
    const cleanName = name.trim();
    const cleanPhone = normalizeIndianPhone(phone);
    const cleanLocation = bengaluruLocation.trim();

    if (!cleanName) {
      return { status: 'INVALID', error: 'Please enter your full name.' };
    }
    if (cleanPhone.length !== 10) {
      return { status: 'INVALID', error: 'Please enter a valid 10-digit mobile number.' };
    }
    if (!cleanLocation) {
      return {
        status: 'INVALID',
        error: 'Please enter your location in Bengaluru (e.g. Indiranagar, Jayanagar).',
      };
    }

    const { dbRow, localMatch } = await findVolunteerByPhone(cleanPhone);

    const localVerified =
      getVerifiedVolunteerPhones().includes(cleanPhone) || Boolean(localMatch?.otpVerified);
    const hasExplicitDbFlag = dbRow && typeof dbRow.otp_verified === 'boolean';
    const isAlreadyVerified = hasExplicitDbFlag
      ? Boolean(dbRow.otp_verified)
      : localVerified;

    if (hasExplicitDbFlag) {
      setVolunteerPhoneVerifiedLocally(cleanPhone, Boolean(dbRow.otp_verified));
    }

    const now = new Date().toISOString();

    if (isAlreadyVerified) {
      // Returning verified phone number -> direct login without asking for code
      const baseProfile = dbRow
        ? mapDbRowToVolunteer(dbRow, {
            name: cleanName,
            phone: cleanPhone,
            bengaluruLocation: cleanLocation,
            now,
          })
        : {
            ...(localMatch || {
              id: `vol-${cleanPhone}`,
              email: '',
              createdAt: now,
            }),
            id: localMatch?.id || `vol-${cleanPhone}`,
            name: cleanName,
            phone: cleanPhone,
            authProvider: 'phone' as const,
            otpVerified: true,
            city: cleanLocation,
            bengaluruLocation: cleanLocation,
            createdAt: localMatch?.createdAt || now,
            lastLoginAt: now,
          };

      persistVolunteerSession(baseProfile);
      await upsertVolunteerToSupabase(baseProfile, {
        otpVerified: true,
        lastOtp: null,
      });

      return {
        status: 'ALREADY_VERIFIED',
        phone: cleanPhone,
      };
    }

    // New or unverified phone number -> generate 4-digit human verification code and show on screen
    const code = generateFourDigitCode();
    pendingVolunteerContextRef.current = {
      phone: cleanPhone,
      code,
      name: cleanName,
      bengaluruLocation: cleanLocation,
    };

    const pendingProfile: VolunteerProfile = dbRow
      ? mapDbRowToVolunteer(dbRow, {
          name: cleanName,
          phone: cleanPhone,
          bengaluruLocation: cleanLocation,
          now,
        })
      : {
          id: localMatch?.id || `vol-${cleanPhone}`,
          name: cleanName,
          phone: cleanPhone,
          email: localMatch?.email || '',
          authProvider: 'phone',
          otpVerified: false,
          gender: localMatch?.gender,
          city: cleanLocation,
          bengaluruLocation: cleanLocation,
          age: localMatch?.age || '',
          occupation: localMatch?.occupation || '',
          availability: localMatch?.availability || '',
          languages: localMatch?.languages || '',
          emergencyContact: localMatch?.emergencyContact || '',
          bio: localMatch?.bio || '',
          createdAt: localMatch?.createdAt || now,
          lastLoginAt: now,
        };
    pendingProfile.otpVerified = false;

    await upsertVolunteerToSupabase(pendingProfile, {
      otpVerified: false,
      lastOtp: code,
      otpSentAt: now,
    });

    return {
      status: 'OTP_SENT',
      phone: cleanPhone,
      codePreview: code,
    };
  };

  const verifyVolunteerOtp = async (
    rawPhone: string,
    rawCode: string
  ): Promise<{ success: boolean; error?: string }> => {
    const cleanPhone = normalizeIndianPhone(rawPhone);
    const cleanCode = rawCode.trim().replace(/\D/g, '');

    if (cleanCode.length !== 4) {
      return {
        success: false,
        error: 'Code not correct. Please enter the 4-digit code shown above to prove you are a human.',
      };
    }

    const pending =
      pendingVolunteerContextRef.current?.phone === cleanPhone
        ? pendingVolunteerContextRef.current
        : null;
    let expectedCode = pending?.code || '';

    const { dbRow, localMatch } = await findVolunteerByPhone(cleanPhone);
    if (!expectedCode && dbRow?.last_otp) {
      expectedCode = String(dbRow.last_otp);
    }

    if (!expectedCode || cleanCode !== expectedCode) {
      return {
        success: false,
        error: 'Code not correct. Please enter the exact 4-digit code shown above and try again.',
      };
    }

    pendingVolunteerContextRef.current = null;
    setVolunteerPhoneVerifiedLocally(cleanPhone, true);

    const now = new Date().toISOString();
    const resolvedName = pending?.name || dbRow?.name || localMatch?.name || 'Volunteer';
    const resolvedLocation =
      pending?.bengaluruLocation ||
      dbRow?.bengaluru_location ||
      dbRow?.city ||
      localMatch?.bengaluruLocation ||
      localMatch?.city ||
      'Bengaluru';

    const verifiedProfile: VolunteerProfile = dbRow
      ? {
          ...mapDbRowToVolunteer(dbRow, {
            name: resolvedName,
            phone: cleanPhone,
            bengaluruLocation: resolvedLocation,
            now,
          }),
          otpVerified: true,
        }
      : {
          id: localMatch?.id || `vol-${cleanPhone}`,
          name: resolvedName,
          phone: cleanPhone,
          email: localMatch?.email || '',
          authProvider: 'phone',
          otpVerified: true,
          gender: localMatch?.gender,
          city: resolvedLocation,
          bengaluruLocation: resolvedLocation,
          age: localMatch?.age || '',
          occupation: localMatch?.occupation || '',
          availability: localMatch?.availability || '',
          languages: localMatch?.languages || '',
          emergencyContact: localMatch?.emergencyContact || '',
          bio: localMatch?.bio || '',
          createdAt: localMatch?.createdAt || now,
          lastLoginAt: now,
        };

    persistVolunteerSession(verifiedProfile);
    await upsertVolunteerToSupabase(verifiedProfile, {
      otpVerified: true,
      lastOtp: null,
    });

    return { success: true };
  };

  const updateVolunteerProfile = async (
    updates: Partial<VolunteerProfile>
  ): Promise<{ success: boolean; error?: string }> => {
    if (!currentVolunteer) {
      return { success: false, error: 'No logged-in volunteer session found.' };
    }
    const updatedLocation =
      updates.bengaluruLocation !== undefined
        ? updates.bengaluruLocation
        : updates.city !== undefined
        ? updates.city
        : currentVolunteer.bengaluruLocation || currentVolunteer.city || 'Bengaluru';

    const updated: VolunteerProfile = {
      ...currentVolunteer,
      ...updates,
      bengaluruLocation: updatedLocation,
      city: updatedLocation || 'Bengaluru',
    };
    persistVolunteerSession(updated);
    await upsertVolunteerToSupabase(updated, {
      otpVerified: Boolean(updated.otpVerified ?? true),
      lastOtp: null,
    });
    return { success: true };
  };

  const logoutVolunteer = () => {
    setIsVolunteerLoggedIn(false);
    setCurrentVolunteer(null);
    setCurrentVolunteerMobile('');
    pendingVolunteerContextRef.current = null;
    try {
      localStorage.setItem(STORAGE_KEY_VOL_AUTH, 'false');
      localStorage.removeItem(STORAGE_KEY_VOL_PROFILE);
      localStorage.removeItem(STORAGE_KEY_VOL_MOBILE);
    } catch {
      // ignore
    }
  };

  const computeStatus = (req: VolunteerRequirement): OpportunityStatus => {
    const totalRequired = (req.maleRequired ?? 0) + (req.femaleRequired ?? 0);
    const totalRegistered = (req.maleRegistered ?? 0) + (req.femaleRegistered ?? 0);
    if (totalRegistered >= totalRequired && totalRequired > 0) {
      return 'CLOSED';
    }
    if (totalRegistered > 0) {
      return 'PARTIALLY_FILLED';
    }
    return 'OPEN';
  };

  const registerVolunteer = (data: {
    requirementId: string;
    fullName: string;
    mobile: string;
    gender: Gender;
  }) => {
    const cleanMobile = data.mobile.trim().replace(/\D/g, '');
    if (cleanMobile.length < 10) {
      return { success: false, error: 'Please enter a valid 10-digit mobile number.' };
    }

    const requirement = requirements.find((r) => r.id === data.requirementId);
    if (!requirement) {
      return { success: false, error: 'Selected service requirement not found.' };
    }

    // 1. Prevent duplicate registrations for the same opportunity
    const isDuplicate = registrations.some(
      (r) =>
        r.requirementId === data.requirementId &&
        r.mobile.replace(/\D/g, '') === cleanMobile &&
        r.attendanceStatus !== 'CANCELLED'
    );
    if (isDuplicate) {
      return {
        success: false,
        error: 'This mobile number is already registered for this date. You can view or manage it in My Registrations.',
      };
    }

    // 2. Prevent registration when selected category (gender) is full
    const maleReg = requirement.maleRegistered ?? 0;
    const maleReq = requirement.maleRequired ?? 0;
    const femaleReg = requirement.femaleRegistered ?? 0;
    const femaleReq = requirement.femaleRequired ?? 0;

    if (data.gender === 'Male') {
      if (maleReq > 0 && maleReg >= maleReq) {
        return {
          success: false,
          error: 'Male volunteer positions for this service date are completely filled. Thank you!',
        };
      }
    } else {
      if (femaleReq > 0 && femaleReg >= femaleReq) {
        return {
          success: false,
          error: 'Female volunteer positions for this service date are completely filled. Thank you!',
        };
      }
    }

    // 3. Atomically update requirement slots and recalculate status
    const newMaleReg = data.gender === 'Male' ? maleReg + 1 : maleReg;
    const newFemaleReg = data.gender === 'Female' ? femaleReg + 1 : femaleReg;

    const updatedRequirement: VolunteerRequirement = {
      ...requirement,
      maleRegistered: newMaleReg,
      femaleRegistered: newFemaleReg,
    };
    updatedRequirement.status = computeStatus(updatedRequirement);

    // 4. Create registration record
    const newRegistration: VolunteerRegistration = {
      id: `reg-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      requirementId: requirement.id,
      requirementDate: requirement.date,
      requirementTitle: requirement.title,
      serviceTimings: `${requirement.startTime} – ${requirement.endTime}`,
      location: requirement.location,
      fullName: data.fullName.trim(),
      mobile: cleanMobile,
      gender: data.gender,
      registeredAt: new Date().toISOString(),
      attendanceStatus: 'PENDING',
    };

    setRequirements((prev) => {
      const nextReqs = prev.map((r) => (r.id === requirement.id ? updatedRequirement : r));
      try {
        localStorage.setItem(STORAGE_KEY_REQ, JSON.stringify(nextReqs));
      } catch {
        // ignore
      }
      return nextReqs;
    });
    setRegistrations((prev) => {
      const nextRegs = [newRegistration, ...prev];
      try {
        localStorage.setItem(STORAGE_KEY_REG, JSON.stringify(nextRegs));
      } catch {
        // ignore
      }
      return nextRegs;
    });
    setCurrentVolunteerMobile(cleanMobile);

    // Asynchronously sync registration with Supabase tables
    const client = getSupabaseClient();
    if (client) {
      (async () => {
        try {
          await client.from('nns_registrations').insert({
            id: newRegistration.id,
            requirement_id: newRegistration.requirementId,
            requirement_date: newRegistration.requirementDate,
            requirement_title: newRegistration.requirementTitle,
            service_timings: newRegistration.serviceTimings,
            location: newRegistration.location,
            full_name: newRegistration.fullName,
            mobile: newRegistration.mobile,
            gender: newRegistration.gender,
            attendance_status: newRegistration.attendanceStatus,
            registered_at: newRegistration.registeredAt,
          });

          await client.from('nns_requirements').update({
            male_registered: updatedRequirement.maleRegistered,
            female_registered: updatedRequirement.femaleRegistered,
            status: updatedRequirement.status,
          }).eq('id', requirement.id);
        } catch (err) {
          console.warn('Supabase registration sync notice:', err);
        }
      })();
    }

    return { success: true, registration: newRegistration };
  };

  const cancelRegistration = (registrationId: string) => {
    const reg = registrations.find((r) => r.id === registrationId);
    if (!reg) {
      return { success: false, error: 'Registration not found.' };
    }
    if (reg.attendanceStatus === 'CANCELLED') {
      return { success: false, error: 'Registration is already cancelled.' };
    }

    // Release slot from the requirement
    setRequirements((prev) =>
      prev.map((r) => {
        if (r.id === reg.requirementId) {
          const maleReg = reg.gender === 'Male' ? Math.max(0, (r.maleRegistered ?? 0) - 1) : (r.maleRegistered ?? 0);
          const femaleReg = reg.gender === 'Female' ? Math.max(0, (r.femaleRegistered ?? 0) - 1) : (r.femaleRegistered ?? 0);
          const updated: VolunteerRequirement = {
            ...r,
            maleRegistered: maleReg,
            femaleRegistered: femaleReg,
          };
          updated.status = computeStatus(updated);
          return updated;
        }
        return r;
      })
    );

    // Update registration status to CANCELLED
    setRegistrations((prev) =>
      prev.map((r) => (r.id === registrationId ? { ...r, attendanceStatus: 'CANCELLED' } : r))
    );

    const client = getSupabaseClient();
    if (client) {
      (async () => {
        try {
          await client
            .from('nns_registrations')
            .update({ attendance_status: 'CANCELLED' })
            .eq('id', registrationId);

          if (reg.requirementId) {
            const currentReq = requirements.find((r) => r.id === reg.requirementId);
            if (currentReq) {
              const maleReg = reg.gender === 'Male' ? Math.max(0, (currentReq.maleRegistered ?? 0) - 1) : (currentReq.maleRegistered ?? 0);
              const femaleReg = reg.gender === 'Female' ? Math.max(0, (currentReq.femaleRegistered ?? 0) - 1) : (currentReq.femaleRegistered ?? 0);
              const updatedStatus = computeStatus({
                ...currentReq,
                maleRegistered: maleReg,
                femaleRegistered: femaleReg,
              });

              await client
                .from('nns_requirements')
                .update({
                  male_registered: maleReg,
                  female_registered: femaleReg,
                  status: updatedStatus,
                })
                .eq('id', reg.requirementId);
            }
          }
        } catch (err) {
          console.warn('Supabase cancelRegistration notice:', err);
        }
      })();
    }

    return { success: true };
  };

  const createRequirement = (data: {
    title: string;
    date: string;
    startTime: string;
    endTime: string;
    location: string;
    maleRequired: number;
    femaleRequired: number;
    instructions: string;
    registrationDeadline?: string;
  }) => {
    const newReq: VolunteerRequirement = {
      id: `req-${Date.now()}`,
      title: data.title.trim() || 'Daily Food Distribution Seva',
      date: data.date,
      startTime: data.startTime || '11:00 AM',
      endTime: data.endTime || '02:00 PM',
      location: data.location.trim() || 'Kidwai Memorial Institute of Oncology, Bengaluru',
      maleRequired: Number(data.maleRequired) || 0,
      femaleRequired: Number(data.femaleRequired) || 0,
      maleRegistered: 0,
      femaleRegistered: 0,
      status: 'OPEN',
      instructions: data.instructions.trim() || 'Please arrive 15 minutes before start time.',
      registrationDeadline: data.registrationDeadline,
      createdAt: new Date().toISOString(),
    };

    setRequirements((prev) => [newReq, ...prev]);

    const client = getSupabaseClient();
    if (client) {
      (async () => {
        try {
          await client.from('nns_requirements').insert({
            id: newReq.id,
            title: newReq.title,
            date: newReq.date,
            start_time: newReq.startTime,
            end_time: newReq.endTime,
            location: newReq.location,
            male_required: newReq.maleRequired,
            female_required: newReq.femaleRequired,
            male_registered: 0,
            female_registered: 0,
            status: newReq.status,
            instructions: newReq.instructions,
            created_at: newReq.createdAt,
          });
        } catch (err) {
          console.warn('Supabase createRequirement notice:', err);
        }
      })();
    }

    return newReq;
  };

  const updateRequirementStatus = (id: string, status: OpportunityStatus) => {
    setRequirements((prev) => prev.map((r) => (r.id === id ? { ...r, status } : r)));
    const client = getSupabaseClient();
    if (client) {
      (async () => {
        try {
          await client.from('nns_requirements').update({ status }).eq('id', id);
        } catch (err) {
          console.warn('Supabase status update notice:', err);
        }
      })();
    }
  };

  const updateRequirementSlots = (id: string, maleRequired: number, femaleRequired: number) => {
    setRequirements((prev) =>
      prev.map((r) => {
        if (r.id === id) {
          const updated: VolunteerRequirement = {
            ...r,
            maleRequired,
            femaleRequired,
          };
          updated.status = computeStatus(updated);
          return updated;
        }
        return r;
      })
    );
  };

  const deleteRequirement = (id: string) => {
    setRequirements((prev) => {
      const nextReqs = prev.filter((r) => r.id !== id);
      try {
        localStorage.setItem(STORAGE_KEY_REQ, JSON.stringify(nextReqs));
      } catch {
        // ignore
      }
      return nextReqs;
    });
    setRegistrations((prev) => {
      const nextRegs = prev.filter((r) => r.requirementId !== id);
      try {
        localStorage.setItem(STORAGE_KEY_REG, JSON.stringify(nextRegs));
      } catch {
        // ignore
      }
      return nextRegs;
    });

    const client = getSupabaseClient();
    if (client) {
      (async () => {
        try {
          await client.from('nns_registrations').delete().eq('requirement_id', id);
          await client.from('nns_requirements').delete().eq('id', id);
        } catch (err) {
          console.warn('Supabase delete notice:', err);
        }
      })();
    }
  };

  const markAttendance = (registrationId: string, status: AttendanceStatus) => {
    setRegistrations((prev) => {
      const nextRegs = prev.map((r) =>
        r.id === registrationId ? { ...r, attendanceStatus: status } : r
      );
      try {
        localStorage.setItem(STORAGE_KEY_REG, JSON.stringify(nextRegs));
      } catch {
        // ignore
      }
      return nextRegs;
    });

    const client = getSupabaseClient();
    if (client) {
      (async () => {
        try {
          await client
            .from('nns_registrations')
            .update({ attendance_status: status })
            .eq('id', registrationId);
        } catch (err) {
          console.warn('Supabase markAttendance notice:', err);
        }
      })();
    }
  };

  const resetDemoData = () => {
    setRequirements([]);
    setRegistrations([]);
    setCurrentVolunteerMobile('');
    localStorage.removeItem(STORAGE_KEY_REQ);
    localStorage.removeItem(STORAGE_KEY_REG);
    localStorage.removeItem(STORAGE_KEY_VOL_MOBILE);
  };

  const generateWhatsAppAnnouncement = (requirementId: string) => {
    const req = requirements.find((r) => r.id === requirementId);
    if (!req) return '';
    const dateFormatted = new Date(req.date + 'T00:00:00').toLocaleDateString('en-IN', {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    });
    const totalRequired = (req.maleRequired ?? 0) + (req.femaleRequired ?? 0);
    const totalRegistered = (req.maleRegistered ?? 0) + (req.femaleRegistered ?? 0);
    const maleRem = Math.max(0, (req.maleRequired ?? 0) - (req.maleRegistered ?? 0));
    const femaleRem = Math.max(0, (req.femaleRequired ?? 0) - (req.femaleRegistered ?? 0));
    const totalRem = maleRem + femaleRem;

    return `🙏 *NITYA NARAYANA SEVA (NNS)* 🙏
_A Little Help. A Lot of Humanity._
📍 *Location:* Kidwai Memorial Institute of Oncology, Bengaluru

📅 *Service Date:* ${dateFormatted}
⏰ *Time:* ${req.startTime} – ${req.endTime}
🎯 *Daily Seva:* Distributing nutritious hot food to ~800 patients & attendants.

👥 *Volunteer Positions Required:*
• Male: ${req.maleRegistered ?? 0}/${req.maleRequired ?? 0} filled (${maleRem > 0 ? `${maleRem} positions open` : '✅ Full'})
• Female: ${req.femaleRegistered ?? 0}/${req.femaleRequired ?? 0} filled (${femaleRem > 0 ? `${femaleRem} positions open` : '✅ Full'})
• *Total Remaining:* ${totalRem} of ${totalRequired}

${totalRem === 0 ? '✨ *Requirement Fulfilled! Thank you all.* ✨' : '👉 *Register online instantly:* https://nityanarayanaseva.org'}

_Note:_ Please register through our platform to avoid manual tracking and ensure smooth food service.`;
  };

  return (
    <SevaContext.Provider
      value={{
        requirements,
        registrations,
        currentVolunteerMobile,
        setCurrentVolunteerMobile,
        isCoordinatorLoggedIn,
        coordinatorEmail,
        currentCoordinator,
        requestCoordinatorLogin,
        verifyCoordinatorOtp,
        updateCoordinatorProfile,
        logoutCoordinator,
        registerVolunteer,
        cancelRegistration,
        createRequirement,
        updateRequirementStatus,
        updateRequirementSlots,
        deleteRequirement,
        markAttendance,
        resetDemoData,
        generateWhatsAppAnnouncement,
        isVolunteerLoggedIn,
        currentVolunteer,
        requestVolunteerLogin,
        verifyVolunteerOtp,
        updateVolunteerProfile,
        logoutVolunteer,
        isSupabaseConnected,
        supabaseProjectUrl,
        updateSupabaseUrl,
        volunteerSupabaseUrl,
        isSeparateVolunteerDb,
        updateVolunteerSupabaseConfig,
        isSyncing,
        syncWithSupabase,
      }}
    >
      {children}
    </SevaContext.Provider>
  );
};

export const useSeva = () => {
  const context = useContext(SevaContext);
  if (!context) {
    throw new Error('useSeva must be used within a SevaProvider');
  }
  return context;
};
