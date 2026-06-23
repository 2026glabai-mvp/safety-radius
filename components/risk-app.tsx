"use client"

import dynamic from "next/dynamic"
import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import {
  AlertCircle,
  Bell,
  Check,
  ChevronRight,
  Clock3,
  DatabaseZap,
  FileText,
  Flame,
  Home,
  Info,
  LocateFixed,
  Map,
  MapPin,
  Phone,
  RefreshCw,
  Settings,
  ShieldAlert,
  SlidersHorizontal,
  XCircle,
} from "lucide-react"
import { toast } from "sonner"

import { NotificationButton } from "@/components/notification-button"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogMedia,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet"
import { Skeleton } from "@/components/ui/skeleton"
import {
  DEMO_START_POSITION,
  DEMO_ZONE,
  isInsideDemoZone,
  type LatLng,
} from "@/lib/disasters/demo-zone"
import { matchDisasterToRegion, matchingDisasters } from "@/lib/disasters/match-region"
import type {
  CurrentRegion,
  DisasterListResponse,
  DisasterMessage,
} from "@/lib/disasters/types"
import type { SerializablePushSubscription } from "@/lib/push"
import { cn } from "@/lib/utils"

const DisasterMap = dynamic(
  () => import("@/components/disaster-map").then((mod) => mod.DisasterMap),
  {
    ssr: false,
    loading: () => (
      <div className="grid h-full min-h-[420px] place-items-center rounded-[20px] border border-blue-100 bg-white text-sm text-slate-500">
        <div className="w-full space-y-3 p-5">
          <Skeleton className="h-6 w-32" />
          <Skeleton className="h-[340px] w-full rounded-[20px]" />
        </div>
      </div>
    ),
  }
)

const NOTIFIED_STORAGE_KEY = "notifiedEventIds"

type AppView = "home" | "map" | "alert-detail"
type AlertKind = "disaster" | "simulation"
type RiskTone = "green" | "orange" | "red"

function loadNotifiedIds() {
  if (typeof window === "undefined") {
    return new Set<string>()
  }

  try {
    const value = window.localStorage.getItem(NOTIFIED_STORAGE_KEY)
    const parsed = value ? (JSON.parse(value) as string[]) : []
    return new Set(parsed)
  } catch {
    return new Set<string>()
  }
}

function saveNotifiedIds(ids: Set<string>) {
  window.localStorage.setItem(NOTIFIED_STORAGE_KEY, JSON.stringify([...ids]))
}

function urlBase64ToUint8Array(base64String: string) {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4)
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/")
  const rawData = window.atob(base64)
  const outputArray = new Uint8Array(rawData.length)

  for (let index = 0; index < rawData.length; index += 1) {
    outputArray[index] = rawData.charCodeAt(index)
  }

  return outputArray
}

function serializeSubscription(subscription: PushSubscription) {
  return JSON.parse(JSON.stringify(subscription)) as SerializablePushSubscription
}

function formatRegion(region: CurrentRegion | null) {
  if (!region) {
    return "행정구역 확인 전"
  }

  return [region.sido, region.sigungu, region.eupmyeondong].filter(Boolean).join(" ")
}

