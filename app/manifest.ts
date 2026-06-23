import type { MetadataRoute } from "next"

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "안전신호",
    short_name: "안전신호",
    description: "공공 재난문자와 현재 위치 행정구역을 연결하는 모바일 PWA",
    start_url: "/",
    scope: "/",
    display: "standalone",
    background_color: "#edf4fb",
    theme_color: "#2563eb",
    icons: [
      {
        src: "/icon-192.png",
        sizes: "192x192",
        type: "image/png",
      },
      {
        src: "/icon-512.png",
        sizes: "512x512",
        type: "image/png",
      },
    ],
  }
}
