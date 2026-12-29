# QAMARIYA design quality gates

This is the project-wide design and interaction review standard. It applies to the public site, CMS, visual editor, and AI control center. It is not a claim that a web interface should imitate native iOS chrome; Apple Human Interface Guidelines are used as a high-quality reference for clarity, consistency, accessibility, adaptability, and interaction feedback, translated appropriately for the web.

## Primary references

- [Apple Human Interface Guidelines — Design principles](https://developer.apple.com/design/human-interface-guidelines/design-principles/)
- [Apple Human Interface Guidelines — Layout](https://developer.apple.com/design/human-interface-guidelines/layout)
- [Apple Human Interface Guidelines — Accessibility](https://developer.apple.com/design/human-interface-guidelines/accessibility)
- [Apple Human Interface Guidelines — Typography](https://developer.apple.com/design/human-interface-guidelines/typography)
- [Apple Human Interface Guidelines — Buttons](https://developer.apple.com/design/human-interface-guidelines/buttons)
- [Apple Human Interface Guidelines — Gestures](https://developer.apple.com/design/human-interface-guidelines/gestures)
- [Vercel React Best Practices](https://vercel.com/blog/introducing-react-best-practices)

## Non-negotiable experience principles

1. **Clarity before decoration.** Every screen has one clear primary purpose, visible hierarchy, plain labels, and no decorative control that looks interactive.
2. **Consistency.** Shared controls, spacing, type scales, focus states, error states, and navigation behave consistently across routes and locales.
3. **User agency.** Important actions are reversible where practical. Users can leave flows, cancel, go back, and recover from errors without losing work.
4. **Feedback.** Actions communicate their state: idle, loading, success, empty, disabled, and failure. Avoid silent failures.
5. **Accessibility from the beginning.** Semantic landmarks, keyboard operation, visible focus, meaningful names, sufficient contrast, reduced-motion support, and no color-only meaning.
6. **Adaptability.** Layouts work at narrow mobile widths, tablet, desktop, zoomed text, and long translated strings. Arabic is RTL; English and Russian are LTR.
7. **Performance as UX.** Avoid blocking interactions, unnecessary client components, layout shifts, oversized media, and avoidable network waterfalls.

## Interaction and accessibility checklist

- [ ] Every page has one `main` landmark and a keyboard-visible skip link.
- [ ] Header navigation has a programmatic label; the active page is identified correctly.
- [ ] Menus work with keyboard and touch, expose expanded state, close on Escape, and return focus to the trigger.
- [ ] Interactive targets aim for at least 44 × 44 CSS px on touch layouts; smaller desktop controls must retain adequate spacing and clear focus.
- [ ] Every icon-only control has an accessible name; decorative images use empty alt text.
- [ ] Keyboard focus is visible and not obscured by sticky or overlay UI.
- [ ] Text remains readable at 200% zoom and with longer Arabic/Russian strings.
- [ ] Layout direction, alignment, icons, and motion are checked in RTL and LTR.
- [ ] Reduced-motion preferences are respected; motion never carries essential information alone.
- [ ] Forms have persistent labels, clear validation, helpful error recovery, and preserve entered values after recoverable errors.
- [ ] Loading, empty, success, and failure states are designed rather than left to browser defaults.
- [ ] Contrast is checked for text, controls, borders, and focus indicators.
- [ ] Every application response includes MIME-sniffing, framing, referrer, opener, permissions, and legacy cross-domain hardening headers; production HTTPS responses additionally include HSTS.
- [ ] No hover-only interaction is required; touch and keyboard have equivalent access.
- [ ] Images have appropriate dimensions, responsive delivery, meaningful alt text, and stable aspect ratios.

## Responsive review matrix

Review each meaningful screen at these representative viewport widths: 320, 375, 768, 1024, and 1440 CSS px. Also review browser zoom at 200%, keyboard-only navigation, reduced motion, and the three supported locales. These are review points, not a substitute for testing on real devices.

## Current implementation evidence

- The public home and About routes expose a main landmark target and localized skip-navigation label.
- The mobile navigation has an accessible name, expanded state, Escape handling, focus return, and initial focus on the first disclosed link.
- The active-page marker is not incorrectly applied to same-page section anchors.
- Application-wide response headers disable MIME sniffing, framing, DNS prefetching, legacy cross-domain policies, and unused powerful browser features; production adds HSTS.
- Header touch targets are at least 44 × 44 CSS px in the compact layout; navigation links have minimum 44 px height.
- Focus indicators are explicit and reduced-motion behavior is respected.

## Verification status

A checklist item is not considered complete merely because CSS or markup exists. It must be checked in the rendered experience and included in automated or documented manual verification. CI smoke tests cover server-rendered route semantics and metadata; visual browser testing remains a separate acceptance gate before merge or production cutover.
