/**
 * CUBE TIME — Giai đoạn 4: Supabase Client & Configuration
 * Khởi tạo Supabase client (chỉ dùng public anon/publishable key, KHÔNG dùng service_role key),
 * quản lý Anonymous Auth (auth.uid()), và hiệu chỉnh đồng hồ server (UTC).
 */

import { createClient } from "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm";

// ============================================================================
// 1. CẤU HÌNH SUPABASE (Điền Project URL & Anon Key từ Supabase Dashboard)
// ============================================================================

export const SUPABASE_CONFIG = {
  url: "https://qcmigtadnhryzpqcdgxa.supabase.co",
  anonKey: "sb_publishable_NVs-Os2E_0XvhnKR1s8Vdw_hxa9opmO",
};

let clientInstance = null;
let serverPerfOffsetMs = 0; // serverUtcMs - performance.now()
let clockCalibrated = false;

export function isSupabaseConfigured() {
  return (
    Boolean(SUPABASE_CONFIG.url) &&
    Boolean(SUPABASE_CONFIG.anonKey) &&
    !SUPABASE_CONFIG.url.includes("YOUR_SUPABASE_") &&
    !SUPABASE_CONFIG.anonKey.includes("YOUR_SUPABASE_")
  );
}

export function getSupabaseClient() {
  if (!isSupabaseConfigured()) {
    throw new Error("Supabase chưa được cấu hình URL và Anon Key trong supabase.js.");
  }
  if (!clientInstance) {
    clientInstance = createClient(SUPABASE_CONFIG.url, SUPABASE_CONFIG.anonKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
      },
      realtime: {
        params: {
          eventsPerSecond: 10,
        },
      },
    });
  }
  return clientInstance;
}

/**
 * Đảm bảo trình duyệt có một Anonymous Auth session (tạo auth.uid() ẩn).
 */
export async function ensureAnonymousUser() {
  const supabase = getSupabaseClient();
  const { data: sessionData, error: sessionErr } = await supabase.auth.getSession();
  if (sessionErr) throw sessionErr;

  if (sessionData?.session?.user) {
    return sessionData.session.user;
  }

  const { data: signInData, error: signInErr } = await supabase.auth.signInAnonymously();
  if (signInErr) throw signInErr;
  if (!signInData?.user) {
    throw new Error("Không thể khởi tạo phiên ẩn danh Supabase.");
  }
  return signInData.user;
}

/**
 * Hiệu chỉnh sai lệch giữa đồng hồ cục bộ (performance.now) và thời gian UTC của server PostgreSQL.
 */
export async function calibrateServerClock() {
  const supabase = getSupabaseClient();
  const t0 = performance.now();
  const { data, error } = await supabase.rpc("get_server_time");
  const t1 = performance.now();

  if (error || !data) {
    console.warn("Không thể hiệu chỉnh đồng hồ server, dùng Date.now() tạm:", error);
    serverPerfOffsetMs = Date.now() - performance.now();
    return serverPerfOffsetMs;
  }

  const serverUtcMs = new Date(data).getTime();
  const localMidpointPerf = (t0 + t1) / 2;
  serverPerfOffsetMs = serverUtcMs - localMidpointPerf;
  clockCalibrated = true;
  return serverPerfOffsetMs;
}

/**
 * Trả về thời gian UTC hiện tại (ms) đã hiệu chỉnh theo server, dựa trên đồng hồ monotonic cục bộ.
 */
export function getServerNowMs() {
  if (!clockCalibrated && serverPerfOffsetMs === 0) {
    return Date.now();
  }
  return performance.now() + serverPerfOffsetMs;
}