import type { NodeTemplate } from './types';

/**
 * Every element the canvas can create. Shapes are free-form: a single diagram
 * can mix Chen entities/diamonds, Crow's Foot cardinality on any edge, UML
 * class boxes and notes.
 */
export const NODE_TEMPLATES: NodeTemplate[] = [
  {
    kind: 'entity',
    label: 'Entity',
    group: 'Entities',
    width: 168,
    height: 68,
  },
  {
    kind: 'weakEntity',
    label: 'Weak entity',
    group: 'Entities',
    width: 180,
    height: 76,
  },
  {
    kind: 'associativeEntity',
    label: 'Associative entity',
    group: 'Entities',
    width: 188,
    height: 112,
  },
  {
    kind: 'class',
    label: 'Class (UML)',
    group: 'Entities',
    width: 230,
    height: 150,
    attributes: 'id : INTEGER\nname : TEXT',
    methods: 'save()\ndelete()',
  },
  {
    kind: 'relationship',
    label: 'Relationship',
    group: 'Relationships',
    width: 176,
    height: 104,
  },
  {
    kind: 'weakRelationship',
    label: 'Weak relationship',
    group: 'Relationships',
    width: 188,
    height: 112,
  },
  {
    kind: 'isa',
    label: 'ISA',
    group: 'Relationships',
    width: 132,
    height: 96,
  },
  {
    kind: 'attribute',
    label: 'Attribute',
    group: 'Attributes',
    width: 140,
    height: 62,
  },
  {
    kind: 'keyAttribute',
    label: 'Key attribute',
    group: 'Attributes',
    width: 148,
    height: 64,
  },
  {
    kind: 'foreignKeyAttribute',
    label: 'Foreign key attribute',
    group: 'Attributes',
    width: 168,
    height: 66,
  },
  {
    kind: 'multivaluedAttribute',
    label: 'Multivalued attribute',
    group: 'Attributes',
    width: 156,
    height: 70,
  },
  {
    kind: 'derivedAttribute',
    label: 'Derived attribute',
    group: 'Attributes',
    width: 152,
    height: 66,
  },
  {
    kind: 'compositeAttribute',
    label: 'Composite attribute',
    group: 'Attributes',
    width: 160,
    height: 70,
  },
  {
    kind: 'note',
    label: 'Note',
    group: 'Other',
    width: 196,
    height: 116,
  },
];

export const findTemplate = (kind: string): NodeTemplate =>
  NODE_TEMPLATES.find((template) => template.kind === kind) ?? NODE_TEMPLATES[0];

export const TEMPLATE_GROUPS = ['Entities', 'Relationships', 'Attributes', 'Other'] as const;
