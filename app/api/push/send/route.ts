import {
  sendWebPushNotification,
  type PushPayload,
  type SerializablePushSubscription,
} from "@/lib/push"
import { getSupabaseServerClient } from "@/lib/supabase/server"

export const dynamic = "force-dynamic"

async function latestStoredSubscription() {
  const supabase = getSupabaseServerClient()

  if (!supabase) {
    return null
  }

  const { data } = await supabase
    .from("push_subscriptions")
    .select("subscription")
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle()

  return (data?.subscription as SerializablePushSubscription | undefined) ?? null
}

export async function POST(request: Request) {
  const body = (await request.json()) as {
    subscription?: SerializablePushSubscription | null
    payload?: PushPayload
  }

  const subscription = body.subscription ?? (await latestStoredSubscription())
  const payload = body.payload ?? {
    title: "안전신호",
    body: "위험 구역 진입이 감지되었습니다.",
    url: "/",
  }

  if (!subscription) {
    return Response.json({
      ok: false,
      fallback: true,
      error: "No push subscription is available.",
    })
  }

  const result = await sendWebPushNotification(subscription, payload)

  if (!result.ok) {
    return Response.json({
      ok: false,
      fallback: true,
      error: result.error,
    })
  }

  return Response.json({
    ok: true,
    fallback: false,
  })
}
