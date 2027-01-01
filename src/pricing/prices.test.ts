import { describe, expect, it } from 'vitest';
import type { Service } from '../types/lead';
import { priceOf, sizeFrom, withSaved } from './prices';

const amount = (service: Service, kind: string, size = '') =>
  priceOf(service, { kind, size })?.amount;

describe('the price list', () => {
  it.each([
    ['Name Tattoo', '1 inch', 1200],
    ['Name Tattoo', '3 inches', 1200],
    ['Name Tattoo', '4 inches', 1400],
    ['Design Tattoo', '3 inches', 1200],
    ['Design Tattoo', '5 inches', 2000],
    ['Cover-up Tattoo', '2 inches', 1200],
    ['Cover-up Tattoo', '6 inches', 3000],
    ['Name Tattoo, colour', '2 inches', 1600],
    ['Design Tattoo, colour', '5 inches', 3000],
    ['Name Tattoo', '45 inches', 15750],
    ['Design Tattoo', '4.5 inches', 1800],
  ])('%s, %s', (style, size, expected) => {
    expect(amount('Tattoo', style, size)).toBe(expected);
  });

  it.each([
    [2, 1800],
    [3, 2400],
    [5, 4000],
    [6, 4200],
    [8, 5600],
    [9, 5400],
    [10, 6000],
    [11, 9350],
    [40, 34000],
  ])('removal of %i inches', (size, expected) => {
    expect(amount('Removal', '', `${size} inches`)).toBe(expected);
  });

  it('reads a typed size', () => {
    expect(['45', '4.50', '1', '0', '-3', 'abc', '1000', ''].map((text) => sizeFrom(text, 1))).toEqual([
      '45 inches', '4.5 inches', '1 inch', '', '', '', '', '',
    ]);
    expect(sizeFrom('1', 2)).toBe('');
  });

  it('has fixed piercing prices', () => {
    expect(amount('Piercing', 'Piercing gun')).toBe(250);
    expect(amount('Piercing', 'Ear or nose, needle (with stud)')).toBe(500);
    expect(amount('Piercing', 'Belly piercing')).toBe(1000);
  });

  it('gives no price until enough is chosen, or for details typed before the list', () => {
    expect(amount('Tattoo', 'Name Tattoo')).toBeUndefined();
    expect(amount('Tattoo', '', '4 inches')).toBeUndefined();
    expect(amount('Tattoo', 'Mandala', '4 x 4 in')).toBeUndefined();
    expect(amount('Academy', '')).toBeUndefined();
    expect(withSaved(['A'], 'Mandala')).toEqual(['A', 'Mandala']);
  });
});
