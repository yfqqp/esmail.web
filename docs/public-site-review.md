# Public site review

## Certificate gallery viewer

The experience page uses a shared, localized certificate gallery for the 12 achievement documents and 7 course certificates. The native modal dialog supports Escape-to-close, focus restoration to the activating card, previous/next navigation with wrap-around, responsive image fitting, and localized accessible labels. Original WebP files remain unchanged and are loaded lazily in the grid; only the selected document is loaded in the viewer.


## Shareable project discovery

The featured-project explorer stores its search term and selected category in the page URL. Existing unrelated query parameters are preserved, unknown category values fail closed to the unfiltered category, and query input is bounded to 120 characters. Reloads and browser history navigation restore the visible filters. The result list itself is not a live region; the concise result count is announced instead, avoiding repeated screen-reader announcements of every project card.


## Language selector semantics

The locale selector is a three-choice control group. The active language remains keyboard-focusable and exposes its selected state through `aria-pressed`; inactive choices expose `aria-pressed=false`. Selecting the current locale is a no-op, while changing locale preserves the current route and shareable query/hash state. Automated browser coverage verifies the selected state, keyboard activation, and no-op behavior in the supported locales.


## Project comparison URL and print behavior

Project comparison restores only known, unique project identifiers from the `compare` query parameter and caps the selection at three projects. Selection changes preserve unrelated query parameters, the URL hash, and the framework-owned browser history state. Browser back/forward navigation and other history-driven URL changes are reflected in the selected controls. Print output isolates the comparison report so the surrounding site navigation and page content are not included.
