import type { CurrentRegion } from "@/lib/disasters/types"

const REGION_ALIASES: Record<string, string> = {
  강원: "강원특별자치도",
  강원도: "강원특별자치도",
  강원특별자치도: "강원특별자치도",
  전북: "전북특별자치도",
  전라북도: "전북특별자치도",
  전북특별자치도: "전북특별자치도",
  제주: "제주특별자치도",
  제주도: "제주특별자치도",
  제주특별자치도: "제주특별자치도",
  서울: "서울특별시",
  부산: "부산광역시",
  대구: "대구광역시",
  인천: "인천광역시",
  광주: "광주광역시",
  대전: "대전광역시",
  울산: "울산광역시",
  세종: "세종특별자치시",
  경기: "경기도",
  충북: "충청북도",
  충남: "충청남도",
  전남: "전라남도",
  경북: "경상북도",
  경남: "경상남도",
}

const SIDO_NAMES = [
  "서울특별시",
  "부산광역시",
  "대구광역시",
  "인천광역시",
  "광주광역시",
  "대전광역시",
  "울산광역시",
  "세종특별자치시",
  "경기도",
  "강원특별자치도",
  "충청북도",
  "충청남도",
  "전북특별자치도",
  "전라남도",
  "경상북도",
  "경상남도",
  "제주특별자치도",
]

const STOP_WORDS = new Set([
  "",
  "전체",
  "전역",
  "관내",
  "일원",
  "일부",
  "및",
  "외",
])

function cleanToken(value: string) {
  return value
    .replace(/\([^)]*\)/g, "")
    .replace(/\[[^\]]*\]/g, "")
    .replace(/[{}]/g, "")
    .replace(/특별시전체|광역시전체|특별자치시전체|특별자치도전체|도전체|시전체|군전체|구전체/g, (match) =>
      match.replace("전체", "")
    )
    .replace(/전체|전역|관내|일원/g, "")
    .replace(/\s+/g, "")
    .trim()
}

export function normalizeRegionName(value: string | null | undefined) {
  if (!value) {
    return ""
  }

  const cleaned = cleanToken(value)

  if (cleaned === "전국") {
    return "전국"
  }

  return REGION_ALIASES[cleaned] ?? cleaned
}

function expandCombinedToken(value: string) {
  const normalized = normalizeRegionName(value)

  if (!normalized || STOP_WORDS.has(normalized)) {
    return []
  }

  const tokens = new Set([normalized])

  for (const sido of SIDO_NAMES) {
    if (normalized.startsWith(sido) && normalized.length > sido.length) {
      tokens.add(sido)
      tokens.add(normalizeRegionName(normalized.slice(sido.length)))
    }
  }

  return [...tokens].filter((token) => token && !STOP_WORDS.has(token))
}

export function tokenizeRegionText(regionText: string | null | undefined) {
  if (!regionText) {
    return []
  }

  const rawTokens = regionText
    .replace(/\([^)]*\)/g, " ")
    .replace(/\[[^\]]*\]/g, " ")
    .replace(/[,\u00b7ㆍ/|;:]/g, " ")
    .replace(/\b및\b/g, " ")
    .split(/\s+/)

  const tokens = new Set<string>()

  for (const rawToken of rawTokens) {
    for (const token of expandCombinedToken(rawToken)) {
      tokens.add(token)
    }
  }

  if (regionText.includes("전국")) {
    tokens.add("전국")
  }

  return [...tokens]
}

export function currentRegionTokens(region: CurrentRegion | null | undefined) {
  if (!region) {
    return []
  }

  const tokens = new Set<string>()

  for (const value of [region.sido, region.sigungu, region.eupmyeondong]) {
    const normalized = normalizeRegionName(value)
    if (normalized) {
      tokens.add(normalized)
    }
  }

  if (region.sido && region.sigungu) {
    tokens.add(`${normalizeRegionName(region.sido)}${normalizeRegionName(region.sigungu)}`)
  }

  if (region.sido && region.sigungu && region.eupmyeondong) {
    tokens.add(
      `${normalizeRegionName(region.sido)}${normalizeRegionName(region.sigungu)}${normalizeRegionName(region.eupmyeondong)}`
    )
  }

  return [...tokens]
}
