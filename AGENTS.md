# AGENTS.md

Mythallar: D&D 5e spellbook SPA. React 18, Vite 6, Tailwind 3, Vitest, lucide-react, Supabase (optional sync).

## Source of truth
- Live session state: `HANDOFF.md` (read at session start alongside `git status` and `git log -n 5`).
- Product scope: `docs/superpowers/specs/2026-10-25-dnd-spellbook-prd.md`
- Feature designs: `docs/superpowers/specs/`
- Implementation plans: `docs/superpowers/plans/`
- Workflow: superpowers skills (brainstorm, plan, TDD, verify).

## Commands (Windows PowerShell)
- Node may be missing from PATH: `$env:Path="C:\Program Files\nodejs;"+$env:Path`
- Test: `npm.cmd test -- --run`
- Build: `npm.cmd run build`
- PowerShell 5 has no `&&`. Use `;` or separate commands.

## Editing rules
- Use the edit/write tools for source changes. Never use PowerShell `-replace`, `.Replace()` or regex on JSX. Quote escaping (`''`) has corrupted `useState('')` before.
- Never run multiple parallel `edit` calls on the same file in one turn; combine into one `edit` or run sequentially so Vite's file watcher does not cache an intermediate state.
- Files use CRLF line endings.
- Write a failing test first, then the code. Leave the full suite green.

## UI conventions
- Destructive, confirm, or create actions use `src/hooks/useTwoClickConfirm.js`: first click arms, second click acts, resets after 3s. No popups, no inline expansion, no layout shift.
  - **Keep visible button text and icon identical when armed** (e.g. `Finish Copying` stays `Finish Copying`). Only change color/ring classes and `aria-label`/`title` (`Click again to ...`).
  - Armed delete: `text-red-500 bg-red-950/70 ring-1 ring-red-500/60`, `aria-label` `Click again to delete ...`
  - Armed confirm/create: `text-green-400 bg-green-950/70 ring-1 ring-green-400/70`, `aria-label` `Click again to ...`
- Toolbar and header buttons (header pills, Short/Long Rest, `p-1` icon buttons) use the shared `btn-hover` class (`src/index.css`): the background lightens on hover, with no ring or outline. No per-button `hover:text-*`. Idle state only; on and armed states keep their own styles. See the visual guidelines.
- `Label: x / y` counters (Prepared, Known, Attune, Mastery) use `src/components/Common/CountPill.jsx`. The pill is a tracker, not a button. Only the max number is clickable (`Change Max ...`); it turns into an inline input, with Auto beside it while a custom max is set. A pill body that toggles a mode (Attune) uses `onToggle`, kept separate from the max.
- Hooks can't run inside `.map()`. Extract a child component (see `CharacterDeleteButton`).
- Hooks go before any early `return`.
- Scroll containers that hold ringed/glowing items need padding on every side (`p-1`), or the ring gets clipped.
- **Accordion Panels & Visual Guidelines**: All panel sections across both panes (Character Sheet and right pane) must follow `docs/superpowers/specs/2026-10-31-visual-guidelines.md` and use `AccordionSection` (`src/components/Common/AccordionSection.jsx`): Title Case headers (e.g. `Combat Stats`), 14px `text-dnd-gold` Lucide icons with hover scale, 13px `ChevronDown` (`-rotate-90` when closed), and CSS grid row height transitions. Never duplicate outer card containers.
- **Minimal Nested Elements & Zero Outlines Rule (MANDATORY CONVENTION)**: Sub-accordions, child cards, nested blocks, inner inputs, buttons, filter toggles, and active pills inside main accordion panels must **NEVER** have outline borders or colored rings (`border`, `border-white/*`, `ring-1`, etc.), except for `useTwoClickConfirm` armed states and keyboard `focus:ring-*` indicators. Differentiate nested elements and active states solely using background contrast (e.g. `bg-dnd-card` on `bg-dnd-panel`), text/icon color, and soft shadows (`shadow-sm`). Never create "boxes-in-boxes" with borders or outlines. Keep UI minimal, flat, and borderless by default across all future development.
- **Subdivision Line Standard**: Whenever separating internal subsections or expanded detail blocks inside a modal, builder section, or card (matching the section dividers in `CharacterBuilderModal`), always use `border-t border-white/5` (paired with `pt-2 mt-2` inside cards). The major sections of `CharacterBuilderModal` are not divided by lines: each is its own container (`p-4 sm:p-5 rounded-2xl bg-dnd-card shadow-sm`). The modal has no outer shell: the header with the section pills, each section and the footer are separate cards over the backdrop, with the same left and right edges (the scroll area has no padding and no visible scrollbar).
- **Capitalization Hierarchy**: Accordion headers, dialog titles, inner card labels, stat badges, field labels, tracker text, and action buttons strictly use Title Case (e.g. `Combat Stats`, `Hit Points`, `Hit Dice`, `Death Saves`, `Max HP Buff`, `Base Max`, `Temp HP`, `Damage`, `Heal`, `Passive Perception`, `+ Add Condition`). Standard 5e initialisms (HP, AC, DEX, STR, CON, INT, WIS, CHA, ft) remain uppercase. Never use CSS `uppercase` or ALL-CAPS strings on card labels, tags, or buttons.
- **Character Initialization**: Storage defaults to empty profiles (`profiles: []`, `activeId: null`). When no character exists, the right pane displays an empty state with a "Create First Character" action prompting `CreateCharacterModal` (character name + 1st-level class). Designed for future extension into a full character builder.
- **Feature Origin Line**: every feature the app adds automatically starts its description with where it comes from on its own line (`Class Feature`, `Subclass Feature`, `Species Feature` for 2024, `Racial Feature` for 2014, `Background Feature`), then a blank line. Build such entries only with `buildFeatureEntry` (`src/utils/featureEntries.js`); it throws without a known origin. `featureEntries.test.js` runs every class, subclass and species in `public/data` through the builder and level up, so re-fetched data is checked too. A new kind of source needs a new key in `FEATURE_ORIGINS`. Hand-typed entries get no line.
- **Feature Autofill Data**: the Add Feature autofill (`src/utils/featuresCatalogue.js`) reads classes, species, backgrounds, feats and `public/data/feature-options.json` (invocations, metamagic, maneuvers, fighting styles, infusions, boons, blessings, charms). Refresh that file with `npm.cmd run update-feature-options`; the script lists anything it leaves out, and a new upstream kind needs a label in `scripts/featureOptionsData.mjs`. An option's description starts with its kind (`Eldritch Invocation`) the way other features start with their origin. A feat picked there opens the Add Feat form.
- **Books The Builder Data Reads**: `update-classes`, `update-species` and `update-backgrounds` read every book upstream except the ones in `scripts/sources.mjs` (`EXCLUDED_SOURCES`: World of Warcraft; playtest `UA*` books are skipped too), so a new book arrives by re-running them. In the builder, backgrounds from books other than the two Player's Handbooks are listed only after `Show More Books`. A book is 2024 rules when it was published on or after the 2024 Player's Handbook (dates from upstream `books.json`) or the record says `edition: "one"`. Class prints are fixed in `scripts/classSources.mjs` (2024 Artificer = Forge of the Artificer); for a 2024 class an older subclass is dropped when a 2024 book reprints the name. Species prints are chosen in `scripts/speciesSources.mjs`. After a re-fetch, check that existing ids did not change (saved characters keep class, species and background by name and id).
- **Companion Principle**: the app suggests, you confirm. Automate what the rules determine, keep every automatic value editable (overrides win), and leave choices to the player. See the PRD addendum.
- **Character Sheet Evolution**: Long-term plan expands the left pane (the spellbook view) into a full fillable character sheet. Keep left-pane state and component hierarchy flexible for this integration.

