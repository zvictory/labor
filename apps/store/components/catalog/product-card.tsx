import Link from 'next/link';
import Image from 'next/image';
import { useTranslations } from 'next-intl';

import type { ProductCardDTO } from '@/lib/catalog/types';
import { formatUzs } from '@/lib/money';
import { StarRating } from '@/components/catalog/star-rating';
import { AddToCartIcon } from '@/components/cart/add-to-cart';
import { WishlistButton } from '@/components/wishlist/wishlist-button';
import { NoteOrbit } from '@/components/catalog/note-orbit';

// The screen form of the shop's 24 × 32 mm tester label: code line, name,
// accord, tick scale, price. Same four rows, same order, same mono face — so
// the bottle a customer picks up off the island and the card they open on their
// phone are recognisably the same object.
//
// Gone on purpose: the coloured accord badge (70/20/10), rounded corners and
// the shadow (nothing on a laboratory label is raised or rounded). The stars
// are drawn in the label's own two colours rather than gold — see
// components/catalog/star-rating.tsx — and the vote count beside them on the
// product page says whose votes they are. When the product has at least three
// notes with a picture — the ones its product page shows — they orbit the bottle
// on hover or focus.

export const ProductCard = ({ product, locale }: { product: ProductCardDTO; locale: string }) => {
  const t = useTranslations('product');
  const tpdp = useTranslations('pdp');
  const hasImage = Boolean(product.image);
  const codeLine = [
    product.brand,
    product.concentration,
    product.package_size
      ? tpdp(product.package_size.unit === 'g' ? 'packageGrams' : 'packageMl', {
          amount: product.package_size.amount,
        })
      : product.volume_ml
        ? t('volumeShort', { ml: product.volume_ml })
        : null,
  ]
    .filter(Boolean)
    .join(' · ');
  const orbit = product.orbit ?? [];

  return (
    <div
      data-orbit-card
      className="group border-hairline bg-background hover:border-graphite dark:border-gunmetal dark:hover:border-offwhite relative border transition-colors duration-200"
    >
      <div className="absolute top-3 right-3 z-10 flex flex-col gap-2">
        <AddToCartIcon productId={product.id} locale={locale} />
        <WishlistButton productId={product.id} />
      </div>

      <Link href={`/${locale}/product/${product.slug}`} className="flex h-full flex-col">
        <div className="border-hairline dark:border-gunmetal relative aspect-[3/4] w-full overflow-hidden border-b">
          {hasImage ? (
            <>
              <Image
                src={product.image}
                alt={product.name}
                fill
                sizes="(min-width:1024px) 25vw, (min-width:640px) 33vw, 50vw"
                className={`z-[1] object-contain p-6 mix-blend-multiply dark:mix-blend-normal ${
                  orbit.length > 0
                    ? 'transition-[scale] duration-500 ease-[cubic-bezier(.22,1,.36,1)] group-focus-within:scale-[.72] group-hover:scale-[.72] motion-reduce:transition-none'
                    : ''
                }`}
              />
              {orbit.length > 0 && <NoteOrbit notes={orbit} />}
            </>
          ) : (
            <div className="flex h-full w-full items-center justify-center">
              <span className="text-muted-foreground font-mono text-xs leading-4 tracking-[0.16em] uppercase">
                {product.brand}
              </span>
            </div>
          )}
        </div>

        <div className="flex flex-1 flex-col gap-2 p-3 md:p-4">
          <p className="text-muted-foreground font-mono text-xs leading-4 tracking-[0.12em] uppercase">
            {codeLine}
          </p>

          <p className="line-clamp-2 min-h-10 text-sm leading-5 font-semibold tracking-[-0.01em]">
            {product.name}
          </p>

          <p className="text-muted-foreground text-xs leading-4">
            {product.top_accord?.name ?? ' '}
          </p>

          {product.votes_count > 0 ? (
            <StarRating
              value={product.avg_rating}
              label={tpdp('rating')}
              size="sm"
              className="pt-0.5"
            />
          ) : null}

          {/* Two cells that must never break mid-value: at 2-up on a phone the
              row folds into two clean lines instead of splitting the price. */}
          <div className="border-hairline dark:border-gunmetal mt-auto flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 border-t pt-2 font-mono">
            <span className="text-muted-foreground text-xs leading-4 tracking-[0.12em] whitespace-nowrap uppercase">
              {product.votes_count > 0 ? t('votes', { count: product.votes_count }) : t('inStore')}
            </span>
            <span className="text-foreground text-sm font-semibold whitespace-nowrap">
              {formatUzs(product.price, locale)}
            </span>
          </div>
        </div>
      </Link>
    </div>
  );
};
