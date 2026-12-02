import Link from 'next/link';
import { useTranslations } from 'next-intl';
import {
  BookOpen,
  Boxes,
  FlaskConical,
  Gift,
  Heart,
  MapPin,
  Search,
  ShoppingBag,
  Sparkles,
  Tag,
  Truck,
  UserRound,
  type LucideIcon,
} from 'lucide-react';

import { LocaleSwitcher } from '@/components/locale-switcher';
import { CartCountBadge } from '@/components/cart/cart-count-badge';
import { LaborLogo } from '@/components/brand/labor-logo';
import type { accountNavigation } from '@/lib/account-navigation';
import { SiteMenu } from '@/components/site-menu';

// Site chrome. On a phone: menu and language left, the wordmark centred, search and
// cart right — every target 44 × 44. From lg a second row lists the shop's
// pages under the wordmark and stays pinned on scroll. Server-safe: useTranslations works in RSC under
// NextIntlClientProvider. All links are locale-prefixed.
export function SiteHeader({
  locale,
  account,
}: {
  locale: string;
  account: ReturnType<typeof accountNavigation>;
}) {
  const t = useTranslations('nav');
  const b = useTranslations('brand');
  const href = (path: string) => `/${locale}${path}`;

  const item = (path: string, label: string, Icon: LucideIcon) => ({
    href: href(path),
    label,
    icon: <Icon aria-hidden="true" className="size-3.5 shrink-0" strokeWidth={1.45} />,
  });
  const pages = [
    item('/catalog', t('shop'), ShoppingBag),
    item('/brands', t('brands'), Boxes),
    item('/notes', t('notes'), BookOpen),
    item('/perfumers', t('perfumers'), FlaskConical),
    item('/find-your-perfume', t('finder'), Sparkles),
    item('/delivery', t('delivery'), Truck),
  ];
  const sets = item('/sets', t('sets'), Gift);
  const campaigns = item('/campaigns', t('campaigns'), Tag);
  const menuPages = [
    { ...item('', account.label, UserRound), href: account.href },
    ...pages,
    sets,
    campaigns,
    item('/wishlist', t('wishlist'), Heart),
    item('/contacts', t('contacts'), MapPin),
  ];
  // The desktop category row. Delivery stays in the menu: it is a service
  // page, not a shelf. Campaigns only fits from xl, in every locale.
  const navPages = [
    ...pages.slice(0, 5).map((page) => ({ ...page, wide: false })),
    { ...sets, wide: false },
    { ...campaigns, wide: true },
  ];

  // Solid, not frosted. A translucent blurred bar is the one texture the shop
  // has nowhere — the island is a single opaque surface, and the header is the
  // screen's version of it. The hairline does the separating.
  //
  // From lg the header is two rows: the wordmark row (5rem) and the category
  // row. `-top-20` pins it 5rem above the viewport, so on scroll the wordmark
  // row slides away and the category row — menu, pages, search, wishlist,
  // cart — stays. Pure CSS: no listener, no height change, no content jump.
  // The category row spans the full width (px-36 keeps it clear of the menu
  // button and the three icons that share its cell), so the wordmark row's
  // side columns are sized by their own content. Every element is rendered
  // once and moved between rows with grid placement (`lg:contents` lifts a wrapper's children into the grid), so the
  // cart badge does not fetch twice.
  return (
    <header className="border-border bg-background sticky top-0 z-40 border-b lg:-top-20">
      <div className="grid h-16 grid-cols-[88px_1fr_88px] items-center px-1.5 md:container md:h-20 md:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] lg:h-auto lg:grid-rows-[5rem_3rem]">
        <div
          aria-hidden="true"
          className="border-border hidden lg:col-span-full lg:row-start-2 lg:block lg:h-full lg:border-t"
        />
        <div className="flex items-center lg:contents">
          <div className="flex lg:col-start-1 lg:row-start-2">
            <SiteMenu items={menuPages} openLabel={t('menu')} closeLabel={t('closeMenu')} />
          </div>
          <div className="lg:col-start-1 lg:row-start-1">
            <LocaleSwitcher />
          </div>
        </div>

        <Link
          href={href('')}
          aria-label={b('name')}
          className="flex justify-center lg:col-start-2 lg:row-start-1"
        >
          <LaborLogo />
        </Link>

        <nav className="hidden items-center justify-center gap-5 text-xs font-medium lg:col-span-full lg:row-start-2 lg:flex lg:px-36 xl:gap-6">
          {navPages.map((page) => (
            <Link
              key={page.href}
              href={page.href}
              className={`min-h-11 items-center gap-1 whitespace-nowrap hover:underline hover:underline-offset-4 ${page.wide ? 'hidden xl:inline-flex' : 'inline-flex'}`}
            >
              {page.icon}
              {page.label}
            </Link>
          ))}
        </nav>

        <div className="flex items-center justify-end lg:contents">
          <Link
            href={account.href}
            className="hidden min-h-11 items-center gap-2 px-3 text-sm font-medium md:inline-flex lg:col-start-3 lg:row-start-1 lg:justify-self-end"
          >
            <UserRound className="h-[18px] w-[18px]" strokeWidth={1.3} />
            <span className="hidden xl:inline">{account.label}</span>
            <span className="xl:hidden">{account.shortLabel}</span>
          </Link>
          <div className="flex items-center justify-end lg:col-start-3 lg:row-start-2">
            <Link
              href={href('/search')}
              aria-label={t('search')}
              className="flex h-11 w-11 items-center justify-center"
            >
              <Search className="h-[18px] w-[18px]" strokeWidth={1.3} />
            </Link>
            {/* md+ only: the phone's right column holds two 44 px targets, and
                the menu carries the wishlist there. */}
            <Link
              href={href('/wishlist')}
              aria-label={t('wishlist')}
              className="hidden h-11 w-11 items-center justify-center md:flex"
            >
              <Heart className="h-[18px] w-[18px]" strokeWidth={1.3} />
            </Link>
            <Link
              href={href('/cart')}
              aria-label={t('cart')}
              className="relative flex h-11 w-11 items-center justify-center"
            >
              <ShoppingBag className="h-[18px] w-[18px]" strokeWidth={1.3} />
              <CartCountBadge />
            </Link>
          </div>
        </div>
      </div>
    </header>
  );
}
