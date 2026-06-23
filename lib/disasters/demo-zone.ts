export type LatLng = {
  lat: number
  lng: number
}

export const DEMO_ZONE = {
  id: "demo-zone-v1",
  name: "시연용 호우 위험 구역",
  center: {
    lat: 37.5665,
    lng: 126.978,
  },
  radiusMeters: 650,
}

export const DEMO_START_POSITION = {
  lat: 37.5588,
  lng: 126.9696,
}

export function distanceMeters(a: LatLng, b: LatLng) {
  const earthRadiusMeters = 6371000
  const toRadians = (value: number) => (value * Math.PI) / 180
  const dLat = toRadians(b.lat - a.lat)
  const dLng = toRadians(b.lng - a.lng)
  const lat1 = toRadians(a.lat)
  const lat2 = toRadians(b.lat)

  const haversine =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) * Math.sin(dLng / 2)

  return earthRadiusMeters * 2 * Math.atan2(Math.sqrt(haversine), Math.sqrt(1 - haversine))
}

export function isInsideDemoZone(position: LatLng) {
  return distanceMeters(position, DEMO_ZONE.center) <= DEMO_ZONE.radiusMeters
}
