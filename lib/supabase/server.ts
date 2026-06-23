import { createClient } from "@supabase/supabase-js"

import type { DisasterMessage } from "@/lib/disasters/types"

type DisasterRow = {
  sn: string
  sent_at: string
  message: string
  region_text: string
  region_tokens: string[]
  emergency_level: string
  disaster_type: string
  source: string
  raw: Record<string, unknown>
}

export function getSupabaseServerClient() {
  const url = process.env.SUPABASE_URL ?? process.env.NEXT_PUBLIC_SUPABASE_URL
  const key =
    process.env.SUPABASE_SERVICE_ROLE_KEY ??
    process.env.SUPABASE_ANON_KEY ??
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY

  if (!url || !key) {
    return null
  }

  return createClient(url, key, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  })
}

export function toDisasterRow(disaster: DisasterMessage): DisasterRow {
  return {
    sn: disaster.sn,
    sent_at: disaster.sentAt,
    message: disaster.message,
    region_text: disaster.regionText,
    region_tokens: disaster.regionTokens,
    emergency_level: disaster.emergencyLevel,
    disaster_type: disaster.disasterType,
    source: disaster.source,
    raw: disaster.raw as Record<string, unknown>,
  }
}

export function fromDisasterRow(row: DisasterRow): DisasterMessage {
  return {
    sn: row.sn,
    sentAt: row.sent_at,
    message: row.message,
    regionText: row.region_text,
    regionTokens: row.region_tokens ?? [],
    emergencyLevel: row.emergency_level,
    disasterType: row.disaster_type,
    source: "db",
    raw: row.raw ?? {},
  }
}
