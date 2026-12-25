# Public site review

## Certificate gallery viewer

The experience page uses a shared, localized certificate gallery for the 12 achievement documents and 7 course certificates. The native modal dialog supports Escape-to-close, focus restoration to the activating card, previous/next navigation with wrap-around, responsive image fitting, and localized accessible labels. Original WebP files remain unchanged and are loaded lazily in the grid; only the selected document is loaded in the viewer.


## Shareable project discovery

The featured-project explorer stores its search term and selected category in the page URL. Existing unrelated query parameters are preserved, unknown category values fail closed to the unfiltered category, and query input is bounded to 120 characters. Reloads and browser history navigation restore the visible filters. The result list itself is not a live region; the concise result count is announced instead, avoiding repeated screen-reader announcements of every project card.


## Language selector semantics

The locale selector is a three-choice control group. The active language remains keyboard-focusable and exposes its selected state through `aria-pressed`; inactive choices expose `aria-pressed=false`. Selecting the current locale is a no-op, while changing locale preserves the current route and shareable query/hash state. Automated browser coverage verifies the selected state, keyboard activation, and no-op behavior in the supported locales.


## Project comparison URL and print behavior

Project comparison restores only known, unique project identifiers from the `compare` query parameter and caps the selection at three projects. Selection changes preserve unrelated query parameters, the URL hash, and the framework-owned browser history state. Browser back/forward navigation and other history-driven URL changes are reflected in the selected controls. Print output isolates the comparison report so the surrounding site navigation and page content are not included.


## Contact composer privacy and validation

The contact composer is a local email-draft helper, not a submission endpoint. Its form is explicitly named by the visible section heading, relies on native required/email/minimum-length validation, and creates a mailto link only after a valid submit. Editing any field invalidates the previous draft; reloading clears the draft and form state. Browser coverage verifies all three locales, encoded message content, no automatic navigation or submission, invalid input rejection, and the absence of persisted form values.

## Skip-navigation focus behavior

The localized skip link targets the page's focusable main landmark. Browser coverage verifies keyboard activation and actual focus transfer in Arabic, English and Russian representative routes.


## Route-wide landmark and skip-link verification

Every localized public route is checked in Arabic, English and Russian for a visible main landmark with the stable `main-content` target, plus a localized skip link that points to that exact target. This extends the skip-navigation contract beyond the home-page smoke case and catches route-level regressions in the shared page shell.


## Complete localized keyboard-path regression

Every localized public route now exercises the skip link as a real keyboard interaction: first Tab focus, Enter activation, focus transfer to the main landmark, and fragment navigation. The mobile navigation disclosure is also checked in Arabic, English and Russian for localized accessible names, initial focus placement, Escape dismissal and focus restoration to the toggle.


## Localized active-route and disclosure navigation

Arabic, English and Russian route checks verify that the header marks the Projects section as current on a nested case-study route with `aria-current="page"`. The mobile disclosure is then opened and used to return to the project index; the test confirms route navigation closes the disclosure and the active section remains correctly marked.


## Complete narrow-mobile route and touch-target review

The full public route matrix (18 routes in each of Arabic, English and Russian) is exercised at a 320 CSS-pixel viewport. Browser assertions reject horizontal overflow in both the document and body. The mobile navigation toggle and all three language choices are also measured in the rendered layout and must retain touch targets of at least 44 by 44 CSS pixels in every locale.


## Long-word wrapping on narrow legal pages

Localized legal headings, section headings, paragraphs and related-page links allow emergency word wrapping. This protects Russian compound words and long unbroken text from widening the document at narrow viewport widths; the 320px route-matrix assertion remains unchanged.


## Published content index metadata

The localized Pages index uses the shared static metadata builder, so its canonical URL, absolute Arabic/English/Russian alternates, Open Graph and Twitter cards, and environment-aware robots policy follow the same contract as the other public indexes. The public route, metadata and 320px responsive matrices include both Articles and Pages indexes. The dedicated static SEO browser matrix exercises all 18 public routes in all three locales (54 route/locale combinations), including canonical, hreflang, Open Graph, Twitter, robots and Googlebot indexing directives. Its isolated Playwright server explicitly enables production indexing so the browser assertions validate indexable production metadata; the default local-development and Vercel-preview policies remain fail-closed and are covered separately by policy tests.
