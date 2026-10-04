import Image from 'next/image';
import Link from 'next/link';
import type { Listing } from '@/types/listing';
import { CATEGORIES } from '@/lib/constants';
import { appConfig } from '@/lib/config';

interface ListingCardProps {
    listing: Listing;
}

/**
 * Calculate relative time from Unix timestamp
 * Handles both seconds and milliseconds timestamps
 */
function getRelativeTime(timestamp: number): string {
    // Convert milliseconds to seconds if needed (timestamps after year 2000 in ms are > 1 trillion)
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
 * Listing card component for the carousel
 * Image-first layout with title, price, category badge, and time
 */
export function ListingCard({ listing }: ListingCardProps) {
    const imageUrl =
        listing.image_urls?.[0] || 'https://placehold.co/600x400.png';
    const isFree = listing.price === 0;
    const isBestOffer = listing.price === null;
    const category = CATEGORIES.find((c) =>
        listing.productCategory?.includes(c.slug)
    );

    return (
        <Link
            href={`${appConfig.platformBaseUrl}`}
            className="group cursor-pointer block"
        >
            <div className="transition-transform duration-300 ease-out hover:-translate-y-1.5">
                {/* Image */}
                <div className="relative aspect-4/5 bg-gray-100 overflow-hidden rounded-2xl">
                    <Image
                        src={imageUrl}
                        alt={listing.title || 'Listing image'}
                        fill
                        className="object-cover transition-transform duration-500 group-hover:scale-105"
                        sizes="(max-width: 768px) 80vw, (max-width: 1200px) 40vw, 300px"
                        unoptimized
                    />
                    {/* Price tag */}
                    <div className="absolute bottom-3 left-3 rounded-full bg-lime px-3 py-1 font-display text-base font-extrabold text-ink shadow-md">
                        {isFree
                            ? 'FREE'
                            : isBestOffer
                              ? 'Best Offer'
                              : `$${listing.price}`}
                    </div>
                </div>

                {/* Content */}
                <div className="pt-3 px-1">
                    {/* Title */}
                    <h3 className="font-semibold text-sm line-clamp-2 mb-2 min-h-10 text-ink">
                        {listing.title}
                    </h3>

                    {/* Footer: Category + Time */}
                    <div className="flex items-center justify-between text-xs text-gray-600">
                        {category && (
                            <span className="px-2 py-1 bg-gray-100 rounded-full">
                                {category.label}
                            </span>
                        )}
                        <span>{getRelativeTime(listing.created_at)}</span>
                    </div>
                </div>
            </div>
        </Link>
    );
}
