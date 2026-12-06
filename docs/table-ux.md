# Table controls and animation contract
Scope: play-chip simulation, v36 baseline. No changes to payouts, deck randomness, wagering legality or existing stored games.

## Design
Apple Human Interface Guidelines (layout, buttons, typography, accessibility and color) inspire a 4/8/12/16/24/32 CSS pixel spacing scale, 12px control, 16px group and 24px sheet radii, 44 CSS pixel touch target goal, system typography hierarchy and semantic state labels. These are local design tokens, not an official Apple web framework. Web accessibility target: WCAG 2.2 AA; verify 4.5:1 normal text contrast, focus, zoom/reflow and real assistive technology.
- https://developer.apple.com/design/human-interface-guidelines/layout
- https://developer.apple.com/design/human-interface-guidelines/buttons
- https://developer.apple.com/design/human-interface-guidelines/accessibility
- https://www.w3.org/TR/WCAG22/

## Rules and sequencing
- Poker: engine supplies clockwise deal order, including heads-up; two passes, face-down opponents; reveal the user's cards one at a time after both clockwise passes. One burn before flop, turn and river. Reveal the flop from left to right, following the requested visual treatment. For an all-in runout with no remaining betting, reveal eligible hands before remaining board cards. Never enable betting while animation is busy. Raise-to totals and min/max are engine-defined; an incomplete all-in is not a full minimum raise.
- Blackjack: existing six-deck, American hole-card, stand-on-soft-17, 3:2 natural, restricted split variant. Do not mix with no-hole-card or hit-soft-17 variants. Wagers before cards, two clockwise passes, dealer upcard and concealed hole card; peek as appropriate, play one box at a time, reveal dealer, settle according to engine. Controls stay locked until the player's new card finishes arriving.
- References: https://www.pokertda.com/view-poker-tda-rules/ (tournament procedure; local cash rules may differ); https://www.law.cornell.edu/regulations/colorado/1-CCR-207-1-8_v2 (example US regulated blackjack).
- This is a simulation design reference, not casino regulatory certification.

## Regression checks
Run npm test and npm run build; then browser-test keyboard, touch, zoom, contrast, iOS Safari, all-in runouts, folded hands, side pots, blackjack peek/natural, split/double, rapid taps and result settlement. Check reduced motion and setting persistence across reload, and verify no visual information is exposed before the engine allows it.
