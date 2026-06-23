export type DisasterSource = "api" | "db" | "fallback"

export type RawDisasterMessage = {
  SN?: unknown
  CRT_DT?: unknown
  MSG_CN?: unknown
  RCPTN_RGN_NM?: unknown
  EMRG_STEP_NM?: unknown
  DST_SE_NM?: unknown
  [key: string]: unknown
}

export type DisasterMessage = {
  sn: string
  sentAt: string
  message: string
  regionText: string
  regionTokens: string[]
  emergencyLevel: string
  disasterType: string
  source: DisasterSource
  raw: RawDisasterMessage | Record<string, unknown>
}

export type CurrentRegion = {
  sido?: string
  sigungu?: string
  eupmyeondong?: string
  raw?: unknown
}

export type RegionMatchResult = {
  matches: boolean
  reason: string
}

export type DisasterListResponse = {
  items: DisasterMessage[]
  source: DisasterSource
  syncedAt: string
  error?: string
}
