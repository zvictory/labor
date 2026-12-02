'use client';

import { useEffect, useState, type ReactNode } from 'react';

import { useHydrated } from '@/lib/use-hydrated';
import Link from 'next/link';
import { Menu, X } from 'lucide-react';

// The phone header has room for four 44 px targets and the seal, so the pages
// sit behind one button. On desktop the same button, in the pinned category
// row, carries the pages that row has no room for (account, contacts, …). A plain panel
// under the header, not a drawer: nothing on the site slides in from a side.
export function SiteMenu({
  items,
  openLabel,
  closeLabel,
}: {
  items: { href: string; label: string; icon?: ReactNode }[];
  openLabel: string;
  closeLabel: string;
}) {
  const [open, setOpen] = useState(false);
  const ready = useHydrated();

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);

  return (
    <>
      <button
        type="button"
        aria-expanded={open}
        aria-controls="site-menu"
        aria-label={open ? closeLabel : openLabel}
        onClick={() => setOpen((o) => !o)}
        disabled={!ready}
        className="flex h-11 w-11 items-center justify-center"
      >
        {open ? (
          <X className="h-[22px] w-[22px]" strokeWidth={1.4} />
        ) : (
          <Menu className="h-[22px] w-[22px]" strokeWidth={1.4} />
        )}
      </button>

      {open && (
        <>
          {/* A tap anywhere below the panel closes it; the header stays live. */}
          <div
            aria-hidden="true"
            className="fixed inset-x-0 top-16 bottom-0 md:top-20 lg:top-12"
            onClick={() => setOpen(false)}
          />
          <nav
            id="site-menu"
            className="border-border bg-background absolute inset-x-0 top-full max-h-[calc(100dvh-4rem)] overflow-y-auto border-b md:max-h-[calc(100dvh-5rem)] lg:max-h-[calc(100dvh-8rem)]"
          >
            <ul className="container">
              {items.map((item) => (
                <li key={item.href} className="border-border border-b last:border-b-0">
                  <Link
                    href={item.href}
                    onClick={() => setOpen(false)}
                    className="flex min-h-12 items-center gap-3 text-base font-medium [&>svg]:size-4"
                  >
                    {item.icon}
                    {item.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        </>
      )}
    </>
  );
}
