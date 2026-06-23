"use client"

import { useEffect, useMemo } from "react"
import {
  Circle,
  MapContainer,
  Marker,
  TileLayer,
  Tooltip,
  useMap,
} from "react-leaflet"
import L from "leaflet"

import { DEMO_ZONE, type LatLng } from "@/lib/disasters/demo-zone"

type DisasterMapProps = {
  currentPosition: LatLng | null
  simulationActive: boolean
  demoPosition: LatLng
  demoInside: boolean
  matchedCount: number
  className?: string
  onDemoPositionChange: (position: LatLng) => void
}

function Recenter({ center }: { center: LatLng }) {
  const map = useMap()

  useEffect(() => {
    map.setView(center, map.getZoom(), {
      animate: true,
    })
  }, [center, map])

  return null
}

function markerIcon(kind: "current" | "simulation") {
  const color = kind === "current" ? "#2563eb" : "#f97316"
  const ring = kind === "current" ? "#bfdbfe" : "#fed7aa"

  return L.divIcon({
    className: "",
    html: `<span style="display:grid;place-items:center;width:24px;height:24px;border-radius:9999px;background:${ring};box-shadow:0 8px 20px rgba(15,23,42,.18);"><span style="display:block;width:12px;height:12px;border-radius:9999px;background:${color};border:2px solid white;"></span></span>`,
    iconSize: [24, 24],
    iconAnchor: [12, 12],
  })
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
  const currentIcon = useMemo(() => markerIcon("current"), [])
  const simulationIcon = useMemo(() => markerIcon("simulation"), [])

  return (
    <div className={className}>
      <MapContainer
        center={center}
        zoom={simulationActive ? 15 : 13}
        scrollWheelZoom
        className="h-full w-full"
      >
        <Recenter center={center} />
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />

        {currentPosition ? (
          <Marker position={currentPosition} icon={currentIcon}>
            <Tooltip direction="top" offset={[0, -10]}>
              현재 GPS 위치 · 적용 재난 {matchedCount}건
            </Tooltip>
          </Marker>
        ) : null}

        {simulationActive ? (
          <>
            <Circle
              center={DEMO_ZONE.center}
              radius={DEMO_ZONE.radiusMeters}
              pathOptions={{
                color: "#ef4444",
                fillColor: "#f97316",
                fillOpacity: 0.18,
                weight: 2,
              }}
            />
            <Marker
              draggable
              position={demoPosition}
              icon={simulationIcon}
              eventHandlers={{
                dragend: (event) => {
                  const marker = event.target as L.Marker
                  const next = marker.getLatLng()
                  onDemoPositionChange({
                    lat: next.lat,
                    lng: next.lng,
                  })
                },
              }}
            >
              <Tooltip direction="top" offset={[0, -10]} permanent>
                {demoInside ? "시뮬레이션 구역 안" : "시뮬레이션 marker"}
              </Tooltip>
            </Marker>
          </>
        ) : null}
      </MapContainer>
    </div>
  )
}
