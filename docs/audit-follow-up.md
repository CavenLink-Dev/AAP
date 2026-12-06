# Audit follow-up

The shared audit reviewed release 25. This update builds on the current AAP source and integrates the existing `improve/table-controls-motion-accessibility` branch.

Audit source: https://chatgpt.com/share/6b153d4b-4588-83ec-bb82-978c5de14d2d

## Changes

- Wager selection opens directly from Bet or Raise. The sheet validates whole-chip amounts against engine limits, shows additional chips and remaining stack, supports reversible quick adjustments and a slider, and requires a single explicit confirmation.
- Settings use a draft. Save applies changes, Cancel or closing discards them, and Restore defaults changes the draft. Saved confirmation is announced. Table rules and seat counts remain in pre-table preferences.
- Graphics quality supports automatic, high and low power. Low power uses the fallback table. Animation speed controls dealer/card/chip scheduling and CSS cadence for subsequent movements. Reduced motion is respected by cards, dealer, chips, button feedback and balance counting.
- Cards, chips, buttons, results/balance and music use independent gain buses beneath the master mute and volume controls. Existing recorded Foley and limiter remain in use.
- Dialogs share native modal behavior with explicit keyboard wrapping and focus restoration. Turn and result announcements stay available to screen readers. The visible action row remains compact.
- Existing hand replay now includes an expandable complete action log and per-seat payout explanations. Concealed, unshown cards remain private.
- All four opponents have distinct betting styles. Fixed the missing fourth-opponent style that could fail at a five-seat normal table.
- Dealing is sequenced using a shared timing plan. All-in hands are tabled before the remaining board runs out. Hero cards and board cards flip sequentially. Existing mobile layouts, collapsible controls, chip physics and table perspective are retained.
- Shared design tokens cover controls, focus, sheet spacing, typography and high contrast.
- Development-only `/?devtools=1` provides deterministic win, loss, split-pot, side-pot, fold, deal, Blackjack-natural, split and double scenes. It uses live components and isolated state, plus sound previews, an observed frame counter and error capture. Production builds exclude the panel and fixtures.

## Verification

Run `npm test` and `npm run build`. Tests cover legal wagers, AI information boundaries, side-pot payouts, deck conservation, four-opponent play, legacy saves, new developer scenes and persisted audio settings.

A 60 FPS target and WCAG 2.2 AA are goals. They require device profiling and assistive-technology review beyond automated checks. The development frame counter reports observed frames only.

Phone-sized WebKit and Chromium checks passed legal wager validation/cancellation/confirmation, keyboard wrapping and focus return, settings Save/Cancel/Restore defaults and reload persistence, low-power rendering, Poker play, and Blackjack payout. Chromium also verified offline play and the live card/chip gain nodes. The local preview relay was unavailable, so the developer panel was validated by source compilation, server rendering, and engine fixture tests. Real iPhone performance, VoiceOver, and subjective audio quality still require device checks.
