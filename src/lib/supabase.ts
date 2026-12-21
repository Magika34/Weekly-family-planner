import { createClient } from "@supabase/supabase-js";

const envValue = (value: string | undefined) =>
  value?.trim().replace(/^["']|["']$/g, "").replace(/\/+$/, "");

const supabaseUrl = envValue(process.env.NEXT_PUBLIC_SUPABASE_URL);
const supabaseAnonKey = envValue(process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY);

export const isSupabaseConfigured =
  Boolean(supabaseUrl) &&
  Boolean(supabaseAnonKey) &&
  /^https?:\/\//.test(supabaseUrl ?? "") &&
  !/^https?:\/\/(?:supabase\.co|supabase\.com)\/?$/i.test(supabaseUrl ?? "") &&
  (/^sb_publishable_[A-Za-z0-9_-]+$/.test(supabaseAnonKey ?? "") ||
    /^eyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/.test(
      supabaseAnonKey ?? "",
    ));

export const supabase = isSupabaseConfigured
  ? createClient(supabaseUrl!, supabaseAnonKey!)
  : null;
