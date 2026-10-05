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
 * Pill tabs for the main areas of ReuseVU (marketplace, housing, lost and
 * found) followed
 * by quick category links. Scrolls sideways on mobile.
 *
 * @returns {JSX.Element} The tab row.
 */
export function SectionTabs() {
    const tabCategories = CATEGORIES.filter((category) =>
        TAB_CATEGORY_SLUGS.includes(category.slug)
    );

    return (
        <div className="border-b border-gray-100 bg-white">
            <div className="mx-auto flex max-w-7xl items-center gap-2 overflow-x-auto px-4 py-3 scrollbar-hide sm:px-6 lg:px-8">
                <a
                    href={PLATFORM_LINKS.marketplace}
                    className="flex shrink-0 items-center gap-1.5 rounded-full bg-ink px-4 py-2 text-sm font-semibold text-white"
                >
                    <ShoppingBag className="h-4 w-4" />
                    Marketplace
                </a>
                <a
                    href={PLATFORM_LINKS.housing}
                    className="flex shrink-0 items-center gap-1.5 rounded-full border border-gray-200 px-4 py-2 text-sm font-semibold text-ink transition-colors hover:border-ink"
                >
                    <Home className="h-4 w-4" />
                    Housing
                </a>
                <a
                    href={PLATFORM_LINKS.lostFound}
                    className="flex shrink-0 items-center gap-1.5 rounded-full border border-gray-200 px-4 py-2 text-sm font-semibold text-ink transition-colors hover:border-ink"
                >
                    <PackageSearch className="h-4 w-4" />
                    Lost & Found
                    <span className="rounded-full bg-lime px-1.5 py-0.5 text-[10px] font-bold uppercase leading-none">
                        New
                    </span>
                </a>

                <span
                    className="mx-2 h-6 w-px shrink-0 bg-gray-200"
                    aria-hidden="true"
                />

                {tabCategories.map((category) => (
                    <a
                        key={category.slug}
                        href={getCategoryUrl(category.slug)}
                        className="shrink-0 px-3 py-2 text-sm text-gray-700 transition-colors hover:text-ink hover:underline hover:decoration-gold hover:decoration-2 hover:underline-offset-8"
                    >
                        {category.label}
                    </a>
                ))}
            </div>
        </div>
    );
}
