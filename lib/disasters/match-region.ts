import { currentRegionTokens, tokenizeRegionText } from "@/lib/disasters/normalize-region"
import type {
  CurrentRegion,
  DisasterMessage,
  RegionMatchResult,
} from "@/lib/disasters/types"

export function matchDisasterToRegion(
  disaster: DisasterMessage,
  region: CurrentRegion | null
): RegionMatchResult {
  const disasterTokens =
    disaster.regionTokens.length > 0
      ? disaster.regionTokens
      : tokenizeRegionText(disaster.regionText)

  if (disasterTokens.includes("전국")) {
    return {
      matches: true,
      reason: "전국 메시지",
    }
  }

  if (!region) {
    return {
      matches: false,
      reason: "현재 행정구역 확인 전",
    }
  }

  const locationTokens = currentRegionTokens(region)
  const matchedToken = disasterTokens.find((token) => locationTokens.includes(token))

  if (matchedToken) {
    return {
      matches: true,
      reason: `${matchedToken} 일치`,
    }
  }

  return {
    matches: false,
    reason: "지역 불일치",
  }
}

export function matchingDisasters(
  disasters: DisasterMessage[],
  region: CurrentRegion | null
) {
  return disasters.filter((disaster) => matchDisasterToRegion(disaster, region).matches)
}
