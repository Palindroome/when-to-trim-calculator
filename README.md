# Kiedy trymować? (When to trim?)

A calculator for potters. It estimates when a freshly thrown piece is dry enough for the stage you choose: attaching handles, trimming or carving. It also suggests how to cover the piece (open, loosely bagged, damp room, fully bagged, box) so that it hits the date you want. Each saved piece you rate ("too wet / just right / too dry") calibrates the model to your studio. The data stays in your browser's localStorage.

Built with Vite and strict TypeScript, with no framework. The one runtime dependency is [Cally](https://github.com/WickyNilliams/cally) (MIT, web components), the calendar behind the day buttons in "Termin"; it follows the page language through its `locale` and the design tokens through its CSS parts. The original single-file prototype is in git history, in the `reference` folder at commit `f4ac746`.

Licensed under the MIT licence (see [LICENSE](LICENSE)). The bundled Inter font has its own OFL licence (`public/fonts/`).

## Commands

```bash
npm ci                    # install
npm run dev               # dev server with hot reload
npm run build             # typecheck + production build into dist/
npm run preview           # serve dist/
npm run typecheck         # tsc, strict
npm run lint              # Biome lint rules and import order (lint:fix applies the fixes)
npm run format:check      # Biome formatter check (format rewrites the files)
npm test                  # unit tests (Vitest), pure logic only
npm run test:e2e          # Playwright e2e against the production build
npm run validate          # lint, format check, typecheck, unit tests, build
```

Biome is configured in `biome.json`. Besides the recommended rules, it rejects UI, i18n and storage imports and `document`/`window`/`localStorage`/`fetch` in `src/domain`. The CSS is linted but not reformatted. Reformat commits are listed in `.git-blame-ignore-revs`.

The first Playwright run needs a browser: `npx playwright install chromium`. On Linux it also needs the system libraries: `sudo npx playwright install-deps chromium`.

The build uses `base: './'`, so `dist/` works from any sub-path, for example GitHub Pages at `/when-to-trim-calculator/`. The Pages workflow runs `npm ci && npm run build` and deploys `dist/`, but only after the CI workflow has passed on `main`.

### Continuous integration

`.github/workflows/ci.yml` runs on every pull request and on pushes to `main`: lint (with the format check), typecheck, unit, e2e (Chromium, with `playwright-report/` uploaded on failure), build, and shellcheck for `scripts/agent/`. The `ci-result` job fails unless all of them passed, so it is the one check to require in branch protection. Dependabot (`.github/dependabot.yml`) opens weekly update PRs for npm and for the SHA-pinned actions.

### Visual regression check (optional)

Screenshots are compared with an earlier run of the build.

```bash
VISUAL=1 npx playwright test tests/e2e/visual.spec.ts --update-snapshots  # baseline from the build, before a change
VISUAL=1 npx playwright test tests/e2e/visual.spec.ts                     # compare after the change (VISUAL_STRICT=1: pixel-exact)
```

Each state is captured in the light and the dark colour scheme (`light-…png`, `dark-…png`). Baselines go to `tests/e2e/__screenshots__/`. That folder is git-ignored because the images depend on the machine.

## Structure

```
index.html            page skeleton (colour-scheme metas, inline script applying a stored theme before first paint, font preload, <main>, <footer>); everything else is rendered by src/
public/fonts/         self-hosted Inter variable font (Latin subset) and its OFL licence
src/
  main.ts             composition root: picks language, params, storage, conditions source, models; imports the stylesheets in cascade order
  styles/
    tokens.css        design tokens (one :root block: type, space, radii, colour roles, shadows; dark values as --d-*) and the two dark blocks
    base.css          font, reset, page background, utilities (.vh, .hide, .muted)
    layout.css        page layout and cards, including the two-column desktop grid
    *.css             one partial per component: header, form, datetime, covers, buttons, result, pieces, explainer, footer, wizard, welcome, cards
  domain/             pure logic, no DOM; unit-tested
    types.ts          ids (ShapeId, ClayId, ...), Piece, Conditions, Plan
    covers.ts         CoverId, CoverDefinition (factor, airflow, environment, planner gate), coverById,
                      withCustomCovers (user-defined covers ordered among the built-ins), CoverPresetId
    params.ts         ModelParams + DEFAULT_PARAMS: every model constant in one typed object, including the built-in covers
    piece.ts          derivePiece: area, slowness, target loss / working window (pieceBreakdown: with every intermediate)
    physics.ts        psat, climate (VPD), airFactor, RateModel interface, physicalRateModel
    simulate.ts       time-stepping simulation of a covering plan
    planner.ts        planDrying: single / two-phase plans, warnings, alternatives; optional allow-list of covers and latest cover change
    explain.ts        explainCalculation: the numbers behind a recommendation, step by step (CalculationTrace)
    calibration.ts    Calibrator interface, geometricMeanCalibrator, feedbackToSample
    weight.ts         weight check (loss vs. window, time remaining)
    tips.ts           which practical tips apply
    conditions.ts     ConditionsSource interface
    weather.ts        forecastConditions: hourly forecast → day / night temperature and humidity for the form
  weather/            the only network code: WeatherProvider interface, WeatherError, Open-Meteo implementation
  i18n/
    pl.ts             Polish catalog: the source of truth; exports the `Messages` type
    en.ts             English catalog
    format.ts         locale-aware formatter (durations, dates, decimals)
    index.ts          locale registry, getMessages(), resolveLocale() (initial language)
  storage/
    pieces.ts         StoredPiece (v1 format), PieceRepository, LocalStoragePieceRepository
    covers.ts         StoredCover, CoverRepository, LocalStorageCoverRepository: the user's own covers (own key, `kiedy-trymowac-covers`)
    preferences.ts    chosen UI language (`kiedy-trymowac-lang`), theme (`kiedy-trymowac-theme`) and weather place (`kiedy-trymowac-weather-place`)
    wizard.ts         WizardStore: whether the first-run wizard was finished or skipped (own key, `kiedy-trymowac-wizard`)
    activity.ts       ActivityStore: time of the last interaction, for the welcome screen (own key, `kiedy-trymowac-last-active`)
    session.ts        SessionStore: this tab's page state (screen, form, wizard step, scroll), restored by a reload within the idle window (sessionStorage, `kiedy-trymowac-session`)
  ui/
    app.ts            state (saved pieces, the plan to save, the language), compute() and the composition of the features
    context.ts        AppDeps (what startApp gets) and AppContext (what the features get from the app)
    shell.ts          the page's sections in order, each from its feature
    form.ts           reads inputs (including the day + 24 h time pickers of "Termin"); formConditionsSource;
                      NUMBER_FIELDS, the input rules that flag out-of-range numbers inline and the step
                      sizes the steppers keep within those rules (stepNumber)
    stepper.ts        numberField: a numeric input with its unit, up/down buttons and inline message;
                      mountSteppers wires the buttons and arrow keys
    form-state.ts     captures and restores the form around a language switch and a reload
    render.ts         View, and the cover and plan wording several features share
    calibration.ts    perCoverCalibration: the calibration of every cover, for the bars and the calibration table
    footer.ts         site footer: author's profile links with inline SVG icons
    icons.ts          icon(name) and coverIcon(cover): the decorative stroke icons (headings, result, controls); covers without one get a neutral icon;
                      CUSTOM_COVER_ICONS, the icons a user-defined cover can pick
    motion.ts         every UI animation (WAAPI with a spring as CSS linear(), counting numbers); nothing under reduced motion
    numbers.ts        counting numbers in the result: their markup, per-frame wording and when they snap
    dom.ts            byId, esc, options, closest (event delegation)
    features/         one folder per feature; each keeps its markup next to its wiring and exports mount(root, ctx)
      header/         heading (a link back to the welcome screen), language switch, theme switch
      piece/          section 1 "Praca"
      conditions/     section 2 "Warunki", night switch, optional fill from the weather forecast (map dialog, lazy Leaflet chunk)
      custom-covers/  "Moje opatulenia", a folded card between section 5 and the explainer: add, edit and remove the user's own covers;
                      a "Moje opatulenia (N)" button beside the section 3 cover filter opens it (not offered in the wizard)
      datetime/       section 3 day + time pickers: calendar dialog (Cally), quick choices
      covers/         section 3 cover filter (built-in and user-defined covers as pills) and "how long can you stay"
      result/         recommendation, comparison bars, alternatives, tips, save button
      weight/         section 4 weight check
      pieces/         section 5: saved pieces, feedback, calibration table
      explainer/      "Jak to liczy – krok po kroku": the calculation as numbered steps with the live numbers, each explained on hover, focus or tap (labels in `explainer.labels`)
      wizard/         first-run wizard: shows the [data-step] sections (1-3) one at a time, then the whole page
      cards/          sections 1-3 collapse to one-line summaries that open on click (collapsed after the wizard)
      welcome/        welcome screen on the first visit and after `idleResetMs` (AppDeps, default 1 h) without interaction
tests/
  unit/               Vitest unit tests, laid out like src/ (domain, i18n, storage, ui, weather)
  e2e/                Playwright suite (runs against the production build), golden.json
scripts/agent/        helper scripts for the agent workflow (issue, worktree, checks, viewport, hygiene, labels); see CLAUDE.md
```

Dependencies point one way: `ui → domain, i18n, storage`. `domain` never imports UI, DOM, i18n or storage code.

## Extension points

- **New language.**
  1. Copy `src/i18n/en.ts` to e.g. `de.ts` and translate it.
  2. Type it as `const de: Messages = {...}`. The compiler then reports any missing key.
  3. Register it in `LOCALES` in `src/i18n/index.ts`, and add its endonym to `language.names` in every catalog.

  The `PL | EN` switch in the page header gets one button per registered locale (turn it into a select once there are more than about three). Switching re-renders the page without a reload and keeps the form, the saved pieces and the calibration. The choice is stored under its own localStorage key, `kiedy-trymowac-lang`; `kiedy-trymowac-v1` is not touched.

  The initial language comes from `resolveLocale()`, called in `main.ts`: a stored choice, then Polish when saved pieces already exist, then the first browser language (`navigator.languages`, primary subtag) that is registered, otherwise `DEFAULT_LOCALE` (Polish). Only a click on the switch stores a choice.

  Weekday and month names, decimal separator, duration wording and the date-time pattern live in the `format` section of the catalog.

  Text that depends on the target stage (the "Termin" legend and summary, the deadline error, the thick-base tip, the weight-check verdicts, the empty piece list and the feedback prompt) is a `Record<StageId, …>` in the catalog, so a new stage or language must word each one.

  Saved pieces store their plan sentence (`label`) in the language that was active at save time. The piece list re-renders it from `plan` in the current language and falls back to `label` for unexpected plan shapes.
- **Colour schemes.** Components use only the colour-role tokens in `src/styles/tokens.css`. Dark mode overrides those same tokens with the `--d-*` values, either when the system prefers dark (`prefers-color-scheme`) or when `data-theme="dark"` is set on `<html>`; `data-theme="light"` forces the light values. The `System | Light | Dark` switch next to the language switch sets that attribute and stores `light` / `dark` under `kiedy-trymowac-theme` (System removes the key). A new component that uses the tokens works in both schemes without extra CSS; a new colour role needs a light value and a `--d-*` value assigned in both dark blocks.
- **UI sections.** A page section is a folder in `src/ui/features/` that exports its markup and `mount(root, ctx)`. `mount` runs on every freshly rendered shell (first render and each language switch) and adds one delegated listener on the section; content re-rendered inside the section needs no new listeners. To add one, put its markup in `renderShell` (`ui/shell.ts`), its `mount` in `FEATURES` (`ui/app.ts`), and its styles in a partial in `src/styles/`, imported from `main.ts` at its place in the cascade.
- **Fitted parameters.** Every coefficient is in `ModelParams` (`src/domain/params.ts`): evaporation coefficient, cover definitions, shape/clay/surface factors, wetness/stage offsets, window bounds, planner and tip thresholds. Pass a different object to `startApp`.
- **Covers.** Each covering method is one `CoverDefinition` (`domain/covers.ts`) in `ModelParams.covers`: its drying factor, how airflow reaches the piece (`full` / `damped` / `none`), which conditions apply (`room` with night mode, or `dampRoom`) and an optional planner gate. The list order is the display order (bars, weight-check select, calibration table, cover filter) and the planner's preference order: the first cover is preferred as the first phase of two-phase plans, and the first / last are the fallbacks when even they are too slow / too fast. The app passes this catalog to the planner (`DryingContext.covers`), the tips and the UI; nothing else names a cover. Built-in labels and plan phrases are looked up by id in `covers.label` / `covers.phrase` of the i18n catalog through `coverLabel` / `coverPhrase` in `ui/render.ts`.

  **User-defined covers** ("Moje opatulenia") are `CoverDefinition`s too: id `custom:<time in base 36>`, `environment: 'room'`, no gate, and a `factor` / `airflow` either from a preset in `ModelParams.coverPresets` (labels in `covers.custom.presets`) or typed as a percentage of open-air speed. The app keeps them in a `CoverRepository` (`AppDeps.coverRepository`) and builds the catalog with `withCustomCovers(params.covers, customs)`: each is inserted after the last studio built-in at least as fast, so the list still reads from fastest to slowest; with none, the catalog is exactly `params.covers`. In the UI a catalog entry is a `CatalogCover` (`ui/render.ts`), which adds the user's `name` and `icon` (from `CUSTOM_COVER_ICONS` in `ui/icons.ts`); `coverLabel` returns the name and `coverPhrase` the `covers.customPhrase` template. Names are user text, so every place that renders a label or a plan sentence escapes it. Calibration is per cover id, so feedback corrects a custom cover like a built-in one; editing keeps the id (and the samples), removing a cover leaves its samples without effect.
- **Trained models.** There are two seams:
  - `RateModel` (`domain/physics.ts`) predicts grams per hour: `rate(cover: CoverDefinition, timeMs, piece, conditions, multipliers)`. It receives the cover's definition, so a trained model can key on `cover.id` or use its properties. Replace `physicalRateModel` to change the drying physics itself.
  - `Calibrator` / `CalibratorFactory` (`domain/calibration.ts`) turns feedback samples into per-cover time multipliers (`estimate`, `multipliers`, `learn`). Replace `geometricMeanCalibrator` to plug in a learned correction.
- **Training data.** Each rated piece already stores start time, mass, target loss, the plan, predicted vs. actual hours, the calibration used and the feedback. It does not store the piece inputs (shape, walls, clay, ...) or the conditions. Adding them would change the stored format, so it was deliberately left out. To collect them:
  1. Add optional fields, e.g. `input` and `conditions`, to `StoredPiece`. Older readers ignore unknown fields, and older records simply lack them.
  2. Fill them in `save` (`ui/features/pieces/pieces.ts`).
  3. Keep the key `kiedy-trymowac-v1`, or introduce a v2 repository that migrates from v1.
- **Sensors.** Implement `ConditionsSource` (`domain/conditions.ts`): `read()` returns `Conditions`, and the optional `subscribe(onChange)` triggers a recalculation. `formConditionsSource` in `ui/form.ts` is the current implementation. A sensor source can wrap it and override, for example, `temp` and `rh`.
- **Weather forecast.** The "Pobierz z prognozy pogody" button in "Warunki" exists only when `startApp` gets `AppDeps.weather`, a `WeatherProvider` (`src/weather/provider.ts`: `forecast(lat, lon)`, `searchPlace(name, language)`); `main.ts` passes `openMeteoProvider()`. Nothing is requested before the click. The click opens a map dialog (`conditions/map-picker.ts`, Leaflet with OpenStreetMap tiles; loaded with `import()`, so Leaflet is a separate chunk and no tile is requested before the click). The user places the pin by clicking, dragging or the "pin at the centre" button; the browser location, when allowed, only centres the map and places the pin, and a town search only pans the map. Only the confirmed point is sent to `forecast`, rounded to 0.1°, and stored under `kiedy-trymowac-weather-place`. The tile URL and attribution are the `TILES` constant in `map-picker.ts`. `forecastConditions` (`domain/weather.ts`) averages the next `ModelParams.forecastHours` (12) hours: night hours (`params.night`) go to the night fields while night mode is on, every hour goes to the day fields while it is off. A field group with no hours in the window keeps its values, and the hint says so. The values are written into the form as raw outdoor values, so `formConditionsSource` keeps reading them. Another forecast service is another `WeatherProvider`.
- **Motion.** Animations are subtle (120–320 ms, springs without overshoot) and only make changes easier to follow. Only `src/ui/motion.ts` animates; features call its helpers (`captureRects`/`playFrom` around a re-render, `animateNumbers`, `captureSlides`/`slideNumbers` around a re-render (changed digits roll to their new value), `enter`/`exit`, `reveal`, `stagger`, `toggleHeight`, `slideIndicator`, `viewTransition`). Durations and easings are tokens in `tokens.css`; the JS spring is `SPRING` in `motion.ts`. Under `prefers-reduced-motion: reduce` nothing moves, and the settled page is always identical to the reduced-motion one. The e2e suite runs with reduced motion (`playwright.config.ts`); `tests/e2e/motion.spec.ts` turns it off and waits on `window.__motionIdle()`.
- **Storage.** `PieceRepository` hides localStorage. The localStorage implementation keeps the prototype's v1 format byte-for-byte, so existing data keeps working. Saved pieces store custom cover ids in `plan[].w` and `dom` as they are, and their sentence in `label`, so a piece still reads correctly after its cover is renamed or removed. They also store the optional `stage` they were planned for, which words their feedback prompt; older records without it read as `'trim'` (`pieceStage`). The user's own covers live under a separate key, `kiedy-trymowac-covers` (`{"covers": StoredCover[]}`, `storage/covers.ts`), so the two repositories never write the same key; a missing or unreadable key means no custom covers, and unusable entries are skipped on load.
