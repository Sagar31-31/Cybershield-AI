import { createClient, type SupabaseClient } from '@supabase/supabase-js';

const rawUrl = (import.meta.env.VITE_SUPABASE_URL as string | undefined)?.trim() ?? '';
const rawAnonKey =
  (import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string | undefined)?.trim() ?? '';

function isValidSupabaseUrl(value: string): boolean {
  if (!value || value.includes('YOUR_PROJECT_REF')) return false;
  return /^https?:\/\/[a-z0-9.-]+/i.test(value);
}

function isValidAnonKey(value: string): boolean {
  if (!value || value.includes('YOUR_SUPABASE_ANON_KEY')) return false;
  return value.length >= 20;
}

export const isSupabaseConfigured: boolean =
  isValidSupabaseUrl(rawUrl) && isValidAnonKey(rawAnonKey);

/**
 * Browser Supabase client initialized strictly with the public anon key.
 * Row Level Security (RLS) on PostgreSQL enforces per-user data isolation.
 * Returns null if Supabase credentials are not yet configured.
 */
export const supabase: SupabaseClient | null = isSupabaseConfigured
  ? createClient(rawUrl, rawAnonKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
      },
    })
  : null;
