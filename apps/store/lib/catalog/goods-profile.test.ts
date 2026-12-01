import { describe, expect, it } from 'vitest';

import { goodsSlugs, wrongRows, type Profile } from './goods-profile';

const profile = (over: Partial<Profile> = {}): Profile => ({
  notes: ['top:oud'],
  accords: ['woody:100'],
  perfumers: ['ben-gorham'],
  ...over,
});

describe('wrongRows', () => {
  it('takes everything off a good that names no perfume', () => {
    expect(wrongRows('car-parfum-orange', profile())).toEqual(profile());
  });

  it('keeps verified notes, but not accords that differ from the perfume named', () => {
    const own = profile({ accords: ['guessed:100'] });
    expect(wrongRows('aventus-50-ml', own, profile())).toEqual({
      notes: [],
      accords: ['guessed:100'],
      perfumers: [],
    });
  });

  it('keeps a profile that is the perfume’s own', () => {
    const nothing = { notes: [], accords: [], perfumers: [] };
    expect(wrongRows('symphony-300', profile(), profile())).toEqual(nothing);
  });

  it('drops unverified notes that differ from the perfume named', () => {
    const own = profile({ notes: ['top:random'] });
    expect(wrongRows('symphony-50-ml', own, profile()).notes).toEqual(['top:random']);
  });

  it('drops the perfumer of another perfume', () => {
    expect(wrongRows('bright-crystal-220-ml', profile()).perfumers).toEqual(['ben-gorham']);
  });
});

it('leaves alone the Jo Malone perfume listed among the formats', () => {
  expect(goodsSlugs).not.toContain('wood-sage-sea-salt');
  expect(goodsSlugs).toContain('wood-sage-sea-salt-2');
});
