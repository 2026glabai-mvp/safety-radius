import { sampleDisasters } from "@/lib/disasters/sample"
import type { DisasterListResponse } from "@/lib/disasters/types"
import { fromDisasterRow, getSupabaseServerClient } from "@/lib/supabase/server"

export const dynamic = "force-dynamic"

export async function GET() {
  const supabase = getSupabaseServerClient()

  if (!supabase) {
    return Response.json({
      items: sampleDisasters(),
      source: "fallback",
      syncedAt: new Date().toISOString(),
      error: "Supabase environment variables are not configured.",
    } satisfies DisasterListResponse)
  }

  const { data, error } = await supabase
    .from("disaster_messages")
    .select("*")
    .order("sent_at", { ascending: false })
    .limit(50)

  if (error || !data || data.length === 0) {
    return Response.json({
      items: sampleDisasters(),
      source: "fallback",
      syncedAt: new Date().toISOString(),
      error: error?.message ?? "No disaster messages found in Supabase.",
    } satisfies DisasterListResponse)
  }

  return Response.json({
    items: data.map(fromDisasterRow),
    source: "db",
    syncedAt: new Date().toISOString(),
  } satisfies DisasterListResponse)
}
