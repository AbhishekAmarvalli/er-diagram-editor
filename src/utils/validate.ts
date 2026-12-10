import type { AllEdge, AllNode, ErShape } from '../types';
import {
  edgeCardinality,
  endToCardinality,
  parseCardinalityText,
  type EdgeEnd,
} from './cardinality';
import { typeWarning } from './mysql';

export type ValidationSeverity = 'error' | 'warning' | 'info';

export type ValidationIssue = {
  id: string;
  severity: ValidationSeverity;
  title: string;
  detail: string;
  nodeIds: string[];
  edgeIds: string[];
};

export type ValidationReport = {
  issues: ValidationIssue[];
  errors: number;
  warnings: number;
  infos: number;
  checked: string[];
  notChecked: string[];
};

const ENTITY_SHAPES = new Set<ErShape>([
  'entity',
  'weakEntity',
  'associativeEntity',
  'class',
]);
const RELATIONSHIP_SHAPES = new Set<ErShape>(['relationship', 'weakRelationship', 'isa']);
const ATTRIBUTE_SHAPES = new Set<ErShape>([
  'attribute',
  'keyAttribute',
  'foreignKeyAttribute',
  'multivaluedAttribute',
  'derivedAttribute',
  'compositeAttribute',
]);

const identifier = (raw: string): string =>
  raw
    .replace(/([a-z0-9])([A-Z])/g, '$1_$2')
    .replace(/[^A-Za-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .toLowerCase();

const columnName = (label: string): string => label.split(':')[0].trim();

const pairKey = (a: string, b: string): string => (a < b ? `${a}|${b}` : `${b}|${a}`);

export function validateDiagram(nodes: AllNode[], edges: AllEdge[]): ValidationReport {
  const issues: ValidationIssue[] = [];
  const nodeById = new Map(nodes.map((node) => [node.id, node]));
  const adjacency = new Map<string, AllEdge[]>();

  for (const edge of edges) {
    for (const id of [edge.source, edge.target]) {
      const list = adjacency.get(id);
      if (list) list.push(edge);
      else adjacency.set(id, [edge]);
    }
  }

  let issueIndex = 0;
  const add = (
    severity: ValidationSeverity,
    title: string,
    detail: string,
    nodeIds: string[] = [],
    edgeIds: string[] = [],
  ) => {
    issues.push({
      id: `issue-${issueIndex++}`,
      severity,
      title,
      detail,
      nodeIds,
      edgeIds,
    });
  };

  if (nodes.length === 0) {
    add('info', 'Canvas is empty', 'Add an entity to start validating a model.');
  }

  const entityNodes = nodes.filter((node) => ENTITY_SHAPES.has(node.data.shape));
  const attributeNodes = nodes.filter((node) => ATTRIBUTE_SHAPES.has(node.data.shape));

  const connectedNodes = (nodeId: string): AllNode[] => {
    const result: AllNode[] = [];
    const seen = new Set<string>();
    for (const edge of adjacency.get(nodeId) ?? []) {
      const otherId = edge.source === nodeId ? edge.target : edge.source;
      if (seen.has(otherId)) continue;
      seen.add(otherId);
      const other = nodeById.get(otherId);
      if (other) result.push(other);
    }
    return result;
  };

  // Entity-level checks: identity, duplicate names, empty labels.
  const identifierGroups = new Map<string, AllNode[]>();
  const labelGroups = new Map<string, AllNode[]>();
  for (const node of entityNodes) {
    const label = node.data.label.trim();
    if (!label) {
      add('error', 'Entity has no name', 'Give every entity a label before exporting.', [node.id]);
    }
    const id = identifier(label);
    if (id) {
      identifierGroups.set(id, [...(identifierGroups.get(id) ?? []), node]);
      labelGroups.set(label.toLowerCase(), [...(labelGroups.get(label.toLowerCase()) ?? []), node]);
    }
  }
  for (const group of identifierGroups.values()) {
    if (group.length > 1) {
      add(
        'error',
        'Entity names collide',
        `${group
          .map((node) => `“${node.data.label}”`)
          .join(', ')} produce the same SQL table identifier. The exporter will add a numeric suffix, which makes references harder to follow.`,
        group.map((node) => node.id),
      );
    }
  }

  for (const entity of entityNodes) {
    const label = entity.data.label.trim() || 'Entity';
    const attributes = connectedNodes(entity.id).filter((node) =>
      ATTRIBUTE_SHAPES.has(node.data.shape),
    );
    const keys = attributes.filter((node) => node.data.shape === 'keyAttribute');

    if (entity.data.shape === 'class') {
      const lines = (entity.data.attributes ?? '').split('\n');
      const hasKey = lines.some((line) => /(^|\s)(pk|primary\s+key)(\s|$)/i.test(line));
      if (!hasKey) {
        add(
          'warning',
          `${label} has no primary key`,
          'Mark a class attribute with PK or connect a key attribute. Otherwise a surrogate id will be added.',
          [entity.id],
        );
      }
    } else if (keys.length === 0) {
      add(
        'warning',
        `${label} has no primary key`,
        'Connect a key attribute or use a class with a PK attribute. Otherwise a surrogate id will be added.',
        [entity.id],
      );
    }

    if (entity.data.shape === 'weakEntity') {
      const identifying = (adjacency.get(entity.id) ?? []).some((edge) => {
        const otherId = edge.source === entity.id ? edge.target : edge.source;
        return nodeById.get(otherId)?.data.shape === 'weakRelationship';
      });
      if (!identifying) {
        add(
          'warning',
          `${label} is weak but has no identifying relationship`,
          'Connect it through a weak relationship to its owner. Otherwise its key will not include the owner key.',
          [entity.id],
        );
      }
    }

    // Column names that collapse to the same identifier after cleanup.
    const columns = new Map<string, AllNode[]>();
    for (const attribute of attributes) {
      const name = identifier(columnName(attribute.data.label));
      if (!name) continue;
      columns.set(name, [...(columns.get(name) ?? []), attribute]);
    }
    for (const [name, group] of columns) {
      if (group.length > 1) {
        add(
          'warning',
          `Duplicate column “${name}” on ${label}`,
          'SQL identifiers are case-insensitive and punctuation is stripped, so these attributes merge into one column. Rename one of them.',
          [entity.id, ...group.map((node) => node.id)],
        );
      }
    }
  }

  // Attribute checks: dangling, shared, invalid types.
  for (const attribute of attributeNodes) {
    const connections = adjacency.get(attribute.id) ?? [];
    const others = connectedNodes(attribute.id);
    const label = attribute.data.label.trim() || 'Attribute';

    if (connections.length === 0) {
      add(
        'warning',
        `“${label}” is not connected`,
        'This attribute is not part of any entity or relationship and will not appear in the schema.',
        [attribute.id],
      );
    }

    const ownerEntities = others.filter((node) => ENTITY_SHAPES.has(node.data.shape));
    if (ownerEntities.length > 1) {
      add(
        'warning',
        `“${label}” is shared by ${ownerEntities.length} entities`,
        `It will be added to ${ownerEntities.map((node) => node.data.label).join(', ')}. Use a relationship instead if it is meant to model a shared concept.`,
        [attribute.id, ...ownerEntities.map((node) => node.id)],
      );
    }

    if (attribute.data.columnType) {
      const warning = typeWarning(attribute.data.columnType);
      if (warning) {
        add('warning', `Invalid type on “${label}”`, warning, [attribute.id]);
      }
    }

    if (attribute.data.shape === 'foreignKeyAttribute') {
      const reference = attribute.data.references?.trim();
      if (reference) {
        const dot = reference.indexOf('.');
        const tableName = dot < 0 ? reference : reference.slice(0, dot);
        const target = nodes.find(
          (node) =>
            ENTITY_SHAPES.has(node.data.shape) &&
            (node.data.label === tableName || identifier(node.data.label) === identifier(tableName)),
        );
        if (!target) {
          add(
            'error',
            `Missing FK target for “${label}”`,
            `“${reference}” does not match an entity on the canvas.`,
            [attribute.id],
          );
        }
      } else {
        const guessed = others.some((node) => ENTITY_SHAPES.has(node.data.shape));
        add(
          guessed ? 'info' : 'warning',
          `“${label}” has no explicit reference`,
          guessed
            ? 'The exporter will guess the target from the column name. Add an explicit table.column reference to make it deterministic.'
            : 'Marked as a foreign key but not connected to an entity and no reference was set.',
          [attribute.id],
        );
      }
    }
  }

  // Relationship checks: cardinality, participation conflicts, and 1:1 notes.
  for (const node of nodes) {
    if (!RELATIONSHIP_SHAPES.has(node.data.shape)) continue;
    const label = node.data.label.trim() || 'Relationship';
    const entities = connectedNodes(node.id).filter((other) =>
      ENTITY_SHAPES.has(other.data.shape),
    );

    if (node.data.shape === 'isa') {
      if (entities.length < 2) {
        add(
          'warning',
          `ISA “${label}” needs a parent and a child`,
          'Connect the ISA shape to at least two entities. Inheritance is not mapped automatically yet.',
          [node.id, ...entities.map((entity) => entity.id)],
        );
      } else {
        add(
          'warning',
          `ISA “${label}” is not mapped`,
          'The exporter keeps the parent and child tables separate and does not add a parent foreign key. Choose an inheritance strategy before treating the SQL as complete.',
          [node.id, ...entities.map((entity) => entity.id)],
        );
      }
      continue;
    }

    if (entities.length === 0) {
      add(
        'error',
        `Relationship “${label}” touches no entity`,
        'Connect it to one or more entities, or delete it.',
        [node.id],
      );
      continue;
    }

    if (entities.length === 1) {
      add(
        'info',
        `Recursive relationship “${label}”`,
        'A nullable self-referencing foreign key will be generated. Set the relationship label to name the role (for example “manager”).',
        [node.id, entities[0].id],
      );
    }

    const cards = (adjacency.get(node.id) ?? []).map((edge) => {
      const otherId = edge.source === node.id ? edge.target : edge.source;
      if (!nodeById.get(otherId) || !ENTITY_SHAPES.has(nodeById.get(otherId)!.data.shape)) {
        return null;
      }
      const end: EdgeEnd = edge.source === otherId ? 'source' : 'target';
      return { edge, card: edgeCardinality(edge.data, end) };
    });

    const known = cards.filter((entry) => entry?.card);
    if (known.length === 0 && entities.length >= 2) {
      add(
        'warning',
        `“${label}” has no cardinality`,
        'Without cardinality the exporter creates a many-to-many junction table. Set each end to 1, 0..1, N or 0..N.',
        [node.id, ...entities.map((entity) => entity.id)],
        (adjacency.get(node.id) ?? []).map((edge) => edge.id),
      );
    }

    if (entities.length === 2 && cards.length === 2) {
      const first = cards[0]?.card ?? null;
      const second = cards[1]?.card ?? null;
      if (first?.max === 'N' && second?.max === 'N') {
        add(
          'info',
          `“${label}” is many-to-many`,
          'A junction table with a composite primary key will be generated.',
          [node.id, ...entities.map((entity) => entity.id)],
        );
      } else if (first?.max === 1 && second?.max === 1) {
        add(
          'info',
          `“${label}” is one-to-one`,
          'A foreign key will be placed on the optional side (or the second side). Add a UNIQUE index if the relationship must be strictly one-to-one.',
          [node.id, ...entities.map((entity) => entity.id)],
        );
      }
    }
  }

  // Edge-level checks: text vs drawn end, duplicate connectors, invalid shapes.
  for (const edge of edges) {
    const source = nodeById.get(edge.source);
    const target = nodeById.get(edge.target);
    if (!source || !target) continue;

    for (const end of ['source', 'target'] as EdgeEnd[]) {
      const text = parseCardinalityText(
        end === 'source' ? edge.data?.sourceCardinality : edge.data?.targetCardinality,
      );
      const style = endToCardinality(
        end === 'source' ? edge.data?.sourceEnd : edge.data?.targetEnd,
      );
      if (text && style && (text.min !== style.min || text.max !== style.max)) {
        add(
          'warning',
          'Cardinality text and end style disagree',
          `${source.data.label} ↔ ${target.data.label}: the ${end} end text is “${
            end === 'source' ? edge.data?.sourceCardinality : edge.data?.targetCardinality
          }”, but the drawn end means ${style.min === 0 ? '0' : '1'}..${
            style.max === 'N' ? 'N' : '1'
          }. The text wins in the exporter.`,
          [source.id, target.id],
          [edge.id],
        );
      }
    }

    const sourceShape = source.data.shape;
    const targetShape = target.data.shape;
    const sourceAttr = ATTRIBUTE_SHAPES.has(sourceShape);
    const targetAttr = ATTRIBUTE_SHAPES.has(targetShape);
    const sourceEntity = ENTITY_SHAPES.has(sourceShape);
    const targetEntity = ENTITY_SHAPES.has(targetShape);
    const sourceRel = RELATIONSHIP_SHAPES.has(sourceShape);
    const targetRel = RELATIONSHIP_SHAPES.has(targetShape);
    const sourceNote = sourceShape === 'note';
    const targetNote = targetShape === 'note';

    const compositeEdge =
      (sourceShape === 'compositeAttribute' && targetAttr) ||
      (targetShape === 'compositeAttribute' && sourceAttr);
    const valid =
      (sourceEntity && targetAttr) ||
      (targetEntity && sourceAttr) ||
      (sourceEntity && targetEntity) ||
      (sourceEntity && targetRel) ||
      (targetEntity && sourceRel) ||
      (sourceRel && targetAttr) ||
      (targetRel && sourceAttr) ||
      compositeEdge ||
      sourceNote ||
      targetNote;

    if (!valid) {
      add(
        'warning',
        'Connector is not meaningful',
        `${source.data.label} ↔ ${target.data.label}: this combination is not part of the ER model and will be ignored by the exporter.`,
        [source.id, target.id],
        [edge.id],
      );
    }
  }

  const pairs = new Map<string, AllEdge[]>();
  for (const edge of edges) {
    const key = pairKey(edge.source, edge.target);
    pairs.set(key, [...(pairs.get(key) ?? []), edge]);
  }
  for (const group of pairs.values()) {
    if (group.length > 1) {
      const source = nodeById.get(group[0].source);
      const target = nodeById.get(group[0].target);
      const meaningful =
        (source && ENTITY_SHAPES.has(source.data.shape) && target && ENTITY_SHAPES.has(target.data.shape)) ||
        (source && RELATIONSHIP_SHAPES.has(source.data.shape) && target && ENTITY_SHAPES.has(target.data.shape)) ||
        (target && RELATIONSHIP_SHAPES.has(target.data.shape) && source && ENTITY_SHAPES.has(source.data.shape));
      if (meaningful) {
        add(
          'warning',
          'Multiple connectors between the same pair',
          `${source?.data.label ?? '?'} ↔ ${target?.data.label ?? '?'} has ${group.length} connectors. The exporter keeps the first cardinality it sees, so the others are ignored.`,
          [group[0].source, group[0].target],
          group.map((edge) => edge.id),
        );
      }
    }
  }

  // Direct entity-to-entity connectors also need cardinality.
  for (const edge of edges) {
    const source = nodeById.get(edge.source);
    const target = nodeById.get(edge.target);
    if (!source || !target) continue;
    if (!ENTITY_SHAPES.has(source.data.shape) || !ENTITY_SHAPES.has(target.data.shape)) continue;
    const first = edgeCardinality(edge.data, 'source');
    const second = edgeCardinality(edge.data, 'target');
    if (!first && !second) {
      add(
        'warning',
        'Direct relationship has no cardinality',
        `${source.data.label} ↔ ${target.data.label} will be treated as many-to-many. Set both ends.`,
        [source.id, target.id],
        [edge.id],
      );
    }
  }

  const errors = issues.filter((issue) => issue.severity === 'error').length;
  const warnings = issues.filter((issue) => issue.severity === 'warning').length;
  const infos = issues.filter((issue) => issue.severity === 'info').length;

  return {
    issues,
    errors,
    warnings,
    infos,
    checked: [
      'Entity names and duplicate table identifiers',
      'Primary keys on every entity and class',
      'Weak entities and identifying relationships',
      'Duplicate attribute names after identifier cleanup',
      'Foreign key attributes and explicit reference targets',
      'Column type syntax',
      'Relationship cardinality and participation',
      'Recursive and direct entity relationships',
      'Duplicate connectors between the same pair',
      'Connector shape combinations',
    ],
    notChecked: [
      'Unique, check, default and index constraints beyond primary/foreign keys',
      'Inheritance mapping strategy for ISA',
      'Normalisation and business rules',
      'Existing data compatibility or migration safety',
      'Data-level validity of the modelled values',
    ],
  };
}
