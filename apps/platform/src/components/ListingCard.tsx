'use client';

import { useState, useCallback, useEffect } from 'react';
import Image from 'next/image';
import { useRouter } from 'next/navigation';
import useEmblaCarousel from 'embla-carousel-react';
import { ChevronLeft, ChevronRight, Heart } from 'lucide-react';
import type { Listing } from '@reusevu/shared-types';

interface ListingCardProps {
    listing: Listing;
    /** Show carousel on desktop (default: true) */
    showCarousel?: boolean;
    /** Priority loading for LCP optimization (default: false) */
    priority?: boolean;
}

/**
 * Format Unix timestamp to friendly relative time
 * Handles both seconds and milliseconds timestamps
 * @param timestamp - Unix timestamp (seconds or milliseconds)
 * @returns Friendly time string (e.g., "2h ago", "3 days ago", "2 weeks ago")
 */
function formatRelativeTime(timestamp: number): string {
    // Convert milliseconds to seconds if needed (timestamps after year 2000 in ms are > 1 trillion)
    const normalizedTimestamp =
        timestamp > 1000000000000 ? Math.floor(timestamp / 1000) : timestamp;
    const now = Math.floor(Date.now() / 1000);
    const diff = now - normalizedTimestamp;

    const minutes = Math.floor(diff / 60);
    const hours = Math.floor(diff / 3600);
    const days = Math.floor(diff / 86400);

    if (minutes < 60) {
        return `${minutes} min${minutes !== 1 ? 's' : ''} ago`;
    }

    if (hours < 24) {
        return `${hours} hour${hours !== 1 ? 's' : ''} ago`;
    }

    if (days === 1) {
        return 'yesterday';
    }

    if (days < 7) {
        return `${days} day${days !== 1 ? 's' : ''} ago`;
    }

    if (days < 30) {
        const weeks = Math.floor(days / 7);
        return `${weeks} week${weeks > 1 ? 's' : ''} ago`;
    }

    if (days < 365) {
        const months = Math.floor(days / 30);
        return `${months} month${months > 1 ? 's' : ''} ago`;
    }

    return '1+ year ago';
}

/**
 * Format price - show 'FREE' for 0, 'Best Offer' for null, or price
 */
function formatPrice(price: number | null): string {
    if (price === null) {
        return 'Best Offer';
    }
    if (price === 0) {
        return 'FREE';
    }
    return `$${price}`;
}

/**
 * Get listing URL ID from source_id (strip first 2 digits)
 */
function getListingUrlId(sourceId: string): string {
    return sourceId.slice(2);
}

