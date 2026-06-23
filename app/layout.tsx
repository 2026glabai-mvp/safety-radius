import type { Metadata } from "next"

import "leaflet/dist/leaflet.css"
import "./globals.css"
import { ThemeProvider } from "@/components/theme-provider"
import { Toaster } from "@/components/ui/sonner"
import { cn } from "@/lib/utils"

export const metadata: Metadata = {
  title: "안전신호",
  description: "공공 재난문자와 현재 위치 행정구역을 연결하는 모바일 PWA",
  applicationName: "안전신호",
  appleWebApp: {
    capable: true,
    title: "안전신호",
  },
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html
      lang="ko"
      suppressHydrationWarning
      className={cn("font-sans antialiased")}
    >
      <body>
        <ThemeProvider defaultTheme="light" enableSystem={false} forcedTheme="light">
          {children}
          <Toaster richColors position="top-center" />
        </ThemeProvider>
      </body>
    </html>
  )
}
