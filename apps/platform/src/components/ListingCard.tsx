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
import { formatRelativeTime } from '@/lib/utils/time';

interface ListingCardProps {
    listing: Listing;
    showCarousel?: boolean;
    priority?: boolean;
}

/**
 * Formats a raw category slug into title case.
 *
 * @param {string} slug - Category slug such as "sports-equipment".
 * @returns {string} Formatted label such as "Sports Equipment".
 */
function formatCategoryLabel(slug: string): string {
    return slug
        .split('-')
        .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
        .join(' ');
}

/**
 * Clean, photo-first marketplace listing card with price-led hierarchy,
 * subtle inner framing for light photos, and aligned footer metadata.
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
    const primaryCategory = listing.productCategory?.[0];
    const isDirect = listing.source_id.startsWith('98');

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
            await removeFromFavorites(listing.id);
        } else {
            await addToFavorites(listing.id);
        }
    };

    return (
        <article
            onClick={handleCardClick}
            className="group flex h-full cursor-pointer flex-col overflow-hidden rounded-xl border border-[#e7e4dd] bg-white transition-all duration-200 hover:border-[#d4cfc4] hover:shadow-[0_8px_24px_rgba(22,21,19,0.06)]"
        >
            {/* Image Section */}
            <div className="relative aspect-square overflow-hidden bg-[#f3f1ec]">
                {hasImages ? (
                    showCarouselControls ? (
                        <>
                            <div
                                ref={emblaRef}
                                className="h-full overflow-hidden"
                            >
                                <div className="flex h-full">
                                    {imageUrls.map((url, index) => (
                                        <div
                                            key={index}
                                            className="relative min-w-0 flex-[0_0_100%]"
                                        >
                                            <Image
                                                src={url}
                                                alt={`${listing.title} - Image ${index + 1}`}
                                                fill
                                                className="object-cover transition-transform duration-500 group-hover:scale-[1.02]"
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

                            {canScrollPrev && (
                                <button
                                    type="button"
                                    onClick={scrollPrev}
                                    className="absolute left-2 top-1/2 z-10 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-full bg-white/92 text-[#161513] opacity-0 shadow-sm backdrop-blur-sm transition-opacity hover:bg-white group-hover:opacity-100"
                                    aria-label="Previous image"
                                >
                                    <ChevronLeft className="h-4 w-4" />
                                </button>
                            )}
                            {canScrollNext && (
                                <button
                                    type="button"
                                    onClick={scrollNext}
                                    className="absolute right-2 top-1/2 z-10 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-full bg-white/92 text-[#161513] opacity-0 shadow-sm backdrop-blur-sm transition-opacity hover:bg-white group-hover:opacity-100"
                                    aria-label="Next image"
                                >
                                    <ChevronRight className="h-4 w-4" />
                                </button>
                            )}

                            {/* Subtle bottom gradient scrim so dots stay legible on light photos */}
                            <div
                                className="pointer-events-none absolute inset-x-0 bottom-0 h-10 bg-linear-to-t from-black/35 to-transparent"
                                aria-hidden="true"
                            />
                            <div className="absolute bottom-2.5 left-1/2 z-10 flex -translate-x-1/2 gap-1">
                                {imageUrls.slice(0, 6).map((_, index) => (
                                    <span
                                        key={index}
                                        className={`h-1.5 rounded-full transition-all ${
                                            index === selectedIndex
                                                ? 'w-3.5 bg-white'
                                                : 'w-1.5 bg-white/55'
                                        }`}
                                    />
                                ))}
                            </div>
                        </>
                    ) : (
                        <Image
                            src={imageUrls[0]}
                            alt={listing.title}
                            fill
                            className="object-cover transition-transform duration-500 group-hover:scale-[1.02]"
                            sizes="(max-width: 768px) 50vw, 25vw"
                            priority={priority}
                            unoptimized
                        />
                    )
                ) : (
                    <div className="absolute inset-0 flex items-center justify-center bg-[#f3f1ec]">
                        <div className="text-center">
                            <Camera className="mx-auto mb-1.5 h-8 w-8 text-[#c8c2b7]" />
                            <span className="text-xs text-[#8a847c]">
                                No photo
                            </span>
                        </div>
                    </div>
                )}

                {/* Subtle hairline border inside image so pure-white photos stay framed */}
                <div
                    className="pointer-events-none absolute inset-0 border-b border-black/[0.06]"
                    aria-hidden="true"
                />

                {/* Direct badge (top-left) */}
                {isDirect && listing.status !== 'sold' && (
                    <span
                        className="absolute left-2 top-2 z-10 inline-flex items-center gap-1 rounded-full bg-white/92 px-2 py-0.5 text-[11px] font-medium text-[#161513] shadow-xs backdrop-blur-sm"
                        title="Posted directly on ReuseVU"
                    >
                        <BadgeCheck className="h-3 w-3 text-[#967028]" />
                        Direct
                    </span>
                )}

                {/* Favorite Button */}
                <button
                    type="button"
                    onClick={handleFavoriteClick}
                    className="absolute right-2 top-2 z-10 flex h-8 w-8 items-center justify-center rounded-full bg-white/92 shadow-xs backdrop-blur-sm transition-colors hover:bg-white"
                    aria-label={
                        isListingFavorited
                            ? 'Remove from saved'
                            : 'Save listing'
                    }
                >
                    <Heart
                        className={`h-4 w-4 transition-colors ${
                            isListingFavorited
                                ? 'fill-[#b42318] text-[#b42318]'
                                : 'text-[#57534e]'
                        }`}
                    />
                </button>

                {/* Refined SOLD Overlay */}
                {listing.status === 'sold' && (
                    <div className="absolute inset-0 z-20 flex items-center justify-center bg-[#161513]/45 backdrop-blur-[1px]">
                        <span className="rounded-full bg-[#161513] px-4 py-1.5 font-display text-xs font-semibold uppercase tracking-[0.14em] text-white shadow-md">
                            Sold
                        </span>
                    </div>
                )}
            </div>

            {/* Content Section: Price-led hierarchy */}
            <div className="flex flex-1 flex-col p-3 sm:p-3.5">
                <div className="flex items-baseline justify-between gap-2">
                    <div className="flex items-baseline gap-1.5 min-w-0">
                        {listing.status === 'sold' ? (
                            <span className="font-display text-base font-semibold text-[#b42318]">
                                Sold
                            </span>
                        ) : listing.price === 0 ? (
                            <span className="font-display text-base font-semibold text-[#265d34]">
                                Free
                            </span>
                        ) : listing.price ? (
                            <span className="font-display text-base font-semibold tabular-nums text-[#161513]">
                                ${listing.price.toLocaleString()}
                            </span>
                        ) : (
                            <span className="text-sm font-medium text-[#57534e]">
                                Best Offer
                            </span>
                        )}
                        {struckOriginalPrice !== null && (
                            <span className="text-xs tabular-nums text-[#8a847c] line-through">
                                ${struckOriginalPrice.toLocaleString()}
                            </span>
                        )}
                    </div>

                    <span className="shrink-0 text-[11px] text-[#8a847c]">
                        {formatRelativeTime(listing.created_at)}
                    </span>
                </div>

                <h3 className="mt-1 line-clamp-2 text-sm font-medium leading-snug text-[#161513] transition-colors group-hover:text-[#967028]">
                    {listing.title}
                </h3>

                {(primaryCategory || listing.condition) && (
                    <div className="mt-auto flex items-center gap-1.5 pt-2.5 text-xs text-[#8a847c]">
                        {primaryCategory && (
                            <span className="truncate rounded-full bg-[#f3f1ec] px-2 py-0.5 text-[11px] font-medium text-[#57534e]">
                                {formatCategoryLabel(primaryCategory)}
                            </span>
                        )}
                        {listing.condition && (
                            <span className="truncate capitalize text-[11px] text-[#8a847c]">
                                {listing.condition.replace(/-/g, ' ')}
                            </span>
                        )}
                    </div>
                )}
            </div>
        </article>
    );
}
