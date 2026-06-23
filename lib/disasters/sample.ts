import { tokenizeRegionText } from "@/lib/disasters/normalize-region"
import type {
  DisasterMessage,
  DisasterSource,
  RawDisasterMessage,
} from "@/lib/disasters/types"

export const OFFICIAL_SAMPLE_DISASTERS: RawDisasterMessage[] = [
  {
    SN: "SAMPLE-20260623-001",
    CRT_DT: "2026-06-23 09:00:00",
    MSG_CN:
      "[행정안전부] 오늘 전국 대부분 지역 폭염이 예상됩니다. 야외활동을 자제하고 수분을 충분히 섭취하시기 바랍니다.",
    RCPTN_RGN_NM: "전국",
    EMRG_STEP_NM: "안전안내",
    DST_SE_NM: "폭염",
  },
  {
    SN: "SAMPLE-20260623-002",
    CRT_DT: "2026-06-23 10:10:00",
    MSG_CN:
      "[서울특별시] 중구 일대 강한 비가 내리고 있습니다. 저지대 침수와 하천 산책로 출입에 유의하시기 바랍니다.",
    RCPTN_RGN_NM: "서울특별시 중구",
    EMRG_STEP_NM: "주의",
    DST_SE_NM: "호우",
  },
  {
    SN: "SAMPLE-20260623-003",
    CRT_DT: "2026-06-23 10:35:00",
    MSG_CN:
      "[강원특별자치도] 산불 위험이 높습니다. 입산 시 화기 소지를 금지하고 산림 인접지 소각을 삼가시기 바랍니다.",
    RCPTN_RGN_NM: "강원도",
    EMRG_STEP_NM: "안전안내",
    DST_SE_NM: "산불",
  },
  {
    SN: "SAMPLE-20260623-004",
    CRT_DT: "2026-06-23 11:00:00",
    MSG_CN:
      "[경기도 김포시] 도로 침수 신고가 접수되었습니다. 지하차도와 하천변 도로 이용을 피하시기 바랍니다.",
    RCPTN_RGN_NM: "경기도 김포시",
    EMRG_STEP_NM: "주의",
    DST_SE_NM: "침수",
  },
]

function asString(value: unknown, fallback = "") {
  if (typeof value === "string") {
    return value
  }

  if (typeof value === "number") {
    return String(value)
  }

  return fallback
}

function normalizeDate(value: unknown) {
  const raw = asString(value)

  if (!raw) {
    return new Date().toISOString()
  }

  const normalized = raw.includes("T") ? raw : raw.replace(" ", "T")
  const date = new Date(normalized)

  if (Number.isNaN(date.getTime())) {
    return new Date().toISOString()
  }

  return date.toISOString()
}

export function mapRawDisaster(
  raw: RawDisasterMessage,
  source: DisasterSource
): DisasterMessage {
  const regionText = asString(raw.RCPTN_RGN_NM, "전국")

  return {
    sn: asString(raw.SN, `fallback-${crypto.randomUUID()}`),
    sentAt: normalizeDate(raw.CRT_DT),
    message: asString(raw.MSG_CN, "재난문자 내용이 없습니다."),
    regionText,
    regionTokens: tokenizeRegionText(regionText),
    emergencyLevel: asString(raw.EMRG_STEP_NM, "정보"),
    disasterType: asString(raw.DST_SE_NM, "재난"),
    source,
    raw,
  }
}

export function sampleDisasters() {
  return OFFICIAL_SAMPLE_DISASTERS.map((item) => mapRawDisaster(item, "fallback"))
}
