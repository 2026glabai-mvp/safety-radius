"use client"

import Script from "next/script"
import { useCallback, useEffect, useRef, useState } from "react"

import { DEMO_ZONE, type LatLng } from "@/lib/disasters/demo-zone"
import { cn } from "@/lib/utils"

type DisasterMapProps = {
  currentPosition: LatLng | null
  simulationActive: boolean
  demoPosition: LatLng
  demoInside: boolean
  matchedCount: number
  className?: string
  onDemoPositionChange: (position: LatLng) => void
}

type KakaoLatLng = {
  getLat: () => number
  getLng: () => number
}

type KakaoMap = {
  addControl: (control: unknown, position: unknown) => void
  relayout: () => void
  setCenter: (center: KakaoLatLng) => void
  setLevel: (
    level: number,
    options?: { animate?: boolean | { duration: number } }
  ) => void
}

type KakaoMarker = {
  getPosition: () => KakaoLatLng
  setDraggable: (draggable: boolean) => void
  setMap: (map: KakaoMap | null) => void
  setPosition: (position: KakaoLatLng) => void
}

type KakaoCircle = {
  setMap: (map: KakaoMap | null) => void
  setPosition: (position: KakaoLatLng) => void
  setRadius: (radius: number) => void
}

type KakaoCustomOverlay = {
  setContent: (content: string | HTMLElement) => void
  setMap: (map: KakaoMap | null) => void
  setPosition: (position: KakaoLatLng) => void
}

type KakaoMarkerImage = unknown
type KakaoSize = unknown
type KakaoPoint = unknown

type KakaoMaps = {
  Circle: new (options: {
    center: KakaoLatLng
    fillColor: string
    fillOpacity: number
    map?: KakaoMap
    radius: number
    strokeColor: string
    strokeOpacity: number
    strokeStyle: string
    strokeWeight: number
    zIndex?: number
  }) => KakaoCircle
  ControlPosition?: {
    RIGHT?: unknown
  }
  CustomOverlay: new (options: {
    content: string | HTMLElement
    map?: KakaoMap
    position: KakaoLatLng
    xAnchor?: number
    yAnchor?: number
    zIndex?: number
  }) => KakaoCustomOverlay
  LatLng: new (lat: number, lng: number) => KakaoLatLng
  Map: new (
    container: HTMLElement,
    options: { center: KakaoLatLng; level: number; scrollwheel?: boolean }
  ) => KakaoMap
  Marker: new (options: {
    draggable?: boolean
    image?: KakaoMarkerImage
    map?: KakaoMap
    position: KakaoLatLng
    title?: string
    zIndex?: number
  }) => KakaoMarker
  MarkerImage: new (
    src: string,
    size: KakaoSize,
    options?: { offset?: KakaoPoint }
  ) => KakaoMarkerImage
  Point: new (x: number, y: number) => KakaoPoint
  Size: new (width: number, height: number) => KakaoSize
  ZoomControl?: new () => unknown
  event: {
    addListener: (target: unknown, type: string, handler: () => void) => void
    removeListener?: (target: unknown, type: string, handler: () => void) => void
  }
  load: (callback: () => void) => void
}

declare global {
  interface Window {
    kakao?: {
      maps: KakaoMaps
    }
  }
}

type MarkerKind = "current" | "simulation"
type SdkState = "missing-key" | "loading" | "ready" | "error"

const KAKAO_APP_KEY =
  process.env.NEXT_PUBLIC_KAKAO_JAVASCRIPT_KEY ||
  process.env.NEXT_PUBLIC_KAKAO_MAP_APP_KEY ||
  process.env.NEXT_PUBLIC_KAKAO_MAP_KEY

function levelForMode(simulationActive: boolean) {
  return simulationActive ? 4 : 6
}

function toKakaoLatLng(maps: KakaoMaps, position: LatLng) {
  return new maps.LatLng(position.lat, position.lng)
}

