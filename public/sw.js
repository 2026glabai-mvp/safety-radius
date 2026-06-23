self.addEventListener("push", (event) => {
  let data = {
    title: "안전신호",
    body: "위험 구역 진입이 감지되었습니다.",
    icon: "/icon-192.png",
    badge: "/icon-192.png",
    url: "/",
    eventId: "risk-entry",
  }

  if (event.data) {
    try {
      data = {
        ...data,
        ...event.data.json(),
      }
    } catch {
      data.body = event.data.text()
    }
  }

  event.waitUntil(
    self.registration.showNotification(data.title, {
      body: data.body,
      icon: data.icon || "/icon-192.png",
      badge: data.badge || "/icon-192.png",
      tag: data.eventId,
      renotify: false,
      data: {
        url: data.url || "/",
        eventId: data.eventId,
      },
    })
  )
})

self.addEventListener("notificationclick", (event) => {
  event.notification.close()
  const url = event.notification.data?.url || "/"

  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((clients) => {
      for (const client of clients) {
        if ("focus" in client) {
          client.focus()
          return
        }
      }

      if (self.clients.openWindow) {
        return self.clients.openWindow(url)
      }

      return undefined
    })
  )
})
