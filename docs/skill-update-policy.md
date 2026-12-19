# Skill descriptions and managed updates

## CLI-managed skills

A path with a `.system` component is managed by its CLI, not by Mission Control. Detection is case-insensitive and follows existing directory aliases, including when the final child does not yet exist.

- List the skill as built-in/read-only.
- Do not compare it with a same-name catalog entry or show an external update action.
- Reject direct updates and removal before fetching or writing files, even through a custom scope or junction.
- Keep synchronization **out of** the managed directory available. Synchronization does not modify its source.
- Let official CLI releases maintain these skills. Do not overwrite their instruction or metadata files from a community catalog.

For ordinary writable skills, existing upstream metadata and update behavior remain unchanged. A same-name catalog match is not a version authority for a CLI-managed skill.

## Descriptions and translation

Read complete frontmatter instead of cutting the source before its closing delimiter. Long descriptions use sequential translation chunks with Unicode code-point boundaries and ordinary English word-boundary backtracking, rather than truncating the entire description to a fixed prefix. Very long unbroken tokens may still span chunks.

The versioned translation cache avoids reusing previously truncated entries without deleting the old cache. Failed/unchanged translation results remain retryable and must not be cached as successful partial translations. Network availability and translation quality are not guaranteed by mocked tests.

## Acceptance

Run the complete `npm test` suite. It covers managed scope/custom alias/junction protections, preserved source bytes and sync-out, complete long descriptions, full-word chunks, cache behavior and failed translation retries. Title line-height/padding has a static CSS guard, but actual clipping requires desktop visual acceptance at the user's font and zoom.

Installation changes only the runtime `main.cjs` and `preload.cjs`, after one verified restoration copy. Copying files does not reload the current main process; do not terminate or relaunch the application automatically. Do not deploy tests or publish private diagnostic records.
