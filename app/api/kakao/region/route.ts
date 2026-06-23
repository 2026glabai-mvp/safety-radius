import type { CurrentRegion } from "@/lib/disasters/types"

export const dynamic = "force-dynamic"

type KakaoRegionDocument = {
  region_type?: string
  region_1depth_name?: string
  region_2depth_name?: string
  region_3depth_name?: string
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url)
  const lat = Number(searchParams.get("lat"))
  const lng = Number(searchParams.get("lng"))
  const kakaoKey = process.env.KAKAO_REST_API_KEY

  if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
    return Response.json(
      {
        error: "lat and lng query parameters are required.",
      },
      { status: 400 }
    )
  }

  if (!kakaoKey) {
    return Response.json(
      {
        error: "Kakao REST API key is not configured.",
      },
      { status: 503 }
    )
  }

  const url = new URL("https://dapi.kakao.com/v2/local/geo/coord2regioncode.json")
  url.searchParams.set("x", String(lng))
  url.searchParams.set("y", String(lat))

  const response = await fetch(url, {
    headers: {
      Authorization: `KakaoAK ${kakaoKey}`,
    },
    cache: "no-store",
  })

  if (!response.ok) {
    return Response.json(
      {
        error: `Kakao Local API failed with ${response.status}.`,
      },
      { status: 502 }
    )
  }

  const payload = (await response.json()) as {
    documents?: KakaoRegionDocument[]
  }
  const document =
    payload.documents?.find((item) => item.region_type === "H") ??
    payload.documents?.[0]

  if (!document) {
    return Response.json(
      {
        error: "No administrative region was returned by Kakao.",
      },
      { status: 404 }
    )
  }

  return Response.json({
    sido: document.region_1depth_name,
    sigungu: document.region_2depth_name,
    eupmyeondong: document.region_3depth_name,
    raw: payload,
  } satisfies CurrentRegion)
}
