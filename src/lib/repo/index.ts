import "server-only";
import { memoryRepo } from "./memory";
import { supabaseRepo } from "./supabase";
import type { Repo } from "./types";

export const isSupabaseConfigured = () =>
  Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY && process.env.SUPABASE_SERVICE_ROLE_KEY);

/** Sem variáveis do Supabase => modo demo (dados fictícios em memória). */
export const repo = (): Repo => (isSupabaseConfigured() ? supabaseRepo : memoryRepo);
