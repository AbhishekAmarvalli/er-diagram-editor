import type { Edge, Node, Viewport } from '@xyflow/react';

export type { Viewport };

export type ErShape =
  | 'entity'
  | 'weakEntity'
  | 'associativeEntity'
  | 'relationship'
  | 'weakRelationship'
  | 'attribute'
  | 'keyAttribute'
  | 'foreignKeyAttribute'
  | 'multivaluedAttribute'
  | 'derivedAttribute'
  | 'compositeAttribute'
  | 'isa'
  | 'note'
  | 'class';

export type ErNodeData = {
  label: string;
  shape: ErShape;
  color?: string;
  attributes?: string;
  methods?: string;
  /** Exact column type for an attribute node, e.g. `VARCHAR(80)`. */
  columnType?: string;
  /** Explicit FK target for a foreign-key attribute, e.g. `customers.id`. */
  references?: string;
  /** Imported or user-set nullability for an attribute column. */
  notNull?: boolean;
  /** Imported or user-set auto increment flag for an attribute column. */
  autoIncrement?: boolean;
  [key: string]: unknown;
};

export type ErNode = Node<ErNodeData, 'erNode'>;

export type EdgeEndStyle =
  | 'none'
  | 'arrow'
  | 'triangle'
  | 'diamond'
  | 'crowfootOne'
  | 'crowfootMany'
  | 'crowfootZeroOne'
  | 'crowfootZeroMany';

export type ErEdgeData = {
  label?: string;
  sourceCardinality?: string;
  targetCardinality?: string;
  sourceEnd?: EdgeEndStyle;
  targetEnd?: EdgeEndStyle;
  dashed?: boolean;
  [key: string]: unknown;
};

export type ErEdge = Edge<ErEdgeData, 'erEdge'>;

export type AllNode = ErNode;
export type AllEdge = ErEdge;

export type DiagramDocument = {
  version?: 2;
  nodes: AllNode[];
  edges: AllEdge[];
  viewport?: Viewport;
};

export type NodeTemplate = {
  kind: ErShape;
  label: string;
  group: 'Entities' | 'Relationships' | 'Attributes' | 'Other';
  width: number;
  height: number;
  attributes?: string;
  methods?: string;
};

export type PortId = 'top' | 'right' | 'bottom' | 'left';
