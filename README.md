<p align="center">
  <img src="docs/branding/app-icon.png" width="128" height="128" alt="ER Diagram Studio app icon: a snow leopard resting on a tree branch on a navy dotted tile">
</p>

<h1 align="center">ER Diagram Studio</h1>

<p align="center">
  A free-form entity–relationship diagram editor for the desktop and the browser. Build conceptual
  ER diagrams with Chen shapes, Crow's Foot cardinalities and UML class boxes — all on one canvas —
  then check the model, read it as a logical schema, and export MySQL DDL.
</p>

<p align="center">
  <a href="https://github.com/AbhishekAmarvalli/er-diagram-editor/releases/latest/download/ER-Diagram-Studio-Windows-Setup.exe">
    <img alt="Download for Windows" src="https://img.shields.io/badge/%E2%AC%87%20Download-Windows%20installer-0d9488?style=for-the-badge&logo=windows&logoColor=white">
  </a>
  <a href="https://github.com/AbhishekAmarvalli/er-diagram-editor/releases/latest/download/ER-Diagram-Studio-macOS.dmg">
    <img alt="Download for macOS" src="https://img.shields.io/badge/%E2%AC%87%20Download-macOS-1d4ed8?style=for-the-badge&logo=apple&logoColor=white">
  </a>
  <a href="https://github.com/AbhishekAmarvalli/er-diagram-editor/releases/latest/download/ER-Diagram-Studio-Linux.AppImage">
    <img alt="Download for Linux" src="https://img.shields.io/badge/%E2%AC%87%20Download-Linux-d97706?style=for-the-badge&logo=linux&logoColor=white">
  </a>
</p>

<p align="center">
  <sub>Free · no account · latest release · portable builds and older versions below</sub>
</p>

<p align="center">
  Built with React 19, TypeScript, Vite, <code>@xyflow/react</code> and Zustand, packaged with Tauri 2
  for Windows, macOS and Linux.
</p>

<p align="center">
  <a href="https://github.com/AbhishekAmarvalli/er-diagram-editor/releases/latest"><img alt="latest release" src="https://img.shields.io/github/v/release/AbhishekAmarvalli/er-diagram-editor?color=0d9488"></a>
  <a href="https://github.com/AbhishekAmarvalli/er-diagram-editor/actions/workflows/ci.yml"><img alt="CI" src="https://github.com/AbhishekAmarvalli/er-diagram-editor/actions/workflows/ci.yml/badge.svg"></a>
  <img alt="stack" src="https://img.shields.io/badge/stack-React%2019%20%2B%20React%20Flow%2012%20%2B%20Tauri%202-5b5bd6">
  <img alt="license" src="https://img.shields.io/badge/license-MIT-1b1b22">
</p>

## Download

