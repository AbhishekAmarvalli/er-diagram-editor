import { describe, expect, test } from 'vitest';
import {
  CARDINALITY_OPTIONS,
  cardLabel,
  cardToOptionValue,
  cardToText,
  edgeCardinality,
  endToCardinality,
  isMany,
  isRequired,
  parseCardinalityText,
} from '../cardinality';

describe('parseCardinalityText', () => {
  test('reads exactly-one notation', () => {
    expect(parseCardinalityText('1')).toEqual({ min: 1, max: 1 });
    expect(parseCardinalityText('one')).toEqual({ min: 1, max: 1 });
  });

  test('reads many notation, including stars and words', () => {
    expect(parseCardinalityText('N')).toEqual({ min: 1, max: 'N' });
    expect(parseCardinalityText('*')).toEqual({ min: 1, max: 'N' });
    expect(parseCardinalityText('many')).toEqual({ min: 1, max: 'N' });
    expect(parseCardinalityText('1..N')).toEqual({ min: 1, max: 'N' });
  });

  test('treats zero/optional as an optional end', () => {
    expect(parseCardinalityText('0..1')).toEqual({ min: 0, max: 1 });
    expect(parseCardinalityText('0..N')).toEqual({ min: 0, max: 'N' });
    expect(parseCardinalityText('optional')).toEqual({ min: 0, max: 1 });
  });

  test('returns null for empty input', () => {
    expect(parseCardinalityText('')).toBeNull();
    expect(parseCardinalityText('   ')).toBeNull();
    expect(parseCardinalityText(undefined)).toBeNull();
    expect(parseCardinalityText(null)).toBeNull();
  });
});

describe('crow-foot markers', () => {
  test('map each marker to a cardinality', () => {
    expect(endToCardinality('crowfootOne')).toEqual({ min: 1, max: 1 });
    expect(endToCardinality('crowfootMany')).toEqual({ min: 1, max: 'N' });
    expect(endToCardinality('crowfootZeroOne')).toEqual({ min: 0, max: 1 });
    expect(endToCardinality('crowfootZeroMany')).toEqual({ min: 0, max: 'N' });
    expect(endToCardinality('none')).toBeNull();
    expect(endToCardinality(undefined)).toBeNull();
  });

  test('typed text wins over the drawn marker', () => {
    const data = { targetCardinality: '0..N', targetEnd: 'crowfootOne' as const };
    expect(edgeCardinality(data, 'target')).toEqual({ min: 0, max: 'N' });
  });

  test('falls back to the marker when the text is empty', () => {
    const data = { targetCardinality: '', targetEnd: 'crowfootZeroMany' as const };
    expect(edgeCardinality(data, 'target')).toEqual({ min: 0, max: 'N' });
  });

  test('reads the source end separately from the target end', () => {
    const data = { sourceCardinality: '1', targetCardinality: 'N' };
    expect(edgeCardinality(data, 'source')).toEqual({ min: 1, max: 1 });
    expect(edgeCardinality(data, 'target')).toEqual({ min: 1, max: 'N' });
  });
});

describe('cardinality formatting', () => {
  test('round-trips every inspector option', () => {
    for (const option of CARDINALITY_OPTIONS) {
      if (!option.card) continue;
      expect(parseCardinalityText(option.value)).toEqual(option.card);
      expect(cardToOptionValue(option.card)).toBe(option.value);
    }
  });

  test('formats text and labels', () => {
    expect(cardToText({ min: 0, max: 1 })).toBe('0..1');
    expect(cardToText({ min: 1, max: 'N' })).toBe('N');
    expect(cardLabel({ min: 0, max: 'N' })).toContain('many');
    expect(isMany({ min: 1, max: 'N' })).toBe(true);
    expect(isMany({ min: 1, max: 1 })).toBe(false);
    expect(isRequired({ min: 0, max: 1 })).toBe(false);
    expect(isRequired({ min: 1, max: 1 })).toBe(true);
  });
});
