// Takes the imported perfume data off the goods that are not perfumes.
//
//   npx tsx scripts/clear-goods-profiles.ts           # dry run, prints the plan
//   npx tsx scripts/clear-goods-profiles.ts --apply   # writes to the local database
//   npx tsx scripts/clear-goods-profiles.ts --sql     # SQL for production, plus the way back
//   npx tsx scripts/clear-goods-profiles.ts --audit   # scripts/out/goods-profile-audit.md
//
// Where the data came from, and which of it is kept, is in lib/catalog/goods-profile.ts.
// Photographs of another perfume go too, as listed in lib/catalog/wrong-product-images.ts.
//
// Every statement names the value it expects, so a product somebody has since
// corrected is left alone. The rows are first copied whole into
// "_goods_profile_restore" on the database being changed; the rollback reads that
// table, so production gets back its own rows, ids included, and not the local ones.
// The forward SQL creates the table and fails if it exists: a second run cannot
// overwrite the copy with emptied rows.
//
// Write --sql and --audit before --apply: both describe the rows still there.
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { PrismaClient } from '@prisma/client';

import { goodsSlugs, wrongRows, type Profile } from '../lib/catalog/goods-profile';
import { resolveLocaleText } from '../lib/catalog/locale';
import { getSeparateFormat } from '../lib/catalog/product-formats';
import { WRONG_PRODUCT_IMAGES } from '../lib/catalog/wrong-product-images';

const db = new PrismaClient();
const apply = process.argv.includes('--apply');
const emitSql = process.argv.includes('--sql');
const emitAudit = process.argv.includes('--audit');
const outDir = join(process.cwd(), 'scripts', 'out');

const TABLE = '"_goods_profile_restore"';

type Value = string | number | null;
const lit = (value: Value): string => {
  if (value === null) return 'NULL';
  return typeof value === 'number' ? String(value) : `'${value.replace(/'/g, "''")}'`;
};
const values = (rows: readonly (readonly Value[])[]): string =>
  rows.map((row) => `  (${row.map(lit).join(', ')})`).join(',\n');

const load = async () => {
  const originals = goodsSlugs.flatMap((slug) => getSeparateFormat(slug)?.inspiredBy ?? []);
  const rows = await db.product.findMany({
    where: { slug: { in: [...goodsSlugs, ...originals] } },
    orderBy: { slug: 'asc' },
    include: {
      fragrance: { include: { brand: { select: { name: true } } } },
      notes: { include: { note: { select: { slug: true } } }, orderBy: { id: 'asc' } },
      accords: { include: { accord: { select: { slug: true } } }, orderBy: { id: 'asc' } },
      perfumers: { include: { perfumer: { select: { slug: true } } }, orderBy: { id: 'asc' } },
      images: { select: { url: true } },
    },
  });
  const hashes = await db.$queryRaw<{ slug: string; hash: string }[]>`
    SELECT slug, md5(description::text) AS hash FROM "Product" WHERE description IS NOT NULL`;
  const hashOf = new Map(hashes.map(({ slug, hash }) => [slug, hash]));
  const profiles = new Map<string, Profile>(
    rows.map((row) => [
      row.slug,
      {
        notes: row.notes.map((n) => `${n.pyramidLayer}:${n.note.slug}`),
        accords: row.accords.map((a) => `${a.accord.slug}:${a.weight}`),
        perfumers: row.perfumers.map((p) => p.perfumer.slug),
      },
    ]),
  );
  return rows
    .filter((row) => goodsSlugs.includes(row.slug))
    .map((row) => {
      const own = profiles.get(row.slug)!;
      const original = getSeparateFormat(row.slug)?.inspiredBy;
      const f = row.fragrance;
      const wrongImage = WRONG_PRODUCT_IMAGES.find(
        (image) =>
          image.slug === row.slug &&
          image.fragranticaId === null &&
          row.images.some(({ url }) => url.includes(image.storageKey)),
      );
      return {
        row,
        own,
        wrong: wrongRows(row.slug, own, original ? profiles.get(original) : undefined),
        // A default row (nothing imported, or already cleared) is not touched.
        detail:
          f &&
          (Number(f.avgRating) > 0 ||
            Number(f.avgLongevity) > 0 ||
            Number(f.avgSillage) > 0 ||
            f.reviewsCount > 0 ||
            f.releaseYear !== null ||
            f.gender !== 'unisex' ||
            f.concentration !== null)
            ? f
            : null,
        descriptionHash: hashOf.get(row.slug),
        wrongImage,
      };
    });
};

