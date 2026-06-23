import { mapRawDisaster, sampleDisasters } from "@/lib/disasters/sample"
import type { DisasterListResponse, RawDisasterMessage } from "@/lib/disasters/types"
import {
  getSupabaseServerClient,
  toDisasterRow,
} from "@/lib/supabase/server"

export const dynamic = "force-dynamic"

const DISASTER_API_URL =
  process.env.MOIS_DISASTER_API_URL ??
  process.env.DISASTER_API_URL ??
  process.env.SAFETY_DISASTER_API_URL

const DISASTER_API_KEY =
  process.env.MOIS_DISASTER_API_KEY ??
  process.env.DISASTER_API_KEY ??
  process.env.SERVICE_KEY

function decodeXml(value: string) {
  return value
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
}

function parseXmlItems(text: string): RawDisasterMessage[] {
  const items = [...text.matchAll(/<item>([\s\S]*?)<\/item>/gi)]

  return items.map((itemMatch) => {
    const item = itemMatch[1]
    const record: RawDisasterMessage = {}

    for (const key of [
      "SN",
      "CRT_DT",
      "MSG_CN",
      "RCPTN_RGN_NM",
      "EMRG_STEP_NM",
      "DST_SE_NM",
    ]) {
      const match = item.match(new RegExp(`<${key}>([\\s\\S]*?)<\\/${key}>`, "i"))
      if (match?.[1]) {
        record[key] = decodeXml(match[1].trim())
      }
    }

    return record
  })
}

function findRecords(payload: unknown): RawDisasterMessage[] {
  if (Array.isArray(payload)) {
    return payload.flatMap(findRecords)
  }

  if (!payload || typeof payload !== "object") {
    return []
  }

  const record = payload as Record<string, unknown>

  if ("SN" in record && "MSG_CN" in record) {
    return [record as RawDisasterMessage]
  }

  for (const key of ["item", "items", "data", "body", "response", "DisasterMsg"]) {
    const records = findRecords(record[key])
    if (records.length > 0) {
      return records
    }
  }

  return []
}

async function fetchOfficialDisasters() {
  if (!DISASTER_API_URL || !DISASTER_API_KEY) {
    throw new Error("Disaster API URL or key is not configured.")
  }

  const url = new URL(DISASTER_API_URL)
  if (!url.searchParams.has("serviceKey")) {
    url.searchParams.set("serviceKey", DISASTER_API_KEY)
  }
  if (!url.searchParams.has("numOfRows")) {
    url.searchParams.set("numOfRows", "50")
  }
  if (!url.searchParams.has("pageNo")) {
    url.searchParams.set("pageNo", "1")
  }

  const response = await fetch(url, {
    headers: {
      Accept: "application/json, application/xml;q=0.9, text/xml;q=0.8",
    },
    cache: "no-store",
  })

  if (!response.ok) {
    throw new Error(`Disaster API failed with ${response.status}.`)
  }

  const text = await response.text()
  let records: RawDisasterMessage[] = []

  try {
    records = findRecords(JSON.parse(text))
  } catch {
    records = parseXmlItems(text)
  }

  if (records.length === 0) {
    throw new Error("Disaster API response did not contain supported records.")
  }

  return records.map((item) => mapRawDisaster(item, "api"))
}

export async function GET() {
  try {
    const disasters = await fetchOfficialDisasters()
    const supabase = getSupabaseServerClient()

    if (!supabase) {
      throw new Error("Supabase environment variables are not configured.")
    }

    const { error } = await supabase
      .from("disaster_messages")
      .upsert(disasters.map(toDisasterRow), { onConflict: "sn" })

    if (error) {
      throw error
    }

    return Response.json({
      items: disasters,
      source: "api",
      syncedAt: new Date().toISOString(),
    } satisfies DisasterListResponse)
  } catch (error) {
    return Response.json({
      items: sampleDisasters(),
      source: "fallback",
      syncedAt: new Date().toISOString(),
      error: error instanceof Error ? error.message : "Unknown sync error.",
    } satisfies DisasterListResponse)
  }
}
