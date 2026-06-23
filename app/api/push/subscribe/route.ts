import type { SerializablePushSubscription } from "@/lib/push"
import { getSupabaseServerClient } from "@/lib/supabase/server"

export const dynamic = "force-dynamic"

export async function POST(request: Request) {
  const subscription = (await request.json()) as SerializablePushSubscription

  if (!subscription?.endpoint || !subscription.keys?.auth || !subscription.keys?.p256dh) {
    return Response.json(
      {
        ok: false,
        error: "A valid PushSubscription is required.",
      },
      { status: 400 }
    )
  }

  const supabase = getSupabaseServerClient()

  if (!supabase) {
    return Response.json({
      ok: true,
      stored: false,
      reason: "Supabase is not configured; browser subscription remains active.",
    })
  }

  const { error } = await supabase.from("push_subscriptions").upsert(
    {
      endpoint: subscription.endpoint,
      subscription,
    },
    { onConflict: "endpoint" }
  )

  if (error) {
    return Response.json({
      ok: true,
      stored: false,
      reason: error.message,
    })
  }

  return Response.json({
    ok: true,
    stored: true,
  })
}
