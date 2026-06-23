<!-- BEGIN:nextjs-agent-rules -->
# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` before writing any code. Heed deprecation notices.
<!-- END:nextjs-agent-rules -->

# Mission

Build the narrowest working version of the Safety Signal MVP defined in SPEC.md.

# Source of truth

- Product scope: SPEC.md
- Existing API and database schemas
- Current verified implementation

# Working rules

- Read SPEC.md before changing code.
- Finish P0 before touching P1.
- Keep one primary implementation thread.
- Do not redesign the approved mobile UI.
- Do not add features outside SPEC.md.
- Do not add STS, chatbot, RAG, authentication, or user accounts.
- Do not store GPS coordinates or location history.
- Do not claim background GPS tracking when the PWA is closed.
- Do not show data that is not connected to a real API or explicit sample.
- Always label sample and simulation data.
- Never expose service-role keys, REST keys, or VAPID private keys.
- Request location and notification permissions only after user interaction.
- Trigger entry notification only on an outside-to-inside transition.
- Avoid duplicate notifications for the same event.
- Preserve map attribution.
- Prefer the smallest implementation over abstractions and refactors.
- Do not install a new package when the existing stack can solve the problem.
- Fix P0 and P1 bugs only after the first deployment.
- Run npm run build before reporting completion.

# UI rules

- Keep `design/safety-signal-reference.png` open as the visual reference for Safety Signal UI work.
- Use the reference for layout hierarchy, card density, color rhythm, bottom navigation, map composition, and alert-detail emphasis.
- Do not copy the reference pixel-for-pixel.
- Do not implement the iPhone frame, Dynamic Island, fake status bar, or decorative phone mockup from the reference.
- Mobile-first single PWA.
- Views: home, map, alert-detail.
- Use the existing shadcn Rhea design.
- Maximum desktop content width: 430px.
- Use Blue for primary actions.
- Use Green, Orange, and Red only for safety states.
- Do not render fake traffic, air-quality, shelter, or route information.
- Simulation must always have a visible simulation badge.

# Verification

Before completion:

1. Test API or official sample data loading.
2. Test GPS permission granted and denied.
3. Test simulation marker dragging.
4. Test outside → inside entry.
5. Test duplicate notification prevention.
6. Test notification permission denied.
7. Test mobile width near 390px.
8. Test the deployed Preview URL.
9. Run npm run build.