type Good = Awaited<ReturnType<typeof load>>[number];

/** The statements, in order; production runs them as a file and --apply one by one. */
const forward = (goods: readonly Good[]): string[] => {
  const pairs = (key: keyof Profile): [string, string][] =>
    goods.flatMap(({ row, wrong }) => wrong[key].map((item): [string, string] => [row.slug, item]));
  const split = (item: string): [string, string] => {
    const at = item.lastIndexOf(':');
    return [item.slice(0, at), item.slice(at + 1)];
  };
  const statements: string[] = [
    `CREATE TABLE ${TABLE} (kind text NOT NULL, slug text NOT NULL, row jsonb NOT NULL)`,
  ];
  const list = (kind: string, table: string, rows: Value[][], select: string): void => {
    if (rows.length === 0) return;
    statements.push(
      `INSERT INTO ${TABLE} (kind, slug, row)\n${select.replace('$VALUES', values(rows))}`,
      `DELETE FROM "${table}" x USING ${TABLE} r\n` +
        `WHERE r.kind = '${kind}' AND x.id = (r.row->>'id')::int`,
    );
  };

  list(
    'note',
    'ProductNote',
    pairs('notes').map(([slug, item]) => [slug, ...split(item)]),
    `SELECT 'note', p.slug, to_jsonb(x) FROM "ProductNote" x\n` +
      `JOIN "Product" p ON p.id = x."productId" JOIN "Note" n ON n.id = x."noteId"\n` +
      `JOIN (VALUES\n$VALUES\n) AS v (slug, layer, note)\n` +
      `  ON v.slug = p.slug AND v.layer = x."pyramidLayer" AND v.note = n.slug`,
  );
  list(
    'accord',
    'ProductAccord',
    pairs('accords').map(([slug, item]) => {
      const [accord, weight] = split(item);
      return [slug, accord, Number(weight)];
    }),
    `SELECT 'accord', p.slug, to_jsonb(x) FROM "ProductAccord" x\n` +
      `JOIN "Product" p ON p.id = x."productId" JOIN "Accord" a ON a.id = x."accordId"\n` +
      `JOIN (VALUES\n$VALUES\n) AS v (slug, accord, weight)\n` +
      `  ON v.slug = p.slug AND v.accord = a.slug AND v.weight = x.weight`,
  );
  list(
    'perfumer',
    'ProductPerfumer',
    pairs('perfumers'),
    `SELECT 'perfumer', p.slug, to_jsonb(x) FROM "ProductPerfumer" x\n` +
      `JOIN "Product" p ON p.id = x."productId" JOIN "Perfumer" f ON f.id = x."perfumerId"\n` +
      `JOIN (VALUES\n$VALUES\n) AS v (slug, perfumer) ON v.slug = p.slug AND v.perfumer = f.slug`,
  );
  list(
    'image',
    'ProductImage',
    goods.flatMap(({ row, wrongImage }) => (wrongImage ? [[row.slug, wrongImage.storageKey]] : [])),
    `SELECT 'image', p.slug, to_jsonb(x) FROM "ProductImage" x\n` +
      `JOIN "Product" p ON p.id = x."productId"\n` +
      `JOIN (VALUES\n$VALUES\n) AS v (slug, key) ON v.slug = p.slug AND x.url LIKE '%' || v.key || '%'`,
  );

  const details = goods.flatMap(({ row, detail: f }) =>
    f
      ? [
          [
            row.slug,
            Number(f.avgRating),
            Number(f.avgLongevity),
            Number(f.avgSillage),
            f.reviewsCount,
            f.gender,
            f.releaseYear,
            f.concentration,
          ],
        ]
      : [],
  );
  if (details.length > 0) {
    statements.push(
      `INSERT INTO ${TABLE} (kind, slug, row)\n` +
        `SELECT 'detail', p.slug, to_jsonb(f) FROM "FragranceDetail" f\n` +
        `JOIN "Product" p ON p.id = f."productId"\n` +
        `JOIN (VALUES\n${values(details)}\n) AS v (slug, rating, longevity, sillage, reviews, gender, year, concentration)\n` +
        `  ON v.slug = p.slug AND f."avgRating" = v.rating AND f."avgLongevity" = v.longevity\n` +
        `  AND f."avgSillage" = v.sillage AND f."reviewsCount" = v.reviews AND f."votesCount" = 0\n` +
        `  AND f.gender = v.gender AND f."releaseYear" IS NOT DISTINCT FROM v.year::int\n` +
        `  AND f.concentration IS NOT DISTINCT FROM v.concentration::text`,
      `UPDATE "FragranceDetail" f SET "avgRating" = 0, "avgLongevity" = 0, "avgSillage" = 0,\n` +
        `  "reviewsCount" = 0, gender = 'unisex', "releaseYear" = NULL, concentration = NULL,\n` +
        `  "loveBreakdown" = '{}', "seasonsBreakdown" = '{}', "timeBreakdown" = '{}'\n` +
        `FROM ${TABLE} r WHERE r.kind = 'detail' AND f.id = (r.row->>'id')::int`,
    );
  }

  const descriptions = goods.flatMap(({ row, descriptionHash }) =>
    descriptionHash ? [[row.slug, descriptionHash]] : [],
  );
  if (descriptions.length > 0) {
    statements.push(
      `INSERT INTO ${TABLE} (kind, slug, row)\n` +
        `SELECT 'product', p.slug, to_jsonb(p) FROM "Product" p\n` +
        `JOIN (VALUES\n${values(descriptions)}\n) AS v (slug, hash)\n` +
        `  ON v.slug = p.slug AND md5(p.description::text) = v.hash`,
      `UPDATE "Product" p SET description = NULL, "updatedAt" = NOW()\n` +
        `FROM ${TABLE} r WHERE r.kind = 'product' AND p.id = (r.row->>'id')::int`,
    );
  }
  return statements.length > 1 ? statements : [];
};