**Latest release:** [v1.2.0](https://github.com/AbhishekAmarvalli/er-diagram-editor/releases/latest). Direct installers, always pointing at the newest build:

| Platform | Installer | Portable build |
| --- | --- | --- |
| **Windows** | [Setup `.exe`](https://github.com/AbhishekAmarvalli/er-diagram-editor/releases/latest/download/ER-Diagram-Studio-Windows-Setup.exe) | [Portable `.zip`](https://github.com/AbhishekAmarvalli/er-diagram-editor/releases/latest/download/ER-Diagram-Studio-Windows-Portable.zip) |
| **macOS** | [Universal `.dmg`](https://github.com/AbhishekAmarvalli/er-diagram-editor/releases/latest/download/ER-Diagram-Studio-macOS.dmg) | [Universal `.app.zip`](https://github.com/AbhishekAmarvalli/er-diagram-editor/releases/latest/download/ER-Diagram-Studio-macOS.zip) |
| **Linux** | [`.deb` package](https://github.com/AbhishekAmarvalli/er-diagram-editor/releases/latest/download/ER-Diagram-Studio-Linux.deb) | [`.AppImage`](https://github.com/AbhishekAmarvalli/er-diagram-editor/releases/latest/download/ER-Diagram-Studio-Linux.AppImage) |

Every link resolves to the newest release, so it keeps working after the next version. Older builds
are on the [releases page](https://github.com/AbhishekAmarvalli/er-diagram-editor/releases).

### “Unknown publisher” on Windows

The builds are unsigned, so Windows SmartScreen shows a blue **“Windows protected your PC”** box the
first time the installer runs. That warning is about the missing code-signing certificate, not about
the app contents. To install:

1. Click **More info**.
2. Click **Run anyway**.
3. Finish the installer and launch **ER Diagram Studio**.

You can skip the installer completely by using the **portable `.zip`**: extract it anywhere and run
`ER Diagram Studio.exe` — no install, no UAC prompt, and settings still live in your user profile.

A trusted certificate (EV code signing) is the only way to remove the prompt entirely, and it costs
money every year. Free options such as the SignPath Foundation certificate require an approved
open-source application, so they are not wired into this release yet. Every artifact is built by the
public GitHub Actions workflow in `.github/workflows/release.yml`, so you can inspect exactly what
went into the binary.

On macOS the first launch is blocked by Gatekeeper instead: right-click the app → **Open** → **Open**.
On Linux, `chmod +x` the AppImage and run it.

## What's new in 1.2.0

- **Cleaner interface** — the sidebar is now only the ER shape palette. File actions live in a
  **File** menu and analysis tools in a **Tools** menu, both in the top toolbar.
- **Drag and drop works in the desktop app** — the native drag handler that swallowed HTML5 drops is
  disabled, so shapes can be dragged from the palette onto the canvas again.
- **New logo** — a snow leopard resting on a branch, drawn on a navy dotted tile, used for the
  toolbar, window title bar, favicon and every platform icon.
- **Diagram checks** — a validation pass that reports missing keys, dangling attributes, duplicate
  columns, bad foreign-key targets and unmapped inheritance, and states exactly what is *not* checked.
- **Logical schema view** — a read-only relational preview with tables, primary keys and foreign-key
  badges, derived from the same model as the MySQL export.
- **Search** — `Ctrl/Cmd + K` finds elements and connectors by name and focuses them on the canvas.
- **SQL import** — paste MySQL `CREATE TABLE` DDL and turn it into a project, with a report of what was
  imported and what was skipped.
- **Auto layout and image export** — tidy the diagram in one click and save it as PNG or SVG.
- **Sharper MySQL export** — explicit `table.column` foreign-key targets, per-column types,
  `NOT NULL` / `AUTO_INCREMENT`, and a safe-by-default script without `DROP TABLE`.

## Screenshots

![ER Diagram Studio editor in the light theme, showing a Customer / Order / Product diagram](docs/screenshots/editor-light.png)

| Dark theme | Inspector on click |
| --- | --- |
| ![The same diagram in the dark theme](docs/screenshots/editor-dark.png) | ![Inspector editing the Customer entity](docs/screenshots/inspector.png) |

| Foreign-key attribute | Diagram checks |
| --- | --- |
| ![Inspector editing a foreign-key attribute with an explicit reference](docs/screenshots/inspector-fk.png) | ![Validation dialog listing warnings](docs/screenshots/validation.png) |

| Export MySQL | Logical schema |
| --- | --- |
| ![Generated MySQL schema preview](docs/screenshots/mysql-export.png) | ![Logical schema with tables, keys and foreign keys](docs/screenshots/logical.png) |

| Search | Import SQL |
| --- | --- |
| ![Find element dialog](docs/screenshots/search.png) | ![SQL import with a parsed schema report](docs/screenshots/sql-import.png) |

| Auto layout | Projects and recent files |
| --- | --- |
| ![The diagram after auto layout](docs/screenshots/layout.png) | ![Projects dialog with recent files](docs/screenshots/projects.png) |

## Run from source

```bash
cd er-diagram-editor
npm install
npm run dev            # browser at http://localhost:5173
npm run build          # type-check + production bundle in dist/
npm test               # unit tests (Vitest)
npm run desktop:dev    # native window via Tauri (needs Rust)
npm run desktop:build  # native installers for the current OS
npm run icons          # regenerate every icon from docs/branding/app-icon.png
```

## Tests

```bash
npm test          # 38 unit tests, no browser or database needed
```

The suite covers the parts where a mistake becomes wrong SQL or a lost diagram:

- `src/utils/__tests__/cardinality.test.ts` — notation (`1`, `N`, `0..N`) and crow's-foot
  markers map to the same cardinality, and typed text wins over the drawn marker
- `src/utils/__tests__/mysql.test.ts` — table names, primary keys, declared foreign keys,
  surrogate keys, junction tables for M:N, identifier quoting, and the guarantee that no
  `DROP TABLE` is emitted unless you ask for it
- `src/utils/__tests__/sqlImport.test.ts` — `CREATE TABLE` import, foreign-key edges, a full
  import → export round trip, and malformed SQL
- `src/utils/__tests__/document.test.ts` — save/load round trip, duplicate ids, dangling
  edges dropped, unknown shapes kept as a safe default
- `src/utils/__tests__/validate.test.ts` — issue counts, unnamed entities, invalid column
  types, and every issue pointing at a node or edge that exists

CI (`.github/workflows/ci.yml`) runs `npm ci`, the tests, and the type-checked production
build on every push and pull request.

## Interface

The toolbar holds everything global, left to right:

- the **logo** and the live element/connector/save status;
- the **project chip** — opens the projects panel with recent files, rename, duplicate and delete;
- the **File** menu — new diagram, new project, open JSON, recent projects, save, save as, export
  (JSON / MySQL / PNG / SVG), close window;
- the **Tools** menu — check diagram, logical schema, find element, auto layout, import SQL;
- **Save**, **Undo** / **Redo**, **Fit** and the light/dark **theme** toggle.

The left sidebar is the shape palette only, grouped into Entities, Relationships, Attributes and
Other (notes). There are no tool buttons or long hint paragraphs in it.

## Elements

The palette can place every common ER element. All shapes are free-form, so a single diagram can
mix notations.

- **Entities** – entity, weak entity (double border), associative entity, UML class box with
  attribute and method compartments.
- **Relationships** – relationship diamond, weak relationship (double diamond), ISA triangle.
- **Attributes** – plain, key (underlined), foreign key (dashed underline), multivalued (double
  ellipse), derived (dashed ellipse), composite.
- **Annotations** – sticky notes.

Connectors support eight end symbols: none, arrow, hollow triangle, diamond, and Crow's Foot
`one`, `many`, `zero or one`, `zero or many`. Each end can also carry a cardinality label
(`1`, `N`, `M`, `0..1`, `0..N`).

### Adding elements

**Drag** a palette card onto the canvas and drop it where you want it, or **click** a card to place
the shape in the middle of the current view. Both actions are undoable.

The desktop build runs on WebView2, whose native file-drop handler used to intercept HTML drag
events. `dragDropEnabled: false` in `src-tauri/tauri.conf.json` turns that off, so palette drags
reach the web canvas. The browser build was never affected.

## Connecting

1. Hover any element to reveal its four connection dots.
2. **Click** a dot — it stays highlighted.
3. **Click** a dot on another element to create the connector.

The dots have a 26 px invisible hit area around a 12 px visible dot, so they are easy to hit.
Dragging from a dot to another dot still works, and the connector snaps to dots within 40 px.

Select a connector to edit its label, end symbols, cardinality labels and dashed style in the
inspector. The inspector opens when you **left-click** an element or connector and closes when you
click empty canvas. Select an element to change its shape, label, stroke color and (for class boxes)
its attributes and methods.

### Attributes and keys

Each attribute card can carry a SQL column type, a `NOT NULL` flag and `AUTO_INCREMENT`. Mark a
foreign-key attribute and give it an explicit target such as `order.order_id` (a datalist suggests
the tables and columns on the canvas). Without an explicit target the exporter guesses from the
column name and says so in the notes.

## Tools

### Check diagram

Runs a structural review of the model. Errors are things that will break the SQL (an entity with no
name, two entities that collapse to the same table name, a foreign key pointing at a table that does
not exist). Warnings cover missing primary keys, weak entities without an identifying relationship,
duplicate column names, unconnected or shared attributes, invalid types, relationships without
cardinality, and ISA shapes. Info entries explain recursive relationships and guessed foreign keys.

The dialog also lists **what is checked** and **what is not checked**, so the clean result is never
mistaken for a complete SQL review. Selecting an issue focuses the elements involved.

### Logical schema

A read-only relational view of the same model: one card per table with its columns, primary-key and
foreign-key badges, plus the junction tables created for many-to-many relationships. It is a good
place to confirm what the exporter is about to generate before copying any SQL.

### Find element

`Ctrl/Cmd + K` opens a search over element and connector labels. Results update as you type, and
choosing one selects the item and brings it into view.

### Auto layout

Arranges the diagram left-to-right by relationship depth (attributes below their owner), then fits
the result in the viewport. Layout only changes positions — it is one undo step and never adds or
removes elements.

### Import SQL

Paste MySQL `CREATE TABLE` statements (including `ALTER TABLE … ADD CONSTRAINT` foreign keys) and
analyze them before importing. The report shows table, column and foreign-key counts plus warnings
for anything the importer cannot represent. Data statements, views, procedures, partitioning details
and unrecognized constructs are counted in the report rather than dropped silently. Import always
creates a **new project**, so the open diagram is never overwritten.

### Export images

`File → Export PNG` and `File → Export SVG` render the whole diagram, not just the visible viewport.
PNG is rasterized at 2× for crisp text; SVG stays editable.

## Projects, saving and recent files

Each diagram is a project stored locally on your device.

- **Auto-save** – a project is written 350 ms after the last change; the toolbar shows `Saved HH:MM`.
- **Save now** – the Save button, `Ctrl/Cmd + S`, or `File → Save` flushes the pending write.
- **Projects panel** – click the project name in the toolbar to open the recent files list. Projects
  are sorted by last edit and can be searched.
- **New / open / rename / duplicate / delete** – from the projects panel or the File menu. Deleting
  the open project switches to the next most recent one; deleting the last project starts a fresh
  blank file.
- **Save as** – copies the current diagram into a new project and switches to it.
- **Import** – a JSON file is loaded as a new project, so imports never overwrite your current work.
- Project documents live in `localStorage` under `er-project-v1:<id>` with `er-projects-index-v1`
  and `er-active-project-v1`; a v1 single document is migrated automatically on first launch.

## Export MySQL

**File → Export MySQL…** builds a MySQL schema from the canvas and shows it in a preview dialog with
copy and download actions:

- entities, weak entities, associative entities and UML classes become tables;
- connected attributes become columns, with `name : TYPE` syntax supported (for example
  `email : VARCHAR(120)`) and type inference when no type is given;
- key attributes become the primary key; foreign-key attributes become `FOREIGN KEY` constraints,
  using an explicit `table.column` reference when present;
- a 1:N relationship adds a foreign key to the "many" side, M:N and n-ary relationships become
  junction tables, relationship attributes go to the table that owns the key;
- multivalued attributes get their own table, derived attributes are documented but not stored;
- empty tables get a surrogate `id` primary key, and ISA/generalizations are reported as notes;
- the dialog lists tables, foreign keys, notes and assumptions before you copy anything.

**Safe by default.** The generated script only contains `CREATE TABLE` statements. `DROP TABLE`
lines appear only when you tick **Drop existing tables first (destructive)**. Names that collide
after SQL identifier cleanup get a numeric suffix, and duplicate column names are merged with a note.

## Editing

- **Undo / redo** – 100-step snapshot history.
- **Autosave** – every project is saved to `localStorage` shortly after the last change and
  restored on reload, including the viewport.
- **Import / export** – diagrams are plain JSON; MySQL schemas export as `.sql`; images as PNG/SVG.
- **Helper lines** – dragging snaps element edges and centers to nearby elements.
- **Multi-select** – shift-click or box-select, then duplicate or delete from the bar at the bottom.
- **Light / dark theme** – persisted as `er-theme`.
- Everything runs locally; there is no backend and nothing is uploaded.

## Keyboard shortcuts

| Shortcut | Action |
| --- | --- |
| `Ctrl/Cmd + K` | Find element |
| `Ctrl/Cmd + S` | Save now |
| `Ctrl/Cmd + Z` | Undo |
| `Ctrl/Cmd + Shift + Z`, `Ctrl/Cmd + Y` | Redo |
| `Ctrl/Cmd + D` | Duplicate selection |
| `Ctrl/Cmd + C` / `Ctrl/Cmd + V` | Copy / paste elements |
| `Delete` / `Backspace` | Delete selection |
| `Shift + drag` | Box-select |

## Document schema

```json
{
  "version": 2,
  "nodes": [
    {
      "id": "node-…",
      "type": "erNode",
      "position": { "x": 120, "y": 240 },
      "data": { "shape": "entity", "label": "Customer" }
    },
    {
      "id": "node-…",
      "type": "erNode",
      "position": { "x": 650, "y": 150 },
      "data": {
        "shape": "class",
        "label": "User",
        "attributes": "id : INTEGER\nemail : TEXT",
        "methods": "save()"
      }
    },
    {
      "id": "node-…",
      "type": "erNode",
      "position": { "x": 650, "y": 420 },
      "data": {
        "shape": "foreignKeyAttribute",
        "label": "customer_id",
        "columnType": "BIGINT",
        "references": "customer.customer_id",
        "notNull": true
      }
    }
  ],
  "edges": [
    {
      "id": "edge-…",
      "source": "node-…",
      "target": "node-…",
      "sourceHandle": "right",
      "targetHandle": "left",
      "type": "erEdge",
      "data": {
        "label": "places",
        "sourceCardinality": "1",
        "targetCardinality": "N",
        "sourceEnd": "crowfootOne",
        "targetEnd": "crowfootMany",
        "dashed": false
      }
    }
  ],
  "viewport": { "x": 0, "y": 0, "zoom": 1 }
}
```

`shape` is one of `entity`, `weakEntity`, `associativeEntity`, `relationship`,
`weakRelationship`, `attribute`, `keyAttribute`, `foreignKeyAttribute`, `multivaluedAttribute`,
`derivedAttribute`, `compositeAttribute`, `isa`, `note`, `class`. Handles are `top`, `right`,
`bottom`, `left`. `columnType`, `references`, `notNull` and `autoIncrement` are optional.

## Limitations

- **Inheritance is not mapped.** ISA shapes are validated and noted in the export, but no parent
  foreign key is generated; choose a strategy (single table, class table, concrete table) yourself.
- **Derived attributes are documented, not stored**, because MySQL cannot express them.
- **SQL import is a subset of MySQL.** It reads tables, columns, primary keys, foreign keys and
  `ALTER TABLE` constraints. Views, triggers, procedures, events, partitioning and plain indexes are
  reported or ignored rather than imported.
- **FK targets are guessed from names** when no explicit `table.column` reference is set. The export
  notes each guess.
- **One canvas per project.** Nested sub-diagrams and version history beyond undo are out of scope.

## Project layout

```
src/
  App.tsx                    canvas, drop handling, shortcuts, snapping
  store.ts                   project store + history + autosave
  templates.ts               palette element templates
  types.ts                   shape/edge/document types
  ui.ts                      tiny dialog store shared by menus and dialogs
  components/
    ErNode.tsx               all ER shapes + four connection ports
    ErEdge.tsx               bezier connector, end symbols, cardinality chips
    Palette.tsx              draggable ER shape palette
    Toolbar.tsx              logo, project chip, File/Tools, save, undo, fit, theme
    Dropdown.tsx             accessible toolbar menu primitive
    FileMenu.tsx             new/open/save/save as/export/close
    ToolsMenu.tsx            validation, logical view, search, layout, import
    LogoMark.tsx             leopard tile used as the toolbar / window mark
    Inspector.tsx            element / connector property editor
    ProjectsDialog.tsx       recent files, rename, duplicate, delete
    ValidationDialog.tsx     diagram checks with coverage list
    LogicalView.tsx          relational preview with PK/FK badges
    SearchDialog.tsx         Ctrl+K element search
    SqlDialog.tsx            MySQL schema preview, copy, download
    SqlImportDialog.tsx      pasted DDL analysis and import
    Dialogs.tsx              dialog switchboard
    MultiSelectBar.tsx       bulk actions
    HelperLines.tsx          alignment guides
  utils/
    cardinality.ts           structured + crow's-foot cardinality parsing
    cleanEdges.ts            prune/dedupe connectors after changes
    document.ts              sanitize + serialize persisted documents
    exportImage.ts           PNG/SVG rendering of the diagram
    helperLines.ts           edge/center alignment + snapping math
    ids.ts                   id generators
    layout.ts                presentation-only auto layout
    mysql.ts                 ER diagram to MySQL DDL
    sqlImport.ts             MySQL DDL to diagram document
    storage.ts               project index + per-project documents
    validate.ts              structural diagram checks
src-tauri/                   Tauri 2 desktop shell and bundle config
docs/branding/                app icon source + GitHub social preview
.github/workflows/release.yml  tag-driven Windows/macOS/Linux installers
```

## Branding

- `docs/branding/app-icon.png` — 1024 × 1024 source for every platform icon. Run `npm run icons`
  after changing it.
- `docs/branding/social-preview.png` — 1280 × 640 card for the repository page. Upload it under
  **Settings → General → Social preview** to use it as the GitHub link preview.
- `public/app-icon-96.png` — small mark used by the toolbar and the browser favicon.
- `src-tauri/icons/` — generated Windows, macOS and Linux icons; do not edit by hand.

## Releases

Push a tag such as `v1.2.0` and the `Release` workflow builds all three platforms on GitHub
Actions and attaches the installers to a GitHub Release.

```bash
git tag v1.2.0
git push origin v1.2.0
```

The final `stable-links` job re-publishes each artifact under a version-free name
(`ER-Diagram-Studio-Windows-Setup.exe`, `ER-Diagram-Studio-Windows-Portable.zip`, …) so the download
links at the top of this README always resolve to the newest build.