## Updating the Spell Catalogue
- Catalogue is static `public/data/spells.json`, generated from the 5etools mirror by `scripts/fetch-spells.mjs`. It never updates by itself. Homebrew spells live in localStorage (`dnd_homebrew_spells`) and are unaffected.
- Steps:
  1. `npm.cmd run update-spells`
  2. Read the report: `Added N, removed M` plus new ids. Removed ids abort the write (exit 1) because saved characters reference spells by `id` (slug of name, `{ id, prepared }`). Investigate (upstream rename or failed book fetch). Re-run only if transient. Use `-- --force` only after confirming the removals are intended.
  3. `npm.cmd test -- --run`, `npm.cmd run build`.
  4. Show the user the added/removed summary. Do not commit unless asked. Data-only change = PATCH bump.
- Ids are stable: the script reads the existing `spells.json` and reuses the id for each existing `name|source`. New spells never take an existing id (collisions get `-legacy` or `-<source>`). Do not change this logic; it would orphan or swap saved spells.
- Same-name spells from different books get `variantTag` (= source) in the JSON; Catalog and Spellbook cards render it as a badge next to Legacy. XPHB and legacy PHB keep their existing treatment.
- Extra non-5etools spells: do not scrape. Use homebrew import or a separate hand-maintained file that the script never overwrites.

## Versioning (SemVer: MAJOR.MINOR.PATCH)
- PATCH: bug fixes, visual tweaks. MINOR: new user-facing features. MAJOR: breaking changes to saved data or exports.
- **MANDATORY**: Whenever updating version to X.Y.Z:
  1. Update `package.json` (`npm.cmd version <version> --no-git-tag-version`).
  2. Update `src/version.js` (`export const APP_VERSION = 'X.Y.Z';`) so the top-left version badge in the UI and the Settings modal update immediately in code and hot-reload in Vite.
  3. Update `HANDOFF.md` release header.
- Release sequence:
  1. Version updated in `package.json` AND `src/version.js`.
  2. Test and build pass (`npm.cmd test -- --run`, `npm.cmd run build`).
  3. Stage the intended files explicitly (including `src/version.js`, `package.json`, `HANDOFF.md`). Never use `git add -A`.
  4. `git commit -m "release: vX.Y.Z - summary [skip ci]"`, `git tag vX.Y.Z`, `git push origin master --tags` (omit `[skip ci]` or trigger deployment only when ready to ship).
- Never move or force-push a published tag. If something is wrong, ship the next patch.

## Deployment & Handoff
- Live deployment: Vercel (`https://mythallar.vercel.app/`). Single-page app routing handled by `vercel.json`.
- Commit locally as often as needed. Push to `master` for releases or cross-machine handoffs.
- Always include `[skip ci] [skip netlify]` (or `[skip vercel]` / `[skip ci]`) in commit messages when pushing routine commits or switching machines to avoid burning Vercel build minutes and Netlify credits. Only push without skip flags when deploying production releases.
- When user says **"wrap up for handoff"** (or before any commit/push):
  1. Update `HANDOFF.md` (~25 lines max: current state, next up, open questions; do not duplicate `git log`).
  2. Stage intended files explicitly (including `HANDOFF.md`). Never use `git add -A`.
  3. `git commit -m "... [skip ci] [skip netlify]"` and `git push origin master`.