const rollback = (): string[] => [
  ...[
    ['note', 'ProductNote'],
    ['accord', 'ProductAccord'],
    ['perfumer', 'ProductPerfumer'],
    ['image', 'ProductImage'],
  ].map(
    ([kind, table]) =>
      `INSERT INTO "${table}"\n` +
      `SELECT b.* FROM ${TABLE} r, jsonb_populate_record(NULL::"${table}", r.row) b WHERE r.kind = '${kind}'`,
  ),
  `UPDATE "FragranceDetail" f SET "avgRating" = b."avgRating", "avgLongevity" = b."avgLongevity",\n` +
    `  "avgSillage" = b."avgSillage", "reviewsCount" = b."reviewsCount", gender = b.gender,\n` +
    `  "releaseYear" = b."releaseYear", concentration = b.concentration, "loveBreakdown" = b."loveBreakdown",\n` +
    `  "seasonsBreakdown" = b."seasonsBreakdown", "timeBreakdown" = b."timeBreakdown"\n` +
    `FROM ${TABLE} r, jsonb_populate_record(NULL::"FragranceDetail", r.row) b\n` +
    `WHERE r.kind = 'detail' AND f.id = b.id`,
  `UPDATE "Product" p SET description = b.description, "updatedAt" = b."updatedAt"\n` +
    `FROM ${TABLE} r, jsonb_populate_record(NULL::"Product", r.row) b\n` +
    `WHERE r.kind = 'product' AND p.id = b.id`,
  `DROP TABLE ${TABLE}`,
];

const file = (statements: readonly string[]): string =>
  `BEGIN;\n${statements.map((s) => `${s};`).join('\n')}\nCOMMIT;\n`;

