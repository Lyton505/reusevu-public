'use client';

import { useState, useCallback, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Image from 'next/image';
import {
    Heart,
    ChevronLeft,
    ChevronRight,
    Camera,
    BadgeCheck,
} from 'lucide-react';
import useEmblaCarousel from 'embla-carousel-react';
import type { Listing } from '@reusevu/shared-types';
import { getListingUrlId } from '@/lib/utils/listings';
import { getStruckOriginalPrice } from '@/lib/utils/price';
import { useFavorites } from '@/context/FavoritesContext';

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

interface ListingCardProps {
    listing: Listing;
    showCarousel?: boolean;
    priority?: boolean;
}

/**
 * Individual listing card component
 * Displays listing image(s), title, price, and condition
 * Supports carousel on desktop, single image on mobile
 */
export function ListingCard({
    listing,
    showCarousel = true,
    priority = false,
}: ListingCardProps) {
    const router = useRouter();
    const struckOriginalPrice = getStruckOriginalPrice(listing);
    const { isFavorited, addToFavorites, removeFromFavorites } = useFavorites();
    const [emblaRef, emblaApi] = useEmblaCarousel({ loop: false });
    const [selectedIndex, setSelectedIndex] = useState(0);
    const [canScrollPrev, setCanScrollPrev] = useState(false);
    const [canScrollNext, setCanScrollNext] = useState(false);

    const imageUrls = listing.image_urls || [];
    const hasImages = imageUrls.length > 0;
    const hasMultipleImages = imageUrls.length > 1;
    const showCarouselControls = showCarousel && hasMultipleImages;
    const isListingFavorited = isFavorited(listing.id);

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

    const handleFavoriteClick = async (e: React.MouseEvent) => {
        e.stopPropagation();
        if (isListingFavorited) {
            // console.log('removing from favorites', listing.id);
            await removeFromFavorites(listing.id);
        } else {
            // console.log('adding to favorites', listing.id);
            await addToFavorites(listing.id);
        }
    };

    return (
        <div
            onClick={handleCardClick}
            className="group cursor-pointer bg-white rounded-xl overflow-hidden border border-gray-200 shadow-sm hover:shadow-md transition-shadow duration-200"
        >
            {/* Image Section */}
            <div className="relative aspect-square bg-[#f6f6f6]">
                {hasImages ? (
                    showCarouselControls ? (
                        // Desktop: Carousel with multiple images
                        <>
                            <div
                                ref={emblaRef}
                                className="overflow-hidden h-full"
                            >
                                <div className="flex h-full">
                                    {imageUrls.map((url, index) => (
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
                                                priority={
                                                    priority && index === 0
                                                }
                                                unoptimized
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
                                {imageUrls.map((_, index) => (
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
                        // Single image or mobile view
                        <Image
                            src={imageUrls[0]}
                            alt={listing.title}
                            fill
                            className="object-cover"
                            sizes="(max-width: 768px) 50vw, 25vw"
                            priority={priority}
                            unoptimized
                        />
                    )
                ) : (
                    // No images placeholder
                    <div className="absolute inset-0 flex items-center justify-center bg-gray-100">
                        <div className="text-center">
                            <Camera className="w-12 h-12 text-gray-300 mx-auto mb-2" />
                            <span className="text-sm text-gray-400">
                                No images
                            </span>
                        </div>
                    </div>
                )}

                {/* Favorite Button */}
                <button
                    onClick={handleFavoriteClick}
                    className="absolute top-2 right-2 w-9 h-9 rounded-full bg-white/90 hover:bg-white flex items-center justify-center shadow-sm z-10 transition-colors"
                    aria-label={
                        isListingFavorited
                            ? 'Remove from favorites'
                            : 'Add to favorites'
                    }
                >
                    <Heart
                        className={`w-5 h-5 transition-colors ${
                            isListingFavorited
                                ? 'fill-red-500 text-red-500'
                                : 'text-gray-600'
                        }`}
                    />
                </button>

                {/* SOLD Overlay */}
                {listing.status === 'sold' && (
                    <div className="absolute inset-0 bg-black/50 flex items-center justify-center z-20">
                        <div className="bg-red-600 text-white px-6 py-3 rounded-lg text-2xl font-bold shadow-lg transform rotate-[-15deg]">
                            SOLD
                        </div>
                    </div>
                )}
            </div>

            {/* Content Section */}
            <div className="p-4">
                {/* Title */}
                <div className="flex items-start gap-2 mb-2">
                    <h3 className="font-semibold text-gray-900 line-clamp-2 group-hover:text-gray-700 transition-colors flex-1">
                        {listing.title}
                    </h3>
                    {listing.source_id.startsWith('98') && (
                        <div className="group/badge relative shrink-0">
                            <BadgeCheck className="w-4 h-4 text-blue-500 mt-0.5" />
                            <span className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 px-2 py-1 text-xs text-white bg-gray-900 rounded whitespace-nowrap opacity-0 group-hover/badge:opacity-100 transition-opacity pointer-events-none z-10">
                                Direct
                            </span>
                        </div>
                    )}
                </div>

                {/* Price */}
                <div className="mb-2">
                    {struckOriginalPrice !== null && (
                        <span className="text-sm text-gray-400 line-through mr-2">
                            ${struckOriginalPrice.toLocaleString()}
                        </span>
                    )}
                    {listing.status === 'sold' ? (
                        <span className="text-lg font-bold text-red-600">
                            SOLD
                        </span>
                    ) : listing.price === 0 ? (
                        <span className="text-lg font-bold text-green-600">
                            Free
                        </span>
                    ) : listing.price ? (
                        <span className="text-lg font-bold text-gray-900">
                            ${listing.price.toLocaleString()}
                        </span>
                    ) : (
                        <span className="text-lg font-medium text-gray-600 italic">
                            Best Offer
                        </span>
                    )}
                </div>

                {/* Category Tags */}
                {listing.productCategory &&
                    listing.productCategory.length > 0 && (
                        <div className="flex flex-wrap gap-1.5 mb-3">
                            {listing.productCategory
                                .slice(0, 2)
                                .map((category) => (
                                    <span
                                        key={category}
                                        className="px-2 py-0.5 bg-gray-100 text-gray-600 text-xs rounded-full"
                                    >
                                        {category.replace(/-/g, ' ')}
                                    </span>
                                ))}
                        </div>
                    )}

                {/* Footer: Condition and Date */}
                <div className="flex items-center justify-between text-sm text-gray-500">
                    {listing.condition && (
                        <span className="capitalize">{listing.condition}</span>
                    )}
                    <span className={!listing.condition ? 'ml-auto' : ''}>
                        {formatRelativeTime(listing.created_at)}
                    </span>
                </div>
            </div>
        </div>
    );
}