function markerImage(maps: KakaoMaps, kind: MarkerKind) {
  const color = kind === "current" ? "#2563eb" : "#f97316"
  const ring = kind === "current" ? "#bfdbfe" : "#fed7aa"
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="40" height="40" viewBox="0 0 40 40"><circle cx="20" cy="20" r="18" fill="${ring}"/><circle cx="20" cy="20" r="10" fill="${color}" stroke="#fff" stroke-width="4"/></svg>`

  return new maps.MarkerImage(
    `data:image/svg+xml;charset=UTF-8,${encodeURIComponent(svg)}`,
    new maps.Size(40, 40),
    { offset: new maps.Point(20, 20) }
  )
}

function labelContent(text: string, tone: "blue" | "orange" | "red") {
  const toneColor =
    tone === "blue" ? "#2563eb" : tone === "red" ? "#dc2626" : "#f97316"

  return `<div style="display:block;white-space:nowrap;border:1px solid rgba(148,163,184,.25);border-radius:9999px;background:rgba(255,255,255,.96);box-shadow:0 8px 20px rgba(15,23,42,.14);padding:6px 10px;font-size:12px;font-weight:700;color:${toneColor};line-height:1;">${text}</div>`
}

function setOverlay(
  maps: KakaoMaps,
  map: KakaoMap,
  overlay: KakaoCustomOverlay | null,
  position: LatLng,
  content: string,
  zIndex: number
) {
  const nextPosition = toKakaoLatLng(maps, position)

  if (!overlay) {
    return new maps.CustomOverlay({
      content,
      map,
      position: nextPosition,
      xAnchor: 0.5,
      yAnchor: 2.1,
      zIndex,
    })
  }

  overlay.setContent(content)
  overlay.setPosition(nextPosition)
  overlay.setMap(map)
  return overlay
}

export function DisasterMap({
  currentPosition,
  simulationActive,
  demoPosition,
  demoInside,
  matchedCount,
  className,
  onDemoPositionChange,
}: DisasterMapProps) {
  const center = simulationActive ? DEMO_ZONE.center : currentPosition ?? DEMO_ZONE.center
  const mapLevel = levelForMode(simulationActive)
  const [sdkState, setSdkState] = useState<SdkState>(
    KAKAO_APP_KEY ? "loading" : "missing-key"
  )

  const containerRef = useRef<HTMLDivElement | null>(null)
  const mapRef = useRef<KakaoMap | null>(null)
  const currentMarkerRef = useRef<KakaoMarker | null>(null)
  const currentOverlayRef = useRef<KakaoCustomOverlay | null>(null)
  const simulationCircleRef = useRef<KakaoCircle | null>(null)
  const simulationMarkerRef = useRef<KakaoMarker | null>(null)
  const simulationOverlayRef = useRef<KakaoCustomOverlay | null>(null)
  const simulationDragEndRef = useRef<(() => void) | null>(null)
  const onDemoPositionChangeRef = useRef(onDemoPositionChange)

  useEffect(() => {
    onDemoPositionChangeRef.current = onDemoPositionChange
  }, [onDemoPositionChange])

  const handleSdkReady = useCallback(() => {
    const maps = window.kakao?.maps

    if (!maps) {
      setSdkState("error")
      return
    }

    maps.load(() => {
      setSdkState("ready")
    })
  }, [])

  useEffect(() => {
    if (sdkState !== "ready" || !containerRef.current || mapRef.current) {
      return
    }

    const maps = window.kakao?.maps

    if (!maps) {
      setSdkState("error")
      return
    }

    const map = new maps.Map(containerRef.current, {
      center: toKakaoLatLng(maps, center),
      level: mapLevel,
      scrollwheel: true,
    })

    mapRef.current = map

    if (maps.ZoomControl && maps.ControlPosition?.RIGHT) {
      map.addControl(new maps.ZoomControl(), maps.ControlPosition.RIGHT)
    }

    window.setTimeout(() => {
      map.relayout()
    }, 0)
  }, [center, mapLevel, sdkState])

  useEffect(() => {
    if (sdkState !== "ready" || !mapRef.current) {
      return
    }

    const maps = window.kakao?.maps

    if (!maps) {
      return
    }

    mapRef.current.relayout()
    mapRef.current.setCenter(toKakaoLatLng(maps, center))
    mapRef.current.setLevel(mapLevel, { animate: true })
  }, [center, mapLevel, sdkState])

  useEffect(() => {
    if (sdkState !== "ready" || !mapRef.current) {
      return
    }

    const maps = window.kakao?.maps

    if (!maps) {
      return
    }

    if (!currentPosition) {
      currentMarkerRef.current?.setMap(null)
      currentOverlayRef.current?.setMap(null)
      return
    }

    const markerPosition = toKakaoLatLng(maps, currentPosition)

    if (!currentMarkerRef.current) {
      currentMarkerRef.current = new maps.Marker({
        image: markerImage(maps, "current"),
        position: markerPosition,
        title: "현재 GPS 위치",
        zIndex: 20,
      })
    }

    currentMarkerRef.current.setPosition(markerPosition)
    currentMarkerRef.current.setMap(mapRef.current)
    currentOverlayRef.current = setOverlay(
      maps,
      mapRef.current,
      currentOverlayRef.current,
      currentPosition,
      labelContent(`현재 GPS 위치 · 적용 재난 ${matchedCount}건`, "blue"),
      21
    )
  }, [currentPosition, matchedCount, sdkState])

  useEffect(() => {
    if (sdkState !== "ready" || !mapRef.current) {
      return
    }

    const maps = window.kakao?.maps

    if (!maps) {
      return
    }

    if (!simulationActive) {
      simulationCircleRef.current?.setMap(null)
      simulationMarkerRef.current?.setMap(null)
      simulationOverlayRef.current?.setMap(null)
      return
    }

    const zoneCenter = toKakaoLatLng(maps, DEMO_ZONE.center)
    const markerPosition = toKakaoLatLng(maps, demoPosition)

    if (!simulationCircleRef.current) {
      simulationCircleRef.current = new maps.Circle({
        center: zoneCenter,
        fillColor: "#f97316",
        fillOpacity: 0.18,
        radius: DEMO_ZONE.radiusMeters,
        strokeColor: "#ef4444",
        strokeOpacity: 0.95,
        strokeStyle: "solid",
        strokeWeight: 2,
        zIndex: 10,
      })
    }

    simulationCircleRef.current.setPosition(zoneCenter)
    simulationCircleRef.current.setRadius(DEMO_ZONE.radiusMeters)
    simulationCircleRef.current.setMap(mapRef.current)

    if (!simulationMarkerRef.current) {
      simulationMarkerRef.current = new maps.Marker({
        draggable: true,
        image: markerImage(maps, "simulation"),
        position: markerPosition,
        title: "시뮬레이션 marker",
        zIndex: 30,
      })

      simulationDragEndRef.current = () => {
        const position = simulationMarkerRef.current?.getPosition()

        if (!position) {
          return
        }

        onDemoPositionChangeRef.current({
          lat: position.getLat(),
          lng: position.getLng(),
        })
      }

      maps.event.addListener(
        simulationMarkerRef.current,
        "dragend",
        simulationDragEndRef.current
      )
    }

    simulationMarkerRef.current.setDraggable(true)
    simulationMarkerRef.current.setPosition(markerPosition)
    simulationMarkerRef.current.setMap(mapRef.current)
    simulationOverlayRef.current = setOverlay(
      maps,
      mapRef.current,
      simulationOverlayRef.current,
      demoPosition,
      labelContent(
        demoInside ? "시뮬레이션 구역 안" : "시뮬레이션 marker",
        demoInside ? "red" : "orange"
      ),
      31
    )
  }, [demoInside, demoPosition, sdkState, simulationActive])

  useEffect(() => {
    return () => {
      const maps = window.kakao?.maps

      currentMarkerRef.current?.setMap(null)
      currentOverlayRef.current?.setMap(null)
      simulationCircleRef.current?.setMap(null)
      simulationMarkerRef.current?.setMap(null)
      simulationOverlayRef.current?.setMap(null)

      if (
        maps?.event.removeListener &&
        simulationMarkerRef.current &&
        simulationDragEndRef.current
      ) {
        maps.event.removeListener(
          simulationMarkerRef.current,
          "dragend",
          simulationDragEndRef.current
        )
      }

      mapRef.current = null
    }
  }, [])

  return (
    <div className={cn("relative h-full w-full", className)}>
      {KAKAO_APP_KEY ? (
        <Script
          id="kakao-maps-sdk"
          src={`https://dapi.kakao.com/v2/maps/sdk.js?appkey=${encodeURIComponent(
            KAKAO_APP_KEY
          )}&autoload=false`}
          strategy="afterInteractive"
          onReady={handleSdkReady}
          onError={() => setSdkState("error")}
        />
      ) : null}
      <div ref={containerRef} className="h-full w-full" />
      {sdkState === "loading" ? (
        <MapStatus title="카카오맵 불러오는 중" detail="지도 SDK를 연결하고 있습니다." />
      ) : null}
      {sdkState === "missing-key" ? (
        <MapStatus
          title="카카오맵 설정 필요"
          detail="NEXT_PUBLIC_KAKAO_JAVASCRIPT_KEY가 설정되지 않았습니다."
          tone="error"
        />
      ) : null}
      {sdkState === "error" ? (
        <MapStatus
          title="카카오맵 로드 실패"
          detail="JavaScript 키와 등록 도메인을 확인해 주세요."
          tone="error"
        />
      ) : null}
    </div>
  )
}

function MapStatus({
  title,
  detail,
  tone = "default",
}: {
  title: string
  detail: string
  tone?: "default" | "error"
}) {
  return (
    <div className="absolute inset-0 z-20 grid place-items-center bg-white/90 p-6 text-center backdrop-blur-sm">
      <div
        className={cn(
          "max-w-72 rounded-[18px] border bg-white p-4 shadow-[0_16px_40px_rgba(15,23,42,0.12)]",
          tone === "error" ? "border-red-100" : "border-blue-100"
        )}
      >
        <p
          className={cn(
            "text-sm font-bold",
            tone === "error" ? "text-red-600" : "text-blue-700"
          )}
        >
          {title}
        </p>
        <p className="mt-2 text-xs leading-5 text-slate-600">{detail}</p>
      </div>
    </div>
  )
}