const audit = (goods: readonly Good[]): string => {
  const table = (rows: readonly Good[]): string[] => [
    '| slug | name | named perfume | rating / longevity / sillage / votes | gender, year, conc. | notes | accords | perfumers | scraped description | photo |',
    '|---|---|---|---|---|---|---|---|---|---|',
    ...rows.map(({ row, own, wrong, detail: f, wrongImage }) => {
      const keep = (key: keyof Profile): string => {
        if (own[key].length === 0) return '–';
        return wrong[key].length > 0
          ? `remove ${own[key].length}: ${own[key].join(', ')}`
          : `keep ${own[key].length}`;
      };
      const description = resolveLocaleText(row.description, 'en');
      const photo = row.images.length > 0 ? 'kept' : 'none';
      return `| ${[
        row.slug,
        resolveLocaleText(row.name, 'ru'),
        getSeparateFormat(row.slug)?.inspiredBy ?? '–',
        f
          ? `${Number(f.avgRating)} / ${Number(f.avgLongevity)} / ${Number(f.avgSillage)} / ${f.reviewsCount}`
          : '–',
        f ? [f.gender, f.releaseYear, f.concentration].filter(Boolean).join(', ') : '–',
        keep('notes'),
        keep('accords'),
        keep('perfumers'),
        description ? `${description.slice(0, 70).replace(/\|/g, '/')}…` : '–',
        wrongImage ? `REMOVE: ${wrongImage.shows}` : photo,
      ].join(' | ')} |`;
    }),
  ];
  const named = goods.filter(({ row }) => getSeparateFormat(row.slug)?.copiedProfile);
  const house = goods.filter(({ row }) => !getSeparateFormat(row.slug)?.copiedProfile);
  return [
    '# Goods that are not perfumes: imported perfume data',
    '',
    `## Named after no perfume (${house.length}): everything goes`,
    '',
    ...table(house),
    '',
    `## Made after a named perfume (${named.length}): the perfume's own data stays`,
    '',
    ...table(named),
    '',
  ].join('\n');
};

const main = async (): Promise<void> => {
  const goods = await load();
  const statements = forward(goods);
  const total = (key: keyof Profile): number =>
    goods.reduce((sum, { wrong }) => sum + wrong[key].length, 0);

  console.log(`${goods.length} goods (${goodsSlugs.length} listed)`);
  for (const { row, wrong, detail, descriptionHash, wrongImage } of goods) {
    const parts = [
      detail ? 'ratings' : '',
      descriptionHash ? 'description' : '',
      ...(['notes', 'accords', 'perfumers'] as const).map((key) =>
        wrong[key].length > 0 ? `${wrong[key].length} ${key}` : '',
      ),
      wrongImage ? `photo of ${wrongImage.shows}` : '',
    ].filter(Boolean);
    if (parts.length > 0) console.log(`   ${row.slug.padEnd(36)} ${parts.join(', ')}`);
  }
  console.log(
    `\nto clear: ${goods.filter((g) => g.detail).length} details, ` +
      `${goods.filter((g) => g.descriptionHash).length} descriptions, ${total('notes')} notes, ` +
      `${total('accords')} accords, ${total('perfumers')} perfumers, ` +
      `${goods.filter((g) => g.wrongImage).length} photos`,
  );
  if (statements.length === 0) {
    console.log('nothing to do');
    return;
  }

  if (emitSql || emitAudit) mkdirSync(outDir, { recursive: true });
  if (emitSql) {
    writeFileSync(join(outDir, 'clear-goods-profiles.sql'), file(statements), 'utf8');
    writeFileSync(join(outDir, 'clear-goods-profiles.rollback.sql'), file(rollback()), 'utf8');
    console.log('\nwrote scripts/out/clear-goods-profiles.sql and .rollback.sql');
  }
  if (emitAudit) {
    writeFileSync(join(outDir, 'goods-profile-audit.md'), audit(goods), 'utf8');
    console.log('wrote scripts/out/goods-profile-audit.md');
  }

  if (!apply) {
    console.log('\ndry run — pass --apply to write');
    return;
  }
  await db.$transaction(statements.map((statement) => db.$executeRawUnsafe(statement)));
  console.log('\napplied');
};

main()
  .catch((error: unknown) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => db.$disconnect());