function formatDateTime(value: string | null) {
  if (!value) {
    return "-"
  }

  return new Intl.DateTimeFormat("ko-KR", {
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(value))
}

function sourceLabel(source: "api" | "db" | "fallback") {
  if (source === "api") {
    return "API 동기화"
  }

  if (source === "db") {
    return "Supabase DB"
  }

  return "샘플 fallback"
}

function toneForDisaster(disaster: DisasterMessage | null): RiskTone {
  if (!disaster) {
    return "green"
  }

  const text = `${disaster.emergencyLevel} ${disaster.disasterType} ${disaster.message}`

  if (/긴급|위급|심각|대피|지진|화재|침수|붕괴|폭발/.test(text)) {
    return "red"
  }

  return "orange"
}

function toneClasses(tone: RiskTone) {
  if (tone === "red") {
    return {
      panel: "border-red-100 bg-gradient-to-br from-red-50 to-white text-red-950",
      icon: "bg-red-600 text-white shadow-red-200",
      text: "text-red-700",
      badge: "bg-red-600 text-white",
    }
  }

  if (tone === "orange") {
    return {
      panel: "border-orange-100 bg-gradient-to-br from-orange-50 to-white text-orange-950",
      icon: "bg-orange-500 text-white shadow-orange-200",
      text: "text-orange-700",
      badge: "bg-orange-500 text-white",
    }
  }

  return {
    panel: "border-emerald-100 bg-gradient-to-br from-emerald-50 to-white text-emerald-950",
    icon: "bg-emerald-600 text-white shadow-emerald-200",
    text: "text-emerald-700",
    badge: "bg-emerald-600 text-white",
  }
}

function isNotificationDenied(permission: NotificationPermission | "unknown") {
  return permission === "denied"
}

export function RiskApp() {
  const [view, setView] = useState<AppView>("home")
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [disasters, setDisasters] = useState<DisasterMessage[]>([])
  const [dataSource, setDataSource] = useState<"api" | "db" | "fallback">("fallback")
  const [dataError, setDataError] = useState("")
  const [lastSyncAt, setLastSyncAt] = useState<string | null>(null)
  const [isLoadingDisasters, setIsLoadingDisasters] = useState(true)
  const [isSyncing, setIsSyncing] = useState(false)

  const [position, setPosition] = useState<LatLng | null>(null)
  const [region, setRegion] = useState<CurrentRegion | null>(null)
  const [regionError, setRegionError] = useState("위치 확인 전")
  const [geoStatus, setGeoStatus] = useState("GPS 대기 중")
  const [gpsPermissionDenied, setGpsPermissionDenied] = useState(false)

  const [simulationActive, setSimulationActive] = useState(false)
  const [demoPosition, setDemoPosition] = useState<LatLng>(DEMO_START_POSITION)
  const demoInside = useMemo(() => isInsideDemoZone(demoPosition), [demoPosition])

  const [notificationSupported, setNotificationSupported] = useState(false)
  const [notificationPermission, setNotificationPermission] =
    useState<NotificationPermission | "unknown">("unknown")
  const [notificationStatus, setNotificationStatus] = useState("알림 준비 전")
  const [notificationBusy, setNotificationBusy] = useState(false)
  const [pushSubscription, setPushSubscription] =
    useState<SerializablePushSubscription | null>(null)
  const [unreadEntryCount, setUnreadEntryCount] = useState(0)

  const [selectedDisasterSn, setSelectedDisasterSn] = useState<string | null>(null)
  const [selectedAlertKind, setSelectedAlertKind] = useState<AlertKind | null>(null)
  const [showRaw, setShowRaw] = useState(false)
  const [mapFilter, setMapFilter] = useState("전체")

  const notifiedIdsRef = useRef<Set<string>>(new Set())
  const realInsideRef = useRef(false)
  const demoInsideRef = useRef(demoInside)

  const activeDisasters = useMemo(
    () => matchingDisasters(disasters, region),
    [disasters, region]
  )
  const disasterTypes = useMemo(
    () => [...new Set(disasters.map((item) => item.disasterType).filter(Boolean))],
    [disasters]
  )
  const filteredMapDisasters = useMemo(
    () =>
      mapFilter === "전체"
        ? disasters
        : disasters.filter((item) => item.disasterType === mapFilter),
    [disasters, mapFilter]
  )
  const selectedDisaster = useMemo(
    () =>
      disasters.find((item) => item.sn === selectedDisasterSn) ??
      activeDisasters[0] ??
      filteredMapDisasters[0] ??
      disasters[0] ??
      null,
    [activeDisasters, disasters, filteredMapDisasters, selectedDisasterSn]
  )
  const mapBottomDisaster =
    activeDisasters.find((item) => filteredMapDisasters.some((target) => target.sn === item.sn)) ??
    filteredMapDisasters[0] ??
    null
  const mainDisaster = simulationActive && demoInside ? null : activeDisasters[0] ?? null
  const mainTone = simulationActive && demoInside ? "red" : toneForDisaster(mainDisaster)
  const tone = toneClasses(mainTone)
  const notificationActive = notificationPermission === "granted"

  const markNotified = useCallback((eventId: string) => {
    const next = new Set(notifiedIdsRef.current)
    next.add(eventId)
    notifiedIdsRef.current = next
    saveNotifiedIds(next)
  }, [])

  const openDisasterDetail = useCallback((disaster: DisasterMessage) => {
    setSelectedDisasterSn(disaster.sn)
    setSelectedAlertKind("disaster")
    setShowRaw(false)
    setUnreadEntryCount(0)
    setView("alert-detail")
  }, [])

  const openSimulationDetail = useCallback(() => {
    setSelectedDisasterSn(null)
    setSelectedAlertKind("simulation")
    setShowRaw(false)
    setUnreadEntryCount(0)
    setView("alert-detail")
  }, [])

  const showFallbackNotification = useCallback(
    async (payload: {
      title: string
      body: string
      eventId: string
    }) => {
      if (!("serviceWorker" in navigator) || Notification.permission !== "granted") {
        toast.warning(payload.title, {
          description: payload.body,
        })
        return false
      }

      const registration = await navigator.serviceWorker.ready
      await registration.showNotification(payload.title, {
        body: payload.body,
        icon: "/icon-192.png",
        badge: "/icon-192.png",
        tag: payload.eventId,
        data: {
          url: "/",
          eventId: payload.eventId,
        },
      })
      return true
    },
    []
  )

  const sendRiskNotification = useCallback(
    async (payload: {
      eventId: string
      title: string
      body: string
    }) => {
      if (notifiedIdsRef.current.has(payload.eventId)) {
        return
      }

      if (Notification.permission !== "granted") {
        toast.warning("알림 권한이 필요합니다", {
          description: "알림 켜기를 눌러 권한을 허용하면 진입 알림을 받을 수 있습니다.",
        })
        markNotified(payload.eventId)
        return
      }

      let pushed = false

      if (pushSubscription) {
        try {
          const response = await fetch("/api/push/send", {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
            },
            body: JSON.stringify({
              subscription: pushSubscription,
              payload: {
                title: payload.title,
                body: payload.body,
                icon: "/icon-192.png",
                badge: "/icon-192.png",
                url: "/",
                eventId: payload.eventId,
              },
            }),
          })
          const result = (await response.json()) as { ok?: boolean }
          pushed = Boolean(result.ok)
        } catch {
          pushed = false
        }
      }

      if (!pushed) {
        await showFallbackNotification(payload)
      }

      toast.success(payload.title, {
        description: payload.body,
      })
      markNotified(payload.eventId)
    },
    [markNotified, pushSubscription, showFallbackNotification]
  )

  const registerEntryAlert = useCallback(
    async (options: {
      eventId: string
      title: string
      body: string
      kind: AlertKind
      disaster?: DisasterMessage
      autoOpen?: boolean
    }) => {
      if (notifiedIdsRef.current.has(options.eventId)) {
        return
      }

      setUnreadEntryCount((count) => count + 1)

      if (options.kind === "disaster" && options.disaster) {
        setSelectedDisasterSn(options.disaster.sn)
        setSelectedAlertKind("disaster")
      } else {
        setSelectedDisasterSn(null)
        setSelectedAlertKind("simulation")
      }

      await sendRiskNotification({
        eventId: options.eventId,
        title: options.title,
        body: options.body,
      })

      if (options.autoOpen) {
        if (options.kind === "simulation") {
          openSimulationDetail()
        } else if (options.disaster) {
          openDisasterDetail(options.disaster)
        }
      }
    },
    [openDisasterDetail, openSimulationDetail, sendRiskNotification]
  )

  const loadDisasters = useCallback(async () => {
    setIsLoadingDisasters(true)

    try {
      const response = await fetch("/api/disasters", {
        cache: "no-store",
      })
      const payload = (await response.json()) as DisasterListResponse
      setDisasters(payload.items)
      setDataSource(payload.source)
      setLastSyncAt(payload.syncedAt)
      setDataError(payload.error ?? "")
    } catch (error) {
      setDataError(error instanceof Error ? error.message : "재난문자 조회 실패")
    } finally {
      setIsLoadingDisasters(false)
    }
  }, [])

  const syncDisasters = useCallback(async () => {
    setIsSyncing(true)

    try {
      const response = await fetch("/api/disasters/sync", {
        cache: "no-store",
      })
      const payload = (await response.json()) as DisasterListResponse
      setDisasters(payload.items)
      setDataSource(payload.source)
      setLastSyncAt(payload.syncedAt)
      setDataError(payload.error ?? "")
      toast.success("재난문자 동기화 완료", {
        description:
          payload.source === "fallback"
            ? "API 또는 DB 연결 실패로 샘플 fallback을 표시합니다."
            : "최신 데이터를 반영했습니다.",
      })
    } catch (error) {
      toast.error("동기화 실패", {
        description: error instanceof Error ? error.message : "알 수 없는 오류",
      })
    } finally {
      setIsSyncing(false)
    }
  }, [])

  const enableNotifications = useCallback(async () => {
    setNotificationBusy(true)

    try {
      if (!("Notification" in window) || !("serviceWorker" in navigator)) {
        setNotificationSupported(false)
        setNotificationStatus("이 브라우저는 알림을 지원하지 않습니다.")
        return
      }

      const permission = await Notification.requestPermission()
      setNotificationPermission(permission)

      if (permission !== "granted") {
        setNotificationStatus("알림 권한이 허용되지 않았습니다.")
        return
      }

      const registration = await navigator.serviceWorker.register("/sw.js", {
        scope: "/",
        updateViaCache: "none",
      })

      if (!("PushManager" in window)) {
        setNotificationStatus("Push 미지원 브라우저입니다. 화면 알림 fallback을 사용합니다.")
        return
      }

      const existing = await registration.pushManager.getSubscription()
      const publicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY

      if (!publicKey) {
        setNotificationStatus("VAPID 공개 키 없음. service worker 알림 fallback을 사용합니다.")
        return
      }

      const subscription =
        existing ??
        (await registration.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: urlBase64ToUint8Array(publicKey),
        }))
      const serialized = serializeSubscription(subscription)
      setPushSubscription(serialized)

      await fetch("/api/push/subscribe", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(serialized),
      })

      setNotificationStatus("Web Push 구독 완료")
    } catch (error) {
      setNotificationStatus(error instanceof Error ? error.message : "알림 설정 실패")
    } finally {
      setNotificationBusy(false)
    }
  }, [])

  const sendTestNotification = useCallback(async () => {
    await sendRiskNotification({
      eventId: `test-${Date.now()}`,
      title: "안전신호 테스트",
      body: "알림 경로가 정상적으로 연결되었습니다.",
    })
  }, [sendRiskNotification])

  const startSimulation = useCallback(() => {
    const nextIds = new Set(notifiedIdsRef.current)
    nextIds.delete(DEMO_ZONE.id)
    notifiedIdsRef.current = nextIds
    saveNotifiedIds(nextIds)
    setSimulationActive(true)
    setDemoPosition(DEMO_START_POSITION)
    demoInsideRef.current = isInsideDemoZone(DEMO_START_POSITION)
    setView("map")
  }, [])

  const returnToGps = useCallback(() => {
    setSimulationActive(false)
    setView("map")
  }, [])

  const openAlertsFromNav = useCallback(() => {
    if (!selectedAlertKind && selectedDisaster) {
      setSelectedDisasterSn(selectedDisaster.sn)
      setSelectedAlertKind("disaster")
    }
    setUnreadEntryCount(0)
    setView("alert-detail")
  }, [selectedAlertKind, selectedDisaster])

  useEffect(() => {
    notifiedIdsRef.current = loadNotifiedIds()

    const setupTimeout = window.setTimeout(() => {
      setNotificationSupported("Notification" in window && "serviceWorker" in navigator)
      setNotificationPermission("Notification" in window ? Notification.permission : "unknown")

      if (!("geolocation" in navigator)) {
        setGeoStatus("이 브라우저는 위치 추적을 지원하지 않습니다.")
      }
    }, 0)

    if ("serviceWorker" in navigator) {
      navigator.serviceWorker
        .register("/sw.js", {
          scope: "/",
          updateViaCache: "none",
        })
        .then(async (registration) => {
          const subscription = await registration.pushManager?.getSubscription()
          if (subscription) {
            setPushSubscription(serializeSubscription(subscription))
          }
        })
        .catch(() => {
          setNotificationStatus("service worker 등록 실패")
        })
    }

    const timeout = window.setTimeout(() => {
      void loadDisasters()
    }, 0)

    return () => {
      window.clearTimeout(setupTimeout)
      window.clearTimeout(timeout)
    }
  }, [loadDisasters])

  useEffect(() => {
    if (!("geolocation" in navigator)) {
      return
    }

    const watchId = navigator.geolocation.watchPosition(
      (nextPosition) => {
        setGpsPermissionDenied(false)
        setGeoStatus("GPS 추적 중")
        setRegionError("행정구역 확인 중")
        setPosition({
          lat: nextPosition.coords.latitude,
          lng: nextPosition.coords.longitude,
        })
      },
      (error) => {
        setGeoStatus(error.message)
        setGpsPermissionDenied(error.code === error.PERMISSION_DENIED)
      },
      {
        enableHighAccuracy: true,
        maximumAge: 5000,
        timeout: 10000,
      }
    )

    return () => navigator.geolocation.clearWatch(watchId)
  }, [])

  useEffect(() => {
    if (!position) {
      return
    }

    const controller = new AbortController()

    fetch(`/api/kakao/region?lat=${position.lat}&lng=${position.lng}`, {
      signal: controller.signal,
      cache: "no-store",
    })
      .then(async (response) => {
        if (!response.ok) {
          const payload = (await response.json()) as { error?: string }
          throw new Error(payload.error ?? "행정구역 변환 실패")
        }

        return response.json() as Promise<CurrentRegion>
      })
      .then((payload) => {
        setRegion(payload)
        setRegionError("")
      })
      .catch((error) => {
        if (error instanceof Error && error.name === "AbortError") {
          return
        }
        setRegion(null)
        setRegionError(error instanceof Error ? error.message : "행정구역 변환 실패")
      })

    return () => controller.abort()
  }, [position])

  useEffect(() => {
    if (!position) {
      realInsideRef.current = false
      return
    }

    const isInside = activeDisasters.length > 0
    const entered = isInside && !realInsideRef.current
    realInsideRef.current = isInside

    if (!entered) {
      return
    }

    const target = activeDisasters.find((disaster) => !notifiedIdsRef.current.has(disaster.sn))

    if (!target) {
      return
    }

    const timeout = window.setTimeout(() => {
      void registerEntryAlert({
        eventId: target.sn,
        title: "재난문자 송출지역 진입",
        body: `${target.disasterType} · ${target.regionText}`,
        kind: "disaster",
        disaster: target,
      })
    }, 0)

    return () => window.clearTimeout(timeout)
  }, [activeDisasters, position, registerEntryAlert])

  useEffect(() => {
    if (!simulationActive) {
      demoInsideRef.current = demoInside
      return
    }

    const entered = demoInside && !demoInsideRef.current
    demoInsideRef.current = demoInside

    if (!entered) {
      return
    }

    const timeout = window.setTimeout(() => {
      void registerEntryAlert({
        eventId: DEMO_ZONE.id,
        title: "시뮬레이션 재난 구역 진입",
        body: `${DEMO_ZONE.name} 안으로 이동했습니다.`,
        kind: "simulation",
        autoOpen: true,
      })
    }, 0)

    return () => window.clearTimeout(timeout)
  }, [demoInside, registerEntryAlert, simulationActive])

  const renderStatusAlerts = () => (
    <div className="space-y-2">
      {dataError ? (
        <Alert className="rounded-[18px] border-orange-200 bg-orange-50 text-orange-950">
          <AlertCircle className="size-4" />
          <AlertTitle>API error</AlertTitle>
          <AlertDescription>{dataError}</AlertDescription>
        </Alert>
      ) : null}
      {gpsPermissionDenied ? (
        <Alert className="rounded-[18px] border-red-200 bg-red-50 text-red-950">
          <XCircle className="size-4" />
          <AlertTitle>GPS permission denied</AlertTitle>
          <AlertDescription>
            위치 권한이 거부되어 현재 행정구역 매칭을 수행할 수 없습니다.
          </AlertDescription>
        </Alert>
      ) : null}
      {!gpsPermissionDenied && (regionError || geoStatus !== "GPS 추적 중") ? (
        <Alert className="rounded-[18px] border-blue-200 bg-blue-50 text-blue-950">
          <LocateFixed className="size-4" />
          <AlertTitle>{geoStatus}</AlertTitle>
          <AlertDescription>{regionError || "현재 위치를 행정구역으로 변환했습니다."}</AlertDescription>
        </Alert>
      ) : null}
      {isNotificationDenied(notificationPermission) ? (
        <Alert className="rounded-[18px] border-orange-200 bg-orange-50 text-orange-950">
          <Bell className="size-4" />
          <AlertTitle>notification permission denied</AlertTitle>
          <AlertDescription>
            브라우저 설정에서 알림 권한을 허용하면 진입 알림을 받을 수 있습니다.
          </AlertDescription>
        </Alert>
      ) : null}
      {simulationActive ? (
        <Alert className="rounded-[18px] border-blue-200 bg-blue-50 text-blue-950">
          <Info className="size-4" />
          <AlertTitle>simulation active</AlertTitle>
          <AlertDescription>
            현재 지도 marker는 실제 GPS와 분리된 시뮬레이션 위치입니다.
          </AlertDescription>
        </Alert>
      ) : null}
    </div>
  )

  const renderHome = () => (
    <div className="space-y-4">
      {renderStatusAlerts()}

      <Card className={cn("rounded-[20px] border p-0 shadow-[0_18px_45px_rgba(15,23,42,0.08)]", tone.panel)}>
        <CardContent className="p-5">
          <div className="flex items-center gap-4">
            <div
              className={cn(
                "grid size-20 shrink-0 place-items-center rounded-[24px] shadow-lg",
                tone.icon
              )}
            >
              {mainTone === "green" ? (
                <Check className="size-10" />
              ) : (
                <ShieldAlert className="size-10" />
              )}
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-medium text-slate-500">현재 주변</p>
              <h2 className={cn("mt-1 text-2xl font-bold tracking-normal", tone.text)}>
                {mainTone === "green"
                  ? "큰 위험 없음"
                  : mainTone === "red"
                    ? "긴급 위험 감지"
                    : "주의 필요"}
              </h2>
              <div className="mt-3 space-y-1 text-xs text-slate-600">
                <p>현재 위치: {formatRegion(region)}</p>
                <p>데이터 갱신: {formatDateTime(lastSyncAt)}</p>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      <div className="grid grid-cols-2 gap-3">
        <SummaryTile label="최근 재난문자" value={`${disasters.length}건`} icon={<FileText />} />
        <SummaryTile label="내 위치 적용" value={`${activeDisasters.length}건`} icon={<MapPin />} tone={activeDisasters.length > 0 ? "red" : "green"} />
        <SummaryTile label="알림 활성" value={notificationActive ? "켜짐" : "꺼짐"} icon={<Bell />} tone={notificationActive ? "green" : "orange"} />
        <SummaryTile label="마지막 동기화" value={formatDateTime(lastSyncAt)} icon={<Clock3 />} />
      </div>

      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-base font-bold text-slate-950">주변 위험 목록</h2>
            <p className="text-xs text-slate-500">
              {sourceLabel(dataSource)} · 실제 연결 상태를 그대로 표시합니다.
            </p>
          </div>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="min-h-11 rounded-[16px] text-blue-700"
            onClick={() => setView("map")}
          >
            더보기
            <ChevronRight className="size-4" />
          </Button>
        </div>

        {isLoadingDisasters ? (
          <div className="space-y-3">
            <Skeleton className="h-24 rounded-[20px]" />
            <Skeleton className="h-24 rounded-[20px]" />
          </div>
        ) : disasters.length === 0 ? (
          <Alert className="rounded-[18px] border-emerald-200 bg-emerald-50 text-emerald-950">
            <Check className="size-4" />
            <AlertTitle>empty</AlertTitle>
            <AlertDescription>표시할 재난문자가 없습니다.</AlertDescription>
          </Alert>
        ) : (
          <div className="space-y-3">
            {disasters.slice(0, 6).map((disaster) => {
              const match = matchDisasterToRegion(disaster, region)
              const active = activeDisasters.some((item) => item.sn === disaster.sn)

              return (
                <button
                  key={disaster.sn}
                  type="button"
                  className="min-h-20 w-full rounded-[20px] border border-white bg-white p-4 text-left shadow-[0_12px_28px_rgba(15,23,42,0.06)] transition active:scale-[0.99]"
                  onClick={() => openDisasterDetail(disaster)}
                >
                  <div className="flex items-start gap-3">
                    <div
                      className={cn(
                        "grid size-11 shrink-0 place-items-center rounded-[16px]",
                        active ? "bg-red-100 text-red-700" : "bg-blue-50 text-blue-700"
                      )}
                    >
                      <ShieldAlert className="size-5" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <Badge
                          className={cn(
                            "rounded-full",
                            active ? "bg-red-600 text-white" : "bg-blue-100 text-blue-700"
                          )}
                        >
                          {disaster.disasterType}
                        </Badge>
                        <span className="truncate text-xs text-slate-500">
                          {formatDateTime(disaster.sentAt)}
                        </span>
                      </div>
                      <p className="mt-2 line-clamp-1 text-sm font-semibold text-slate-950">
                        {disaster.regionText}
                      </p>
                      <p className="mt-1 line-clamp-1 text-xs text-slate-500">
                        {match.reason}
                      </p>
                    </div>
                    <ChevronRight className="mt-2 size-4 shrink-0 text-slate-400" />
                  </div>
                </button>
              )
            })}
          </div>
        )}
      </section>

      <div className="grid grid-cols-2 gap-3">
        <Button
          type="button"
          size="lg"
          variant="outline"
          className="min-h-12 rounded-[18px] border-blue-100 bg-white text-blue-700"
          onClick={() => setView("map")}
        >
          <Map className="size-5" />
          지도 보기
        </Button>
        <Button
          type="button"
          size="lg"
          variant="outline"
          className="min-h-12 rounded-[18px] border-blue-100 bg-white text-slate-800"
          onClick={() => setSettingsOpen(true)}
        >
          <SlidersHorizontal className="size-5" />
          알림 설정
        </Button>
      </div>
    </div>
  )

  const renderMap = () => (
    <div className="space-y-3">
      <div className="flex items-center gap-2 overflow-x-auto pb-1">
        {["전체", ...disasterTypes].map((filter) => (
          <Button
            key={filter}
            type="button"
            size="sm"
            variant={mapFilter === filter ? "default" : "outline"}
            className={cn(
              "min-h-11 shrink-0 rounded-full",
              mapFilter === filter
                ? "bg-blue-600 text-white hover:bg-blue-700"
                : "border-blue-100 bg-white text-slate-700"
            )}
            onClick={() => setMapFilter(filter)}
          >
            {filter}
          </Button>
        ))}
      </div>

      {simulationActive ? (
        <Badge className="w-fit rounded-full bg-orange-500 text-white">시뮬레이션 모드</Badge>
      ) : null}

      <div className="relative -mx-4 h-[calc(100dvh-250px)] min-h-[460px] overflow-hidden border-y border-blue-100 bg-white">
        <DisasterMap
          currentPosition={position}
          simulationActive={simulationActive}
          demoPosition={demoPosition}
          demoInside={demoInside}
          matchedCount={activeDisasters.length}
          className="h-full w-full"
          onDemoPositionChange={setDemoPosition}
        />
      </div>

      <div className="grid grid-cols-2 gap-2">
        <Button
          type="button"
          size="lg"
          className="min-h-12 rounded-[18px] bg-orange-500 text-white hover:bg-orange-600"
          onClick={startSimulation}
        >
          <MapPin className="size-5" />
          시뮬레이션 시작
        </Button>
        <Button
          type="button"
          size="lg"
          variant="outline"
          className="min-h-12 rounded-[18px] border-blue-100 bg-white text-blue-700"
          onClick={returnToGps}
        >
          <LocateFixed className="size-5" />
          현재 위치 복귀
        </Button>
      </div>

      <div className="rounded-[20px] border border-white bg-white p-4 shadow-[0_18px_45px_rgba(15,23,42,0.08)]">
        {simulationActive ? (
          <button type="button" className="w-full text-left" onClick={openSimulationDetail}>
            <div className="flex items-center gap-3">
              <div className="grid size-14 shrink-0 place-items-center rounded-[18px] bg-orange-100 text-orange-700">
                <MapPin className="size-6" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <Badge className="rounded-full bg-orange-500 text-white">시뮬레이션</Badge>
                  <span className="text-xs text-slate-500">
                    {demoInside ? "진입 감지" : "원 밖 대기"}
                  </span>
                </div>
                <h3 className="mt-2 text-base font-bold text-slate-950">
                  {DEMO_ZONE.name}
                </h3>
                <p className="mt-1 text-sm text-slate-600">
                  marker를 원 안으로 드래그하면 alert-detail로 이동합니다.
                </p>
              </div>
              <ChevronRight className="size-5 shrink-0 text-slate-400" />
            </div>
          </button>
        ) : mapBottomDisaster ? (
          <button
            type="button"
            className="w-full text-left"
            onClick={() => openDisasterDetail(mapBottomDisaster)}
          >
            <div className="flex items-center gap-3">
              <div className="grid size-14 shrink-0 place-items-center rounded-[18px] bg-red-100 text-red-700">
                <Flame className="size-6" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <Badge className="rounded-full bg-blue-100 text-blue-700">재난문자</Badge>
                  <span className="text-xs text-slate-500">
                    {formatDateTime(mapBottomDisaster.sentAt)}
                  </span>
                </div>
                <h3 className="mt-2 line-clamp-1 text-base font-bold text-slate-950">
                  {mapBottomDisaster.disasterType} · {mapBottomDisaster.regionText}
                </h3>
                <p className="mt-1 line-clamp-2 text-sm text-slate-600">
                  {mapBottomDisaster.message}
                </p>
              </div>
              <ChevronRight className="size-5 shrink-0 text-slate-400" />
            </div>
          </button>
        ) : (
          <Alert className="rounded-[18px] border-emerald-200 bg-emerald-50 text-emerald-950">
            <Check className="size-4" />
            <AlertTitle>no matched disaster</AlertTitle>
            <AlertDescription>현재 지도에 표시할 재난문자가 없습니다.</AlertDescription>
          </Alert>
        )}
      </div>
    </div>
  )

  const renderAlertDetail = () => {
    const isSimulation = selectedAlertKind === "simulation"
    const disaster = isSimulation ? null : selectedDisaster
    const match = disaster ? matchDisasterToRegion(disaster, region) : null
    const detailTone = isSimulation ? "red" : toneForDisaster(disaster)
    const detailClasses = toneClasses(detailTone)

    if (!isSimulation && !disaster) {
      return (
        <div className="space-y-3">
          <Alert className="rounded-[18px] border-emerald-200 bg-emerald-50 text-emerald-950">
            <Check className="size-4" />
            <AlertTitle>no matched disaster</AlertTitle>
            <AlertDescription>
              아직 표시할 진입 알림이 없습니다. 지도에서 시뮬레이션을 시작하거나 재난문자를 선택하세요.
            </AlertDescription>
          </Alert>
          <Button
            type="button"
            size="lg"
            className="min-h-12 w-full rounded-[18px] bg-blue-600 text-white"
            onClick={() => setView("map")}
          >
            <Map className="size-5" />
            지도에서 보기
          </Button>
        </div>
      )
    }

    return (
      <div className="space-y-4">
        <div
          className={cn(
            "rounded-[20px] p-5 shadow-[0_18px_45px_rgba(15,23,42,0.10)]",
            isSimulation
              ? "bg-gradient-to-br from-red-600 to-orange-500 text-white"
              : "bg-gradient-to-br from-red-600 to-red-500 text-white"
          )}
        >
          <div className="flex items-center justify-between gap-3">
            <Button
              type="button"
              size="icon-sm"
              variant="ghost"
              className="min-h-11 rounded-full bg-white/15 text-white hover:bg-white/20"
              onClick={() => setView("home")}
            >
              <ChevronRight className="size-5 rotate-180" />
            </Button>
            <Badge className="rounded-full bg-white/20 text-white">
              {isSimulation ? "시뮬레이션" : "재난문자"}
            </Badge>
          </div>
          <div className="mt-8 flex items-end justify-between gap-4">
            <div>
              <p className="text-sm text-white/80">alert-detail</p>
              <h2 className="mt-1 text-3xl font-bold tracking-normal">
                {isSimulation ? "시뮬레이션 알림" : disaster?.disasterType}
              </h2>
              <p className="mt-2 text-sm text-white/85">
                {isSimulation ? DEMO_ZONE.name : disaster?.regionText}
              </p>
            </div>
            <div className="grid size-16 shrink-0 place-items-center rounded-[22px] bg-white text-red-600 shadow-lg">
              {isSimulation ? <MapPin className="size-8" /> : <Flame className="size-8" />}
            </div>
          </div>
        </div>

        <Card className="rounded-[20px] border border-white bg-white shadow-[0_18px_45px_rgba(15,23,42,0.08)]">
          <CardHeader className="px-5">
            <div className="flex items-center justify-between gap-3">
              <CardTitle className="text-xl">
                {isSimulation ? "시연용 재난 구역" : disaster?.disasterType}
              </CardTitle>
              <Badge className={cn("rounded-full", detailClasses.badge)}>
                {isSimulation ? "시뮬레이션" : disaster?.emergencyLevel}
              </Badge>
            </div>
            <CardDescription>
              {isSimulation ? "지도 원형 구역" : disaster?.regionText}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4 px-5">
            <p className="text-base leading-7 text-slate-800">
              {isSimulation
                ? "시뮬레이션 marker가 재난 원형 구역 안으로 진입했습니다."
                : disaster?.message}
            </p>
            <div className="grid grid-cols-2 gap-3 text-sm">
              <InfoRow label="발송 시각" value={isSimulation ? "시뮬레이션" : formatDateTime(disaster?.sentAt ?? null)} />
              <InfoRow label="기관" value={isSimulation ? "시뮬레이션" : "행정안전부 긴급재난문자"} />
            </div>
          </CardContent>
        </Card>

        <Card className="rounded-[20px] border border-white bg-white shadow-[0_18px_45px_rgba(15,23,42,0.08)]">
          <CardHeader className="px-5">
            <CardTitle className="flex items-center gap-2 text-base">
              <Info className="size-4 text-blue-600" />
              알림이 발생한 이유
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 px-5 text-sm">
            <ReasonRow
              active={isSimulation ? demoInside : Boolean(match?.matches)}
              label="현재 위치와 송출지역 일치 여부"
              value={isSimulation ? "시뮬레이션 원형 구역 기준" : (match?.reason ?? "확인 전")}
            />
            <ReasonRow
              active={isSimulation ? demoInside : activeDisasters.some((item) => item.sn === disaster?.sn)}
              label="진입 감지 여부"
              value={isSimulation ? (demoInside ? "진입 감지" : "원 밖") : "앱 실행 중 GPS 기준"}
            />
            <ReasonRow
              active={!isSimulation}
              label="source"
              value={isSimulation ? "시뮬레이션 데이터" : sourceLabel(dataSource)}
            />
          </CardContent>
        </Card>

        <div className="grid grid-cols-2 gap-3">
          <Button
            type="button"
            size="lg"
            className="min-h-12 rounded-[18px] bg-blue-600 text-white hover:bg-blue-700"
            onClick={() => setView("map")}
          >
            <Map className="size-5" />
            지도에서 보기
          </Button>
          <Button
            type="button"
            size="lg"
            variant="outline"
            className="min-h-12 rounded-[18px] border-blue-100 bg-white"
            onClick={() => setShowRaw((value) => !value)}
          >
            <FileText className="size-5" />
            원문 상세 보기
          </Button>
        </div>

        {showRaw ? (
          <pre className="max-h-56 overflow-auto rounded-[20px] border border-blue-100 bg-white p-4 text-xs leading-5 text-slate-700">
            {isSimulation
              ? JSON.stringify(
                  {
                    source: "simulation",
                    zone: DEMO_ZONE,
                    position: demoPosition,
                    inside: demoInside,
                  },
                  null,
                  2
                )
              : JSON.stringify(disaster?.raw, null, 2)}
          </pre>
        ) : null}

        <AlertDialog>
          <AlertDialogTrigger asChild>
            <Button
              type="button"
              size="lg"
              variant="destructive"
              className="min-h-12 w-full rounded-[18px] bg-red-600 text-white hover:bg-red-700"
            >
              <Phone className="size-5" />
              119 전화
            </Button>
          </AlertDialogTrigger>
          <AlertDialogContent className="rounded-[20px]">
            <AlertDialogHeader>
              <AlertDialogMedia className="bg-red-100 text-red-700">
                <Phone />
              </AlertDialogMedia>
              <AlertDialogTitle>119에 전화할까요?</AlertDialogTitle>
              <AlertDialogDescription>
                실제 긴급 상황일 때만 연결하세요. 확인을 누르면 전화 앱으로 이동합니다.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel className="rounded-[16px]">취소</AlertDialogCancel>
              <AlertDialogAction
                className="rounded-[16px]"
                onClick={() => {
                  window.location.href = "tel:119"
                }}
              >
                전화 연결
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </div>
    )
  }

  return (
    <main className="min-h-dvh bg-[#edf4fb] text-slate-950">
      <div className="mx-auto flex min-h-dvh w-full max-w-[430px] flex-col px-4 pb-[calc(92px+env(safe-area-inset-bottom))] pt-[calc(14px+env(safe-area-inset-top))]">
        <header className="mb-4 flex min-h-14 items-center justify-between gap-3">
          <div className="min-w-0">
            <h1 className="text-2xl font-extrabold tracking-normal text-slate-950">
              안전신호
            </h1>
            <div className="mt-1 flex min-w-0 items-center gap-1 text-xs text-slate-500">
              <MapPin className="size-3.5 shrink-0 text-blue-600" />
              <span className="truncate">{formatRegion(region)}</span>
            </div>
          </div>
          <button
            type="button"
            className="relative grid min-h-11 min-w-11 place-items-center rounded-full bg-white text-slate-800 shadow-[0_8px_24px_rgba(15,23,42,0.08)]"
            onClick={openAlertsFromNav}
            aria-label="알림 상세"
          >
            <Bell className="size-5" />
            {notificationActive ? (
              <span className="absolute right-2 top-2 size-2 rounded-full bg-blue-600" />
            ) : null}
          </button>
        </header>

        {view === "home" ? renderHome() : null}
        {view === "map" ? renderMap() : null}
        {view === "alert-detail" ? renderAlertDetail() : null}

        <BottomNavigation
          view={view}
          unreadEntryCount={unreadEntryCount}
          onHome={() => setView("home")}
          onMap={() => setView("map")}
          onAlerts={openAlertsFromNav}
          onSettings={() => setSettingsOpen(true)}
        />

        <Sheet open={settingsOpen} onOpenChange={setSettingsOpen}>
          <SheetContent
            side="bottom"
            className="mx-auto max-h-[82dvh] max-w-[430px] rounded-t-[20px] border-blue-100 bg-white"
          >
            <SheetHeader className="px-5">
              <SheetTitle>설정</SheetTitle>
              <SheetDescription>
                알림, 동기화, 시뮬레이션을 한 곳에서 조정합니다.
              </SheetDescription>
            </SheetHeader>
            <div className="space-y-4 overflow-y-auto px-5 pb-6">
              <div className="rounded-[20px] border border-blue-100 bg-blue-50 p-4">
                <p className="text-sm font-semibold text-slate-950">알림 설정</p>
                <p className="mt-1 text-xs text-slate-600">{notificationStatus}</p>
                <div className="mt-3">
                  <NotificationButton
                    isSupported={notificationSupported}
                    permission={notificationPermission}
                    isSubscribed={Boolean(pushSubscription)}
                    statusText={notificationStatus}
                    isBusy={notificationBusy}
                    compact
                    onEnable={enableNotifications}
                    onTest={sendTestNotification}
                  />
                </div>
              </div>

              <div className="rounded-[20px] border border-blue-100 bg-white p-4">
                <p className="text-sm font-semibold text-slate-950">데이터</p>
                <p className="mt-1 text-xs text-slate-500">
                  {sourceLabel(dataSource)} · {formatDateTime(lastSyncAt)}
                </p>
                <Button
                  type="button"
                  size="lg"
                  variant="outline"
                  className="mt-3 min-h-12 w-full rounded-[18px] border-blue-100 bg-white"
                  disabled={isSyncing}
                  onClick={syncDisasters}
                >
                  {isSyncing ? (
                    <RefreshCw className="size-5 animate-spin" />
                  ) : (
                    <DatabaseZap className="size-5" />
                  )}
                  최신 재난문자 수집
                </Button>
              </div>

              <div className="rounded-[20px] border border-blue-100 bg-white p-4">
                <p className="text-sm font-semibold text-slate-950">위치와 개인정보</p>
                <p className="mt-1 text-xs leading-5 text-slate-600">
                  GPS는 앱 실행 중 행정구역 매칭에만 사용하며 서버나 DB에 저장하지 않습니다.
                </p>
              </div>

              <Button
                type="button"
                size="lg"
                className="min-h-12 w-full rounded-[18px] bg-orange-500 text-white hover:bg-orange-600"
                onClick={startSimulation}
              >
                <MapPin className="size-5" />
                위치 시뮬레이션 시작
              </Button>
            </div>
          </SheetContent>
        </Sheet>
      </div>
    </main>
  )
}

