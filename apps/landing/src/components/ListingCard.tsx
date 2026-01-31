import Image from 'next/image';
import type { Listing } from '@/types/listing';
import { CATEGORIES } from '@/lib/constants';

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
        <div className="group cursor-pointer">
            <div className="rounded-xl border border-gray-200 overflow-hidden transition-all duration-300 ease-out hover:shadow-xl hover:border-accent/50 hover:-translate-y-2 hover:scale-[1.02] hover:bg-accent/5">
                {/* Image */}
                <div className="relative aspect-4/5 bg-gray-100 overflow-hidden">
                    <Image
                        src={imageUrl}
                        alt={'Listing image'}
                        fill
                        className="object-cover transition-transform duration-300 group-hover:scale-110"
                        sizes="(max-width: 768px) 80vw, (max-width: 1200px) 40vw, 300px"
                        unoptimized={
                            imageUrl.includes('groupme.com') ||
                            imageUrl.includes('cloudfront.net')
                        }
                    />
                    {/* Free badge */}
                    {isFree && (
                        <div className="absolute top-2 left-2 bg-accent text-black text-xs font-semibold px-2 py-1 rounded">
                            FREE
                        </div>
                    )}
                </div>

                {/* Content */}
                <div className="p-3">
                    {/* Title */}
                    <h3 className="font-semibold text-sm line-clamp-2 mb-2 min-h-10">
                        {listing.title}
                    </h3>

                    {/* Price */}
                    <p className="text-lg font-bold mb-2">
                        {isFree
                            ? 'FREE'
                            : isBestOffer
                              ? 'Best Offer'
                              : `$${listing.price}`}
                    </p>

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
        </div>
    );
}
