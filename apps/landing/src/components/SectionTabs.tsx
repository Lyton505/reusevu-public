import { Home, PackageSearch, ShoppingBag } from 'lucide-react';
import { CATEGORIES, PLATFORM_LINKS, getCategoryUrl } from '@/lib/constants';

const TAB_CATEGORY_SLUGS = [
    'electronics',
    'furniture',
    'clothing',
    'textbooks',
    'appliances',
    'sports-equipment',
    'vehicles',
    'games',
];

/**
 * Horizontal navigation bar for the three ReuseVU areas (Marketplace,
 * Housing, Lost & Found) and quick category shortcuts, with a clean edge
 * fade mask so items never clip harshly.
 *
 * @returns {JSX.Element} The section tab strip.
 */
export function SectionTabs() {
    const tabCategories = CATEGORIES.filter((category) =>
        TAB_CATEGORY_SLUGS.includes(category.slug)
    );

    return (
        <div className="border-b border-border bg-surface">
            <div className="relative mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
                <div className="flex items-center gap-2 overflow-x-auto py-2.5 pr-8 scrollbar-hide">
                    <a
                        href={PLATFORM_LINKS.marketplace}
                        className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-ink px-3.5 py-1.5 text-sm font-medium text-white transition-colors hover:bg-ink/90"
                    >
                        <ShoppingBag className="h-3.5 w-3.5" />
                        Marketplace
                    </a>
                    <a
                        href={PLATFORM_LINKS.housing}
                        className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-border bg-surface px-3.5 py-1.5 text-sm font-medium text-ink transition-colors hover:border-border-strong hover:bg-surface-subtle"
                    >
                        <Home className="h-3.5 w-3.5 text-ink-muted" />
                        Housing
                    </a>
                    <a
                        href={PLATFORM_LINKS.lostFound}
                        className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-border bg-surface px-3.5 py-1.5 text-sm font-medium text-ink transition-colors hover:border-border-strong hover:bg-surface-subtle"
                    >
                        <PackageSearch className="h-3.5 w-3.5 text-ink-muted" />
                        Lost &amp; Found
                    </a>

                    <span
                        className="mx-1.5 h-5 w-px shrink-0 bg-border"
                        aria-hidden="true"
                    />

                    {tabCategories.map((category) => (
                        <a
                            key={category.slug}
                            href={getCategoryUrl(category.slug)}
                            className="shrink-0 rounded-full px-3 py-1.5 text-sm text-ink-muted transition-colors hover:bg-surface-subtle hover:text-ink"
                        >
                            {category.label}
                        </a>
                    ))}
                </div>

                {/* Right edge fade so horizontal overflow never slices labels abruptly */}
                <div
                    className="pointer-events-none absolute inset-y-0 right-4 w-10 bg-linear-to-l from-surface to-transparent sm:right-6 lg:right-8"
                    aria-hidden="true"
                />
            </div>
        </div>
    );
}
