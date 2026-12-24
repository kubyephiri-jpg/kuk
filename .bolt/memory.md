# Project memory

## Product intent & audience

- Web app with booking functionality: browse/explore listings, view details, make bookings, and manage personal bookings (pages: Explore, MyBookings; components: ExploreTopSection, BookingFormModal).
- User authentication via Firebase Auth (AuthContext + Firebase config in `src/lib/firebase.ts`); auth credentials/keys referenced via env/secure storage only — never hardcoded in repo.
- Includes a map feature (large map library, identified as main bundle weight).

## Brand personality & voice

- Not explicitly defined; inferred as consumer-friendly service app. Keep user-facing copy clear and action-oriented (booking flows).

## Visual design & UX direction

- Styling via CSS (large stylesheet ~167 kB minified) — likely utility or design-system CSS; exact framework not yet confirmed.
- Uses framer-motion + @floating-ui for animations and floating/popover UI; prefer these existing patterns for motion and positioning.
- Booking flow uses a modal (BookingFormModal) — keep modal-based booking interactions consistent.

## Decisions, constraints & rationale

- Stack: Vite 7 + React, TypeScript, Firebase, framer-motion, floating-ui.
- Build output goes to `dist/public`; single-page app with `index.html` entry.
- Build was misdiagnosed as failed: 2.4 MB single-bundle warning only; build actually succeeded. Fix applied: Rollup `manualChunks` splitting vendor libs (map library, Firebase, core framework) into separate chunks for better caching/loading.
- Chunk-size warning threshold raised so logs stay clean (map lib is legitimately large).
- No error states, loading skeletons, or empty states in booking flows — consider adding them.

## Open questions & assumptions

- Assumed deployment failure was purely the chunk warning; user should retry deployment to confirm.
- Firebase config values assumed to come from environment variables — verify no keys are committed.
- Map library identity and whether it can be lazy-loaded per-route (only Explore likely needs it) is unconfirmed.
- No tests or CI visible; build time previously slow (~1m39s) but improved to ~8s after chunking.