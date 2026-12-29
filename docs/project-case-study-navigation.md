# Project case-study navigation

The five localized project case studies now share one navigation system across Arabic, English and Russian.

## User-facing behavior
- A persistent section index links to overview, challenge, approach and outcome.
- The case-study collection index identifies the current project with `aria-current="step"`.
- Previous/next links follow the canonical five-project order and stop at the collection boundaries.
- A progress indicator reports the current position in the collection.
- All controls are responsive and keyboard-focus visible; reduced-motion preferences disable progress animation.

## Verification
- Playwright visits all 15 localized case-study routes and checks section anchors, the five-item index, current-step semantics and previous/next destinations.
- The production smoke test checks every localized case-study route and the rendered navigation/section anchors.
- No project claims, metrics or prototype capabilities are added by this navigation layer.
