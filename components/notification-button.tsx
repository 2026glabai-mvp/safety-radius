"use client"

import { Bell, BellOff, BellRing, Send } from "lucide-react"

import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"

type NotificationButtonProps = {
  isSupported: boolean
  permission: NotificationPermission | "unknown"
  isSubscribed: boolean
  statusText: string
  isBusy: boolean
  compact?: boolean
  onEnable: () => void
  onTest: () => void
}

export function NotificationButton({
  isSupported,
  permission,
  isSubscribed,
  statusText,
  isBusy,
  compact = false,
  onEnable,
  onTest,
}: NotificationButtonProps) {
  const isReady = permission === "granted"
  const isDenied = permission === "denied"

  return (
    <div className="grid min-w-0 grid-cols-[1fr_auto] gap-2">
      <Button
        type="button"
        size={compact ? "sm" : "lg"}
        disabled={!isSupported || isBusy}
        onClick={onEnable}
        className={cn(
          "min-h-11 min-w-0 rounded-[16px]",
          isReady && "bg-emerald-600 text-white hover:bg-emerald-700",
          isDenied && "bg-orange-600 text-white hover:bg-orange-700"
        )}
      >
        {isReady ? (
          <BellRing className="size-4" />
        ) : isDenied ? (
          <BellOff className="size-4" />
        ) : (
          <Bell className="size-4" />
        )}
        <span className="truncate">
          {isReady ? (isSubscribed ? "알림 활성" : "알림 허용됨") : "알림 켜기"}
        </span>
      </Button>
      <Button
        type="button"
        size={compact ? "icon-sm" : "icon"}
        variant="outline"
        disabled={!isSupported || permission !== "granted" || isBusy}
        onClick={onTest}
        className="min-h-11 rounded-[16px] border-blue-100 bg-white"
        title="테스트 알림"
      >
        <Send className="size-4" />
      </Button>
      <span className="sr-only">{statusText}</span>
    </div>
  )
}