export function ListingCard({
    listing,
    showCarousel = true,
    priority = false,
}: ListingCardProps) {
    const router = useRouter();
    const [isFavorited, setIsFavorited] = useState(false);
    const [emblaRef, emblaApi] = useEmblaCarousel({ loop: false });
    const [selectedIndex, setSelectedIndex] = useState(0);
    const [canScrollPrev, setCanScrollPrev] = useState(false);
    const [canScrollNext, setCanScrollNext] = useState(false);

    const hasMultipleImages = listing.image_urls.length > 1;
    const showCarouselControls = showCarousel && hasMultipleImages;

    const scrollPrev = useCallback(
        (e: React.MouseEvent) => {
            e.stopPropagation();
            emblaApi?.scrollPrev();
        },
        [emblaApi]
    );

    const scrollNext = useCallback(
        (e: React.MouseEvent) => {
            e.stopPropagation();
            emblaApi?.scrollNext();
        },
        [emblaApi]
    );

    const onSelect = useCallback(() => {
        if (!emblaApi) return;
        setSelectedIndex(emblaApi.selectedScrollSnap());
        setCanScrollPrev(emblaApi.canScrollPrev());
        setCanScrollNext(emblaApi.canScrollNext());
    }, [emblaApi]);

    useEffect(() => {
        if (!emblaApi) return;
        onSelect();
        emblaApi.on('select', onSelect);
        emblaApi.on('reInit', onSelect);
    }, [emblaApi, onSelect]);

    const handleCardClick = () => {
        const urlId = getListingUrlId(listing.source_id);
        router.push(`/listing/${urlId}`);
    };

    const handleFavoriteClick = (e: React.MouseEvent) => {
        e.stopPropagation();
        setIsFavorited(!isFavorited);
        // TODO: Implement favorite functionality with backend
    };

    return (
        <div
            onClick={handleCardClick}
            className="group cursor-pointer bg-white rounded-xl overflow-hidden border border-gray-200 shadow-sm hover:shadow-md transition-shadow duration-200"
        >
            {/* Image Section */}
            <div className="relative aspect-square bg-[#f6f6f6]">
                {showCarouselControls ? (
                    // Desktop: Carousel
                    <>
                        <div ref={emblaRef} className="overflow-hidden h-full">
                            <div className="flex h-full">
                                {listing.image_urls.map((url, index) => (
                                    <div
                                        key={index}
                                        className="flex-[0_0_100%] min-w-0 relative"
                                    >
                                        <Image
                                            src={url}
                                            alt={`${listing.title} - Image ${index + 1}`}
                                            fill
                                            className="object-cover"
                                            sizes="(max-width: 768px) 50vw, 25vw"
                                            priority={priority && index === 0}
                                            unoptimized={url.includes(
                                                'cloudfront.net'
                                            )}
                                        />
                                    </div>
                                ))}
                            </div>
                        </div>

                        {/* Carousel Controls */}
                        {canScrollPrev && (
                            <button
                                onClick={scrollPrev}
                                className="absolute left-2 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-white/90 hover:bg-white flex items-center justify-center shadow-md opacity-0 group-hover:opacity-100 transition-opacity z-10"
                                aria-label="Previous image"
                            >
                                <ChevronLeft className="w-5 h-5 text-gray-800" />
                            </button>
                        )}
                        {canScrollNext && (
                            <button
                                onClick={scrollNext}
                                className="absolute right-2 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-white/90 hover:bg-white flex items-center justify-center shadow-md opacity-0 group-hover:opacity-100 transition-opacity z-10"
                                aria-label="Next image"
                            >
                                <ChevronRight className="w-5 h-5 text-gray-800" />
                            </button>
                        )}

                        {/* Dots Indicator */}
                        <div className="absolute bottom-2 left-1/2 -translate-x-1/2 flex gap-1.5 z-10">
                            {listing.image_urls.map((_, index) => (
                                <div
                                    key={index}
                                    className={`w-1.5 h-1.5 rounded-full transition-colors ${
                                        index === selectedIndex
                                            ? 'bg-white'
                                            : 'bg-white/50'
                                    }`}
                                />
                            ))}
                        </div>
                    </>
                ) : (
                    // Mobile or single image: Show first image only
                    <Image
                        src={listing.image_urls[0]}
                        alt={listing.title}
                        fill
                        className="object-cover"
                        sizes="(max-width: 768px) 50vw, 25vw"
                        priority={priority}
                        unoptimized={listing.image_urls[0].includes(
                            'cloudfront.net'
                        )}
                    />
                )}

                {/* Favorite Button */}
                <button
                    onClick={handleFavoriteClick}
                    className="absolute top-2 right-2 w-9 h-9 rounded-full bg-white/90 hover:bg-white flex items-center justify-center shadow-sm z-10 transition-colors"
                    aria-label={
                        isFavorited
                            ? 'Remove from favorites'
                            : 'Add to favorites'
                    }
                >
                    <Heart
                        className={`w-5 h-5 transition-colors ${
                            isFavorited
                                ? 'fill-red-500 text-red-500'
                                : 'text-gray-600'
                        }`}
                    />
                </button>
            </div>

            {/* Content Section */}
            <div className="p-4">
                {/* Title */}
                <h3 className="font-semibold text-gray-900 line-clamp-2 mb-2 group-hover:text-gray-700 transition-colors">
                    {listing.title}
                </h3>

                {/* Price */}
                <div className="mb-2">
                    <span
                        className={`font-bold text-lg ${
                            listing.price === 0
                                ? 'text-emerald-600'
                                : listing.price === null
                                  ? 'text-blue-600'
                                  : 'text-gray-900'
                        }`}
                    >
                        {formatPrice(listing.price)}
                    </span>
                </div>

                {/* Metadata: Time and Condition */}
                <div className="flex items-center gap-2 text-sm text-gray-500">
                    <span>{formatRelativeTime(listing.created_at)}</span>
                    {listing.condition && (
                        <>
                            <span className="hidden md:inline">|</span>
                            <span className="hidden md:inline capitalize">
                                {listing.condition.replace('-', ' ')}
                            </span>
                        </>
                    )}
                </div>
            </div>
        </div>
    );
}
