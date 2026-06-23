# 3시간 MVP 구현 계획: 내 주변 위험도

## 요약
현재 저장소는 Next.js 16 App Router, TypeScript, npm, shadcn Rhea, Supabase, Leaflet, React Leaflet, web-push가 준비된 기본 앱이다. MVP는 앱 실행 중 현재 GPS 행정구역과 최신 재난문자 송출지역을 비교해 위험 진입을 감지하고, 시연 모드에서는 드래그 가능한 marker와 원형 구역으로 동일한 알림 흐름을 보여준다.

## 구현 범위
- 행정안전부 긴급재난문자 API 수집 결과를 Supabase Postgres에 `sn` 기준 upsert한다.
- API 키, API URL, Supabase 연결, 외부 호출이 없거나 실패하면 공식 필드 구조의 샘플 데이터로 fallback한다.
- Kakao Local REST API는 서버 API route에서만 호출하고 클라이언트에는 REST 키를 노출하지 않는다.
- 실제 GPS는 앱이 열려 있는 동안 `navigator.geolocation.watchPosition`으로만 감지한다.
- 사용자 위치는 DB에 저장하지 않는다.
- Push 권한과 위치 권한은 별도이며, 사용자가 알림 켜기를 누른 경우에만 알림 권한을 요청한다.

## 주요 파일
```txt
app/
  page.tsx
  layout.tsx
  manifest.ts
  api/disasters/sync/route.ts
  api/disasters/route.ts
  api/kakao/region/route.ts
  api/push/subscribe/route.ts
  api/push/send/route.ts
components/
  risk-app.tsx
  disaster-map.tsx
  notification-button.tsx
lib/
  disasters/types.ts
  disasters/sample.ts
  disasters/normalize-region.ts
  disasters/match-region.ts
  disasters/demo-zone.ts
  supabase/server.ts
  push.ts
public/
  sw.js
  icon-192.png
  icon-512.png
```

## 완료 조건
- 모바일 첫 화면에서 현황 카드, 지도, 최신 재난문자 목록이 보인다.
- API 키가 없어도 fallback 데이터로 앱이 동작한다.
- Supabase 연결 시 최신 전국 재난문자가 `sn` 기준 upsert된다.
- 실제 GPS 모드에서 행정구역 매칭 결과가 표시된다.
- 시연 모드에서 원형 구역 진입 순간 알림이 한 번만 발생한다.
- Web Push 전송 경로와 service worker `showNotification` fallback이 있다.
- 앱 종료 상태에서 GPS를 지속 감시한다고 주장하지 않는다.
