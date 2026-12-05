import Image from 'next/image';
import Link from 'next/link';
import type { Listing } from '@/types/listing';
import { CATEGORIES } from '@/lib/constants';
import { appConfig } from '@/lib/config';

interface ListingCardProps {
    listing: Listing;
}

/**
 * Calculate relative time from Unix timestamp.
 * Handles both seconds and milliseconds timestamps.
 *
 * @param {number} timestamp - Unix timestamp in seconds or milliseconds.
 * @returns {string} Compact relative time label.
 */
function getRelativeTime(timestamp: number): string {
    const normalizedTimestamp =
        timestamp > 1000000000000 ? Math.floor(timestamp / 1000) : timestamp;
    const now = Date.now() / 1000;
    const diff = now - normalizedTimestamp;

    if (diff < 60) return 'Just now';
    if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
    if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`;
    if (diff < 604800) return `${Math.floor(diff / 86400)}d ago`;
    return `${Math.floor(diff / 604800)}w ago`;
}

/**
 * Clean marketplace card for the landing page live listings carousel,
 * matching the platform's visual hierarchy.
 *
 * @param {ListingCardProps} props - Component props.
 * @returns {JSX.Element} The listing card.
 */
export function ListingCard({ listing }: ListingCardProps) {
    const imageUrl =
        listing.image_urls?.[0] || 'https://placehold.co/600x400.png';
    const isFree = listing.price === 0;
    const isBestOffer = listing.price === null || listing.price === undefined;
    const category = CATEGORIES.find((c) =>
        listing.productCategory?.includes(c.slug)
    );
    const listingUrlId = listing.id?.includes(':')
        ? listing.id.split(':').pop()
        : listing.id;
    const href = listingUrlId
        ? `${appConfig.platformBaseUrl}/listing/${listingUrlId}`
        : `${appConfig.platformBaseUrl}`;

    return (
        <Link
            href={href}
            className="group flex h-full flex-col overflow-hidden rounded-xl border border-border bg-surface transition-all duration-200 hover:border-border-strong hover:shadow-[0_8px_24px_rgba(22,21,19,0.06)]"
        >
            <div className="relative aspect-square overflow-hidden bg-surface-subtle">
                <Image
                    src={imageUrl}
                    alt={listing.title || 'Listing image'}
                    fill
                    className="object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                    sizes="(max-width: 768px) 60vw, 260px"
                    unoptimized
                />
                <div
                    className="pointer-events-none absolute inset-0 ring-1 ring-inset ring-black/5"
                    aria-hidden="true"
                />
            </div>

            <div className="flex flex-1 flex-col p-3.5">
                <div className="flex items-baseline justify-between gap-2">
                    <span
                        className={`font-display text-base font-semibold tabular-nums ${
                            isFree
                                ? 'text-[#265d34]'
                                : isBestOffer
                                  ? 'text-ink-muted'
                                  : 'text-ink'
                        }`}
                    >
                        {isFree
                            ? 'Free'
                            : isBestOffer
                              ? 'Best Offer'
                              : `$${listing.price.toLocaleString()}`}
                    </span>
                    <span className="shrink-0 text-xs text-ink-subtle">
                        {getRelativeTime(listing.created_at)}
                    </span>
                </div>

                <h3 className="mt-1 line-clamp-2 text-sm font-medium leading-snug text-ink group-hover:text-gold-deep">
                    {listing.title}
                </h3>

                {category && (
                    <div className="mt-auto pt-2.5">
                        <span className="inline-block rounded-full bg-surface-subtle px-2.5 py-0.5 text-[11px] font-medium text-ink-muted">
                            {category.label}
                        </span>
                    </div>
                )}
            </div>
        </Link>
    );
}
