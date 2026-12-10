# ER Diagram Studio

A free-form entity–relationship diagram editor for the desktop and the browser. Build conceptual
ER diagrams with Chen shapes, Crow's Foot cardinalities and UML class boxes — all on one canvas —
and connect anything with a two-click gesture instead of a precise drag.

Built with React 19, TypeScript, Vite, `@xyflow/react` and Zustand, packaged with Tauri 2 for
Windows, macOS and Linux.

![stack](https://img.shields.io/badge/stack-React%2019%20%2B%20React%20Flow%2012%20%2B%20Tauri%202-5b5bd6)

## Download

Direct installers, always pointing at the newest release:

| Platform | Installer | Portable build |
| --- | --- | --- |
| **Windows** | [Setup `.exe`](https://github.com/AbhishekAmarvalli/er-diagram-editor/releases/latest/download/ER-Diagram-Studio-Windows-Setup.exe) | [Portable `.zip`](https://github.com/AbhishekAmarvalli/er-diagram-editor/releases/latest/download/ER-Diagram-Studio-Windows-Portable.zip) |
| **macOS** | [Universal `.dmg`](https://github.com/AbhishekAmarvalli/er-diagram-editor/releases/latest/download/ER-Diagram-Studio-macOS.dmg) | [Universal `.app.zip`](https://github.com/AbhishekAmarvalli/er-diagram-editor/releases/latest/download/ER-Diagram-Studio-macOS.zip) |
| **Linux** | [`.deb` package](https://github.com/AbhishekAmarvalli/er-diagram-editor/releases/latest/download/ER-Diagram-Studio-Linux.deb) | [`.AppImage`](https://github.com/AbhishekAmarvalli/er-diagram-editor/releases/latest/download/ER-Diagram-Studio-Linux.AppImage) |

Every link resolves to the newest release, so it keeps working after the next version. Older builds
are on the [releases page](https://github.com/AbhishekAmarvalli/er-diagram-editor/releases).

The builds are currently unsigned, so Windows SmartScreen and macOS Gatekeeper will ask for
confirmation the first time you open the app.

## Screenshots

![ER Diagram Studio editor in the light theme, showing a Customer / Order / Product diagram](docs/screenshots/editor-light.png)

| Dark theme | Inspector on click |
| --- | --- |
| ![The same diagram in the dark theme](docs/screenshots/editor-dark.png) | ![Inspector editing the Customer entity](docs/screenshots/inspector.png) |

| Export MySQL | Projects and recent files |
| --- | --- |
| ![Generated MySQL schema preview](docs/screenshots/mysql-export.png) | ![Projects dialog with recent files](docs/screenshots/projects.png) |

## Run from source

```bash
cd er-diagram-editor
npm install
npm run dev            # browser at http://localhost:5173
npm run build          # type-check + production bundle in dist/
npm run desktop:dev    # native window via Tauri (needs Rust)
npm run desktop:build  # native installers for the current OS
```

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

## Projects, saving and recent files

Each diagram is a project stored locally on your device.

- **Auto-save** – a project is written 350 ms after the last change; the toolbar shows `Saved HH:MM`.
- **Save now** – the Save button or `Ctrl/Cmd + S` flushes the pending write immediately.
- **Projects panel** – click the project name in the toolbar to open the recent files list. Projects
  are sorted by last edit and can be searched.
- **New / open / rename / duplicate / delete** – all from the projects panel. Deleting the open
  project switches to the next most recent one; deleting the last project starts a fresh blank file.
- **Import** – a JSON file is loaded as a new project, so imports never overwrite your current work.
- Project documents live in `localStorage` under `er-project-v1:<id>` with `er-projects-index-v1`
  and `er-active-project-v1`; a v1 single document is migrated automatically on first launch.

## Export MySQL

**Export MySQL** builds a MySQL schema from the canvas and shows it in a preview dialog with copy
and download actions:

- entities, weak entities, associative entities and UML classes become tables;
- connected attributes become columns, with `name : TYPE` syntax supported (for example
  `email : VARCHAR(120)`) and type inference when no type is given;
- key attributes become the primary key, foreign key attributes become `FOREIGN KEY` constraints
  that resolve to a table with a matching name;
- a 1:N relationship adds a foreign key to the "many" side, M:N and n-ary relationships become
  junction tables, relationship attributes go to the table that owns the key;
- multivalued attributes get their own table, derived attributes are documented but not stored;
- empty tables get a surrogate `id` primary key, and ISA/generalizations are reported as notes.

## Editing

- **Undo / redo** – 100-step snapshot history.
- **Autosave** – every project is saved to `localStorage` shortly after the last change and
  restored on reload, including the viewport.
- **Import / export** – diagrams are plain JSON; MySQL schemas export as `.sql`.
- **Helper lines** – dragging snaps element edges and centers to nearby elements.
- **Multi-select** – shift-click or box-select, then duplicate or delete from the bar at the bottom.
- **Light / dark theme** – persisted as `er-theme`.
- Everything runs locally; there is no backend and nothing is uploaded.

## Keyboard shortcuts

| Shortcut | Action |
| --- | --- |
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
`bottom`, `left`.

## Project layout

```
src/
  App.tsx                    canvas, drop handling, shortcuts, snapping
  store.ts                   project store + history + autosave
  templates.ts               palette element templates
  types.ts                   shape/edge/document types
  components/
    ErNode.tsx               all ER shapes + four connection ports
    ErEdge.tsx               bezier connector, end symbols, cardinality chips
    Palette.tsx              draggable ER element palette
    Inspector.tsx            element / connector property editor
    Toolbar.tsx              save, projects, export, fit, theme
    ProjectsDialog.tsx       recent files, rename, duplicate, delete
    SqlDialog.tsx            MySQL schema preview, copy, download
    MultiSelectBar.tsx       bulk actions
    HelperLines.tsx          alignment guides
  utils/
    cleanEdges.ts            prune/dedupe connectors after changes
    document.ts              sanitize + serialize persisted documents
    helperLines.ts           edge/center alignment + snapping math
    ids.ts                   id generators
    mysql.ts                 ER diagram to MySQL DDL
    storage.ts               project index + per-project documents
src-tauri/                   Tauri 2 desktop shell and bundle config
.github/workflows/release.yml  tag-driven Windows/macOS/Linux installers
```

## Releases

Push a tag such as `v1.1.0` and the `Release` workflow builds all three platforms on GitHub
Actions and attaches the installers to a GitHub Release.

```bash
git tag v1.1.0
git push origin v1.1.0
```

The final `stable-links` job re-publishes each artifact under a version-free name
(`ER-Diagram-Studio-Windows-Setup.exe`, `ER-Diagram-Studio-macOS.dmg`, …) so the download links at
the top of this README always resolve to the newest build.
