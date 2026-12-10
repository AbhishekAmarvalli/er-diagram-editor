import type { EdgeEndStyle, ErEdgeData } from '../types';

/**
 * A relationship end has a minimum participation (0 = optional, 1 = required)
 * and a maximum cardinality (1 = one, 'N' = many). Keeping both is what lets
 * the exporter choose between a nullable FK, a required FK and a junction
 * table instead of guessing from a free-text string.
 */
export type Cardinality = { min: 0 | 1; max: 1 | 'N' };

export type EdgeEnd = 'source' | 'target';

const END_TO_CARDINALITY: Record<EdgeEndStyle, Cardinality | null> = {
  none: null,
  arrow: null,
  triangle: null,
  diamond: null,
  crowfootOne: { min: 1, max: 1 },
  crowfootMany: { min: 1, max: 'N' },
  crowfootZeroOne: { min: 0, max: 1 },
  crowfootZeroMany: { min: 0, max: 'N' },
};

/** Parse the human notation used in the inspector: 1, N, 0..1, 1..N, … */
export function parseCardinalityText(raw?: string | null): Cardinality | null {
  if (!raw) return null;
  const value = raw.trim().toLowerCase().replace(/\s+/g, ' ');
  if (!value) return null;

  const many = /(\*|\b(n|m|many|multi)\b)/.test(value);
  const maybeZero = /(^0\b|^zero\b|\bzero\b|\boptional\b|\bmay\b|\bcan be 0\b|\b0\s*\.\.)/.test(
    value,
  );

  if (many) return { min: maybeZero ? 0 : 1, max: 'N' };
  return { min: maybeZero ? 0 : 1, max: 1 };
}

export function endToCardinality(end?: EdgeEndStyle): Cardinality | null {
  return end ? END_TO_CARDINALITY[end] ?? null : null;
}

/**
 * The inspector text is the primary source. When it is empty, a drawn
 * crow's-foot marker still carries meaning, so use it as a fallback. This
 * prevents "I drew many, but the SQL made a junction" surprises.
 */
export function edgeCardinality(data: ErEdgeData | undefined, end: EdgeEnd): Cardinality | null {
  const text = end === 'source' ? data?.sourceCardinality : data?.targetCardinality;
  const style = end === 'source' ? data?.sourceEnd : data?.targetEnd;
  return parseCardinalityText(text) ?? endToCardinality(style);
}

export function cardToText(card: Cardinality): string {
  if (card.max === 1) return card.min === 0 ? '0..1' : '1';
  return card.min === 0 ? '0..N' : 'N';
}

export function cardLabel(card: Cardinality): string {
  if (card.max === 1) return card.min === 0 ? 'Zero or one (0..1)' : 'Exactly one (1)';
  return card.min === 0 ? 'Zero or many (0..N)' : 'One or many (1..N)';
}

export function isMany(card: Cardinality | null): boolean {
  return card?.max === 'N';
}

export function isRequired(card: Cardinality | null): boolean {
  return card?.min === 1;
}

/** Canonical choices for the inspector's cardinality select. */
export const CARDINALITY_OPTIONS: Array<{
  value: string;
  label: string;
  card: Cardinality | null;
}> = [
  { value: '', label: 'Not set', card: null },
  { value: '1', label: 'Exactly one (1)', card: { min: 1, max: 1 } },
  { value: '0..1', label: 'Zero or one (0..1)', card: { min: 0, max: 1 } },
  { value: 'N', label: 'One or many (1..N)', card: { min: 1, max: 'N' } },
  { value: '0..N', label: 'Zero or many (0..N)', card: { min: 0, max: 'N' } },
];

/** Find the option that matches a parsed cardinality, or the empty value. */
export function cardToOptionValue(card: Cardinality | null): string {
  if (!card) return '';
  return CARDINALITY_OPTIONS.find(
    (option) =>
      option.card !== null && option.card.min === card.min && option.card.max === card.max,
  )?.value ?? cardToText(card);
}
