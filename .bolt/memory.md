# Project memory

## Product intent & audience

- Vite + React project; user is building production-worthy webpages.
- User may expect direct file access/visibility; clarification often needed when requests are ambiguous about viewing, exporting, adding, or fixing files.

## Brand personality & voice

- Beautiful, non-cookie-cutter designs; production-grade quality expected by default.

## Visual design & UX direction

- UI built with Tailwind CSS utility classes (no extra UI theme packages unless requested).
- Icons from `lucide-react`; also used for logos.
- React hooks available; JSX syntax.

## Decisions, constraints & rationale

- Path alias `@/` maps to `src/` (e.g. `@/components/Foo`); avoid deep relative paths.
- Avoid installing additional packages for UI themes or icons unless absolutely necessary or explicitly requested.
- Authoritative global instructions live in `.bolt/prompt` and should not be duplicated or overridden here.

## Open questions & assumptions

- Ambiguity: "I want the files" could mean viewing, exporting, adding, or repairing files — needs clarification.
- No specific product/domain scope yet inferred beyond the Vite + React template.