function SummaryTile({
  label,
  value,
  icon,
  tone = "blue",
}: {
  label: string
  value: string
  icon: React.ReactElement
  tone?: "blue" | "green" | "orange" | "red"
}) {
  const colors = {
    blue: "bg-blue-50 text-blue-700",
    green: "bg-emerald-50 text-emerald-700",
    orange: "bg-orange-50 text-orange-700",
    red: "bg-red-50 text-red-700",
  }[tone]

  return (
    <div className="min-h-[104px] rounded-[20px] border border-white bg-white p-4 shadow-[0_12px_28px_rgba(15,23,42,0.06)]">
      <div className={cn("grid size-9 place-items-center rounded-[14px]", colors)}>
        {icon}
      </div>
      <p className="mt-3 text-xs text-slate-500">{label}</p>
      <p className="mt-1 truncate text-lg font-bold text-slate-950">{value}</p>
    </div>
  )
}

function InfoRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-[18px] bg-slate-50 p-3">
      <p className="text-xs text-slate-500">{label}</p>
      <p className="mt-1 font-semibold text-slate-900">{value}</p>
    </div>
  )
}

function ReasonRow({
  active,
  label,
  value,
}: {
  active: boolean
  label: string
  value: string
}) {
  return (
    <div className="flex min-h-11 items-center gap-3 rounded-[18px] bg-slate-50 p-3">
      <div
        className={cn(
          "grid size-7 shrink-0 place-items-center rounded-full",
          active ? "bg-emerald-100 text-emerald-700" : "bg-slate-200 text-slate-500"
        )}
      >
        {active ? <Check className="size-4" /> : <Info className="size-4" />}
      </div>
      <div className="min-w-0 flex-1">
        <p className="text-xs text-slate-500">{label}</p>
        <p className="truncate text-sm font-semibold text-slate-900">{value}</p>
      </div>
    </div>
  )
}

