# Changelog

## 1.0.1 — 2026-12-09

- Fix the plugin crashing on clients whose JS engine lacks `Intl.RelativeTimeFormat` (e.g. the Paseo mobile app), which hid every message. Fall back to plain "Today"/"Yesterday" labels and guard medium-date formatting.
- Leave Paseo system-envelope messages with the native renderer.
- Hide internal `system-reminder` and `paseo-system` blocks from mixed-message display, including unfinished streaming blocks, without modifying stored history.
- Add regression coverage for both message roles and streaming phases. Filtering intentionally also hides manually written examples of these internal blocks.

## 1.0.0 — 2026-10-27

- Require the public Paseo SDK 0.13.2.
- Render assistant Markdown through Paseo's host component instead of displaying Markdown source.
- Keep user text selectable in a distinct theme-colored bubble.
- Add localized today/yesterday labels and local dates for older or future messages.
- Add linting, TypeScript compilation, renderer/transform tests, and package checks.

Replacement rendering still does not provide full native action, style, or attachment parity. See [limitations](docs/compatibility.md).
