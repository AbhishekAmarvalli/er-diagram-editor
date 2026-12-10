# ER Diagram Studio

A free-form entity–relationship diagram editor for the desktop and the browser. Build conceptual
ER diagrams with Chen shapes, Crow's Foot cardinalities and UML class boxes — all on one canvas —
and connect anything with a two-click gesture instead of a precise drag.

Built with React 19, TypeScript, Vite, `@xyflow/react` and Zustand, packaged with Tauri 2 for
Windows, macOS and Linux.

![stack](https://img.shields.io/badge/stack-React%2019%20%2B%20React%20Flow%2012%20%2B%20Tauri%202-5b5bd6)

## Install

Grab the latest installer from the [Releases](../../releases) page:

| Platform | Artifacts |
| --- | --- |
| Windows | `.exe` setup (NSIS) and a portable `.exe` zip |
| macOS | `.dmg` and a zipped `.app` bundle |
| Linux | `.AppImage` and `.deb` |

The installers are currently unsigned, so Windows SmartScreen and macOS Gatekeeper will ask for
confirmation the first time you open the app.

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
- **Attributes** – plain, key (underlined), multivalued (double ellipse), derived (dashed ellipse),
  composite.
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
inspector. Select an element to change its shape, label, stroke color and (for class boxes) its
attributes and methods.

## Editing

- **Undo / redo** – 100-step snapshot history.
- **Autosave** – the document is saved to `localStorage` (`er-diagram-document-v2`) 300 ms after
  the last change and restored on reload, including the viewport.
- **Import / export** – diagrams are plain JSON.
- **Helper lines** – dragging snaps element edges and centers to nearby elements.
- **Multi-select** – shift-click or box-select, then duplicate or delete from the bar at the bottom.
- **Light / dark theme** – persisted as `er-theme`.
- Everything runs locally; there is no backend and nothing is uploaded.

## Keyboard shortcuts

| Shortcut | Action |
| --- | --- |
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
`weakRelationship`, `attribute`, `keyAttribute`, `multivaluedAttribute`, `derivedAttribute`,
`compositeAttribute`, `isa`, `note`, `class`. Handles are `top`, `right`, `bottom`, `left`.

## Project layout

```
src/
  App.tsx                    canvas, drop handling, shortcuts, snapping
  store.ts                   Zustand document store + history + autosave
  templates.ts               palette element templates
  types.ts                   shape/edge/document types
  components/
    ErNode.tsx               all ER shapes + four connection ports
    ErEdge.tsx               bezier connector, end symbols, cardinality chips
    Palette.tsx              draggable ER element palette
    Inspector.tsx            element / connector property editor
    Toolbar.tsx              undo, import/export, fit, theme
    MultiSelectBar.tsx       bulk actions
    HelperLines.tsx          alignment guides
  utils/
    cleanEdges.ts            prune/dedupe connectors after changes
    document.ts              sanitize + serialize persisted documents
    helperLines.ts           edge/center alignment + snapping math
    ids.ts                   id generators
src-tauri/                   Tauri 2 desktop shell and bundle config
.github/workflows/release.yml  tag-driven Windows/macOS/Linux installers
```

## Releases

Push a tag such as `v1.0.0` and the `Release` workflow builds all three platforms on GitHub
Actions and attaches the installers to a GitHub Release.

```bash
git tag v1.0.0
git push origin v1.0.0
```
