# Repository rules

## User documentation ships with the feature, not after it

Every new module, domain entity, or user-facing page/workflow must ship its Hungarian
end-user documentation in `docs/user-guide/` (rendered at `/sugo`) **in the same change**
that adds the feature — not as a follow-up task.

- One markdown file per feature/page (mirror the existing granularity: e.g.
  `partner-lista.md`, `partner-adatlap.md` — not one giant
  file per module).
- Follow the existing frontmatter shape exactly: `title`, `description`, `order`, `section`,
  optional `permissions` (array of permission keys — the article is hidden unless the viewer
  has at least one). See `docs/user-guide/admin-felhasznalok.md` for the reference shape and
  `apps/erp/src/lib/help/types.ts` for the frontmatter type.
- Structure the body like the existing docs: `## Hol találod` (route + sidebar path) → `## Mit
látsz` / workflow sections describing what the user can actually do, in plain task language
  → `## Kapcsolódó fejezetek` (links to related `/help/<slug>` pages) → a trailing
  `*Utolsó frissítés: YYYY-MM*` line.
- Gate each article on the same permission key(s) that gate the underlying page — don't
  document a page a viewer can't reach.
- If the doc introduces a **new** `section` value, add it to the `sectionOrder` array in
  `apps/erp/src/lib/help/load-help.ts` (in the position matching `docs/ARCHITECTURE.md` §8's
  chapter order) — otherwise it renders last, after Adminisztráció, instead of where it
  belongs.
- Update `docs/user-guide/index.md`'s "Modulok röviden" table and "Kapcsolódó fejezetek" list
  to reference the new pages.
- Add or extend a test in `apps/erp/src/lib/help/load-help.test.ts` asserting the new
  article's permission gating, matching the existing test style.

`docs/ARCHITECTURE.md` §8 has the full per-module chapter plan (topics to cover per module) —
check it before writing so coverage matches what was actually scoped, not more or less.

## tCrm template: check before and after development

This project is built on the tCrm engine. The template is in
`/Users/tomko/programing/tCrm-templete`; its `CONSUMERS.md` row for this project records the
version we are on.

- **Before any feature work or engine change**, compare the template's `VERSION` with that row. If
  the template is newer, read the newer `CHANGELOG.md` sections and tell the user what is missing
  here before you start, so you don't rebuild something the template already has. Importing it is
  its own task (`tCrm template update: …` in `.tcon/tasks/`): update the existing one, don't widen
  the current task.
- **After adding or changing a core engine feature**, use the `tcrm-template-sync` skill.
- **After porting template changes**, update this project's row in `CONSUMERS.md`.

## UI rules (tCrm template 1.2.0)

- Use `SearchSelect` / `SearchMultiSelect` (`@erp/ui`) instead of a native `<select>` (same
  `<option>` children, `name`, `value`, `onChange`). A raw `<select>` needs a `native-select-ok`
  comment with the reason; `node scripts/verify-native-select.mjs` (CI + `pnpm preflight`) enforces it.
- Table colours: a status column uses `badgeTones` from a `*_TONES` map (danger = overdue/error,
  warning = at most 3 days left/attention, success = done/fine, info = in progress/open,
  neutral = closed/draft). Design tokens only. A dated list marks problem rows with `rowIssues`
  (deadlines: `apps/erp/src/lib/sorjelzesek.ts`).

## Overview pages

The main dashboard and every module overview follow one layout: template
`~/programing/tCrm-templete/docs/18-attekinto-oldalak.md` (from RecPlus). Read it before adding or
changing one. In short:

- Problems first: `AlertList`, then tiles sorted red → amber → blue → green (`lib/tone.ts`).
  Dashboard: one toned `Panel` per module, the most urgent module first.
- Every number links to the list behind it with that filter applied (`lib/szuro-url.ts`). If the
  list cannot filter by it, add the filter in the facade (`szamitottSzuro` for computed values)
  and test that the filtered total equals the number.
- Use the shared `KpiTile`, `Panel`, `AlertList`, `StackBar`; no local tile or card variants.
- Semantic colour tokens only.