function BottomNavigation({
  view,
  unreadEntryCount,
  onHome,
  onMap,
  onAlerts,
  onSettings,
}: {
  view: AppView
  unreadEntryCount: number
  onHome: () => void
  onMap: () => void
  onAlerts: () => void
  onSettings: () => void
}) {
  return (
    <nav className="fixed bottom-0 left-1/2 z-40 w-full max-w-[430px] -translate-x-1/2 border-t border-blue-100 bg-white/95 px-3 pb-[calc(10px+env(safe-area-inset-bottom))] pt-2 shadow-[0_-14px_34px_rgba(15,23,42,0.08)] backdrop-blur">
      <div className="grid grid-cols-4 gap-1">
        <NavButton active={view === "home"} label="홈" icon={<Home />} onClick={onHome} />
        <NavButton active={view === "map"} label="지도" icon={<Map />} onClick={onMap} />
        <NavButton
          active={view === "alert-detail"}
          label="알림"
          icon={<Bell />}
          badge={unreadEntryCount}
          onClick={onAlerts}
        />
        <NavButton active={false} label="설정" icon={<Settings />} onClick={onSettings} />
      </div>
    </nav>
  )
}

function NavButton({
  active,
  label,
  icon,
  badge = 0,
  onClick,
}: {
  active: boolean
  label: string
  icon: React.ReactElement
  badge?: number
  onClick: () => void
}) {
  return (
    <button
      type="button"
      className={cn(
        "relative flex min-h-14 flex-col items-center justify-center gap-1 rounded-[18px] text-xs font-medium transition",
        active ? "bg-blue-50 text-blue-700" : "text-slate-500"
      )}
      onClick={onClick}
    >
      <span className="[&_svg]:size-5">{icon}</span>
      <span>{label}</span>
      {badge > 0 ? (
        <span className="absolute right-3 top-2 min-w-5 rounded-full bg-red-600 px-1.5 text-[10px] leading-5 text-white">
          {badge}
        </span>
      ) : null}
    </button>
  )
}
