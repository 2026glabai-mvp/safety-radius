import webpush from "web-push"

export type SerializablePushSubscription = {
  endpoint: string
  expirationTime?: number | null
  keys: {
    p256dh: string
    auth: string
  }
}

export type PushPayload = {
  title: string
  body: string
  icon?: string
  badge?: string
  url?: string
  eventId?: string
}

let webPushConfigured = false

export function configureWebPush() {
  if (webPushConfigured) {
    return true
  }

  const publicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY ?? process.env.VAPID_PUBLIC_KEY
  const privateKey = process.env.VAPID_PRIVATE_KEY
  const subject = process.env.VAPID_SUBJECT ?? "mailto:demo@example.com"

  if (!publicKey || !privateKey) {
    return false
  }

  webpush.setVapidDetails(subject, publicKey, privateKey)
  webPushConfigured = true
  return true
}

export async function sendWebPushNotification(
  subscription: SerializablePushSubscription,
  payload: PushPayload
) {
  if (!configureWebPush()) {
    return {
      ok: false,
      error: "VAPID keys are not configured.",
    }
  }

  try {
    await webpush.sendNotification(subscription, JSON.stringify(payload))
    return {
      ok: true,
    }
  } catch (error) {
    return {
      ok: false,
      error: error instanceof Error ? error.message : "Unknown web-push error.",
    }
  }
}
