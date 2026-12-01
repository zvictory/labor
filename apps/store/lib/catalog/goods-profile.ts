// Which of a good's imported perfume data is worth keeping. Free of I/O so it
// can be tested; scripts/clear-goods-profiles.ts does the reading and writing.
//
// A good is anything in separate-product-formats.json: car perfume, lotion, soap,
// antiseptic, empty bottle. The old Spree import gave every one of them a rating,
// longevity, sillage, review count, gender and year out of `Random.new(20260521)`
// (apps/backend/lib/tasks/labor_catalog.rake, in git before d438701), and the car
// and home goods four to six notes out of the same generator. Later tasks guessed
// accords from those notes, or scraped the page of whatever perfume matched the name.
import { FRAGRANTICA_SOURCES } from './fragrantica-sources';
import { getSeparateFormat, separateFormatSlugs } from './product-formats';

/**
 * In the formats list, but Billz sells it by the millilitre as the Jo Malone
 * perfume itself, so its notes are its own.
 */
const PERFUMES = new Set(['wood-sage-sea-salt']);

export const goodsSlugs = separateFormatSlugs.filter((slug) => !PERFUMES.has(slug));

/** Goods made after a perfume that carry another one's perfumer. */
const WRONG_PERFUMER = new Set([
  '50-ganymede', // Daphné Bugey, drawn at random
  'avto-parfum-thomas-kosmala-4', // scraped from Christian Provenzano Iris d'Orient
  'bright-crystal-220-ml', // scraped from Versace Blue Jeans
  'elixir-des-merveilles', // scraped from Yves Rocher Yria
]);

/** Notes read off the original's own pyramid on 2026-09-29. */
const VERIFIED_NOTES = new Set(
  FRAGRANTICA_SOURCES.filter(({ basis }) => basis === 'inspired').map(({ slug }) => slug),
);

export interface Profile {
  notes: readonly string[];
  accords: readonly string[];
  perfumers: readonly string[];
}

const same = (a: readonly string[], b: readonly string[]): boolean =>
  a.length === b.length && a.every((item) => b.includes(item));

/**
 * The rows to take off a good. One made after a named perfume keeps what is true
 * of that perfume: verified notes, and lists equal to the perfume's own listing.
 */
export const wrongRows = (slug: string, own: Profile, original?: Profile): Profile => {
  if (!getSeparateFormat(slug)?.copiedProfile) return own;
  const keepNotes = VERIFIED_NOTES.has(slug) || (original && same(own.notes, original.notes));
  const keepAccords = original && same(own.accords, original.accords);
  return {
    notes: keepNotes ? [] : own.notes,
    accords: keepAccords ? [] : own.accords,
    perfumers: WRONG_PERFUMER.has(slug) ? own.perfumers : [],
  };
};
