'use client';

import { useState, useCallback, useEffect } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import useEmblaCarousel from 'embla-carousel-react';
import {
    ChevronLeft,
    ChevronRight,
    Heart,
    Calendar,
    Tag,
    PackageCheck,
    ArrowLeft,
    BadgeCheck,
    Mail,
    Camera,
} from 'lucide-react';
import type { Listing } from '@reusevu/shared-types';
import { UserAvatar } from './UserAvatar';
import { GroupMeInstructions } from './GroupMeInstructions';
import { useFavorites } from '@/context/FavoritesContext';
import { getStruckOriginalPrice } from '@/lib/utils/price';

function formatAbsoluteDate(timestamp: number): string {
    const normalizedTimestamp =
        timestamp > 1000000000000 ? Math.floor(timestamp / 1000) : timestamp;
    const date = new Date(normalizedTimestamp * 1000);
    return date.toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
    });
}

function formatPrice(price: number | null, status?: string): string {
    if (status === 'sold') return 'Sold';
    if (price === null) return 'Best Offer';
    if (price === 0) return 'Free';
    return `$${price.toLocaleString()}`;
}

function getSearchPreview(title: string): string {
    return title.trim().split(/\s+/).slice(0, 4).join(' ');
}

interface ListingDetailClientProps {
    listing: Listing;
}

/**
 * Detail page for a marketplace listing, unified in layout and visual tokens
 * with the Housing and Lost & Found detail views.
 */
export function ListingDetailClient({ listing }: ListingDetailClientProps) {
    const router = useRouter();
    const struckOriginalPrice = getStruckOriginalPrice(listing);
    const { isFavorited, addToFavorites, removeFromFavorites } = useFavorites();

    const [emblaRef, emblaApi] = useEmblaCarousel({ loop: false });
    const [selectedIndex, setSelectedIndex] = useState(0);
    const [canScrollPrev, setCanScrollPrev] = useState(false);
    const [canScrollNext, setCanScrollNext] = useState(false);

    const imageUrls = listing.image_urls || [];
    const searchPreview = getSearchPreview(listing.title);
    const sellerName = listing.user_name || 'Seller';
    const isDirect = listing.source_id.startsWith('98');
    const isListingFavorited = isFavorited(listing.id);
    const hasMultipleImages = imageUrls.length > 1;

    const scrollPrev = useCallback(() => emblaApi?.scrollPrev(), [emblaApi]);
    const scrollNext = useCallback(() => emblaApi?.scrollNext(), [emblaApi]);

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

    const handleFavoriteClick = async () => {
        if (isFavorited(listing.id)) {
            await removeFromFavorites(listing.id);
        } else {
            await addToFavorites(listing.id);
        }
    };

    return (
        <div className="mx-auto max-w-5xl px-4 py-6 sm:px-6 lg:px-8">
            <button
                type="button"
                onClick={() => router.back()}
                className="mb-5 inline-flex items-center gap-1.5 text-sm font-medium text-[#57534e] transition-colors hover:text-[#161513]"
            >
                <ArrowLeft className="h-4 w-4" />
                Back to marketplace
            </button>

            <div className="grid gap-7 lg:grid-cols-12 lg:gap-8">
                {/* Image Gallery */}
                <div className="lg:col-span-6">
                    <div className="overflow-hidden rounded-2xl border border-[#e7e4dd] bg-white">
                        <div className="relative aspect-square bg-[#f3f1ec]">
                            {imageUrls.length > 0 ? (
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
                                                    className="object-contain"
                                                    sizes="(max-width: 1024px) 100vw, 50vw"
                                                    priority={index === 0}
                                                    unoptimized
                                                />
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            ) : (
                                <div className="flex h-full items-center justify-center">
                                    <div className="text-center">
                                        <Camera className="mx-auto mb-2 h-10 w-10 text-[#c8c2b7]" />
                                        <span className="text-sm text-[#8a847c]">
                                            No photos provided
                                        </span>
                                    </div>
                                </div>
                            )}

                            {hasMultipleImages && (
                                <>
                                    {canScrollPrev && (
                                        <button
                                            type="button"
                                            onClick={scrollPrev}
                                            className="absolute left-3 top-1/2 z-10 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full bg-white/92 text-[#161513] shadow-sm backdrop-blur-sm transition-colors hover:bg-white"
                                            aria-label="Previous image"
                                        >
                                            <ChevronLeft className="h-5 w-5" />
                                        </button>
                                    )}
                                    {canScrollNext && (
                                        <button
                                            type="button"
                                            onClick={scrollNext}
                                            className="absolute right-3 top-1/2 z-10 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full bg-white/92 text-[#161513] shadow-sm backdrop-blur-sm transition-colors hover:bg-white"
                                            aria-label="Next image"
                                        >
                                            <ChevronRight className="h-5 w-5" />
                                        </button>
                                    )}

                                    <div className="absolute right-3 top-3 rounded-full bg-[#161513]/75 px-2.5 py-1 text-xs font-medium tabular-nums text-white backdrop-blur-sm">
                                        {selectedIndex + 1} / {imageUrls.length}
                                    </div>
                                </>
                            )}

                            {listing.status === 'sold' && (
                                <div className="absolute inset-0 z-20 flex items-center justify-center bg-[#161513]/45 backdrop-blur-[1px]">
                                    <span className="rounded-full bg-[#161513] px-6 py-2 font-display text-sm font-semibold uppercase tracking-[0.16em] text-white shadow-lg">
                                        Sold
                                    </span>
                                </div>
                            )}
                        </div>

                        {hasMultipleImages && (
                            <div className="flex gap-2 overflow-x-auto border-t border-[#e7e4dd] bg-white p-3">
                                {imageUrls.map((url, index) => (
                                    <button
                                        key={index}
                                        type="button"
                                        onClick={() =>
                                            emblaApi?.scrollTo(index)
                                        }
                                        className={`relative h-16 w-16 shrink-0 overflow-hidden rounded-lg border-2 transition-colors ${
                                            index === selectedIndex
                                                ? 'border-[#161513]'
                                                : 'border-transparent opacity-75 hover:opacity-100'
                                        }`}
                                        aria-label={`Show image ${index + 1}`}
                                    >
                                        <Image
                                            src={url}
                                            alt={`Thumbnail ${index + 1}`}
                                            width={64}
                                            height={64}
                                            className="h-full w-full object-cover"
                                            unoptimized
                                        />
                                    </button>
                                ))}
                            </div>
                        )}
                    </div>
                </div>

                {/* Right Details Column */}
                <div className="flex flex-col gap-5 lg:col-span-6">
                    <div className="rounded-2xl border border-[#e7e4dd] bg-white p-5 sm:p-6">
                        <div className="flex items-start justify-between gap-4">
                            <div className="min-w-0">
                                {isDirect && (
                                    <span className="mb-2 inline-flex items-center gap-1 rounded-full border border-[#e8d7b4] bg-[#fbf6ea] px-2.5 py-0.5 text-xs font-medium text-[#967028]">
                                        <BadgeCheck className="h-3.5 w-3.5" />
                                        Direct listing
                                    </span>
                                )}
                                <h1 className="font-display text-2xl font-semibold leading-snug tracking-[-0.02em] text-[#161513]">
                                    {listing.title}
                                </h1>
                                <div className="mt-2 flex items-baseline gap-2.5">
                                    <span
                                        className={`font-display text-2xl font-semibold tabular-nums ${
                                            listing.status === 'sold'
                                                ? 'text-[#b42318]'
                                                : listing.price === 0
                                                  ? 'text-[#265d34]'
                                                  : 'text-[#161513]'
                                        }`}
                                    >
                                        {formatPrice(
                                            listing.price,
                                            listing.status
                                        )}
                                    </span>
                                    {struckOriginalPrice !== null && (
                                        <span className="text-base tabular-nums text-[#8a847c] line-through">
                                            $
                                            {struckOriginalPrice.toLocaleString()}
                                        </span>
                                    )}
                                </div>
                            </div>

                            <button
                                type="button"
                                onClick={handleFavoriteClick}
                                className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-3.5 py-2 text-xs font-medium transition-colors ${
                                    isListingFavorited
                                        ? 'border-[#fecdca] bg-[#fef3f2] text-[#b42318]'
                                        : 'border-[#e7e4dd] bg-white text-[#57534e] hover:border-[#d4cfc4] hover:text-[#161513]'
                                }`}
                                aria-label={
                                    isListingFavorited
                                        ? 'Remove from saved'
                                        : 'Save listing'
                                }
                            >
                                <Heart
                                    className={`h-4 w-4 ${
                                        isListingFavorited
                                            ? 'fill-[#b42318] text-[#b42318]'
                                            : ''
                                    }`}
                                />
                                <span>
                                    {isListingFavorited ? 'Saved' : 'Save'}
                                </span>
                            </button>
                        </div>

                        {/* Metadata Grid */}
                        <dl className="mt-5 grid grid-cols-2 gap-4 border-t border-[#e7e4dd] pt-5 sm:grid-cols-3">
                            {listing.condition && (
                                <div className="flex items-start gap-2.5">
                                    <PackageCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#967028]" />
                                    <div>
                                        <dt className="text-xs text-[#8a847c]">
                                            Condition
                                        </dt>
                                        <dd className="text-sm font-medium capitalize text-[#161513]">
                                            {listing.condition.replace(
                                                /-/g,
                                                ' '
                                            )}
                                        </dd>
                                    </div>
                                </div>
                            )}
                            <div className="flex items-start gap-2.5">
                                <Calendar className="mt-0.5 h-4 w-4 shrink-0 text-[#967028]" />
                                <div>
                                    <dt className="text-xs text-[#8a847c]">
                                        Posted
                                    </dt>
                                    <dd className="text-sm font-medium text-[#161513]">
                                        {formatAbsoluteDate(listing.created_at)}
                                    </dd>
                                </div>
                            </div>
                            {listing.productCategory &&
                                listing.productCategory.length > 0 && (
                                    <div className="flex items-start gap-2.5">
                                        <Tag className="mt-0.5 h-4 w-4 shrink-0 text-[#967028]" />
                                        <div>
                                            <dt className="text-xs text-[#8a847c]">
                                                Category
                                            </dt>
                                            <dd className="text-sm font-medium capitalize text-[#161513]">
                                                {listing.productCategory[0].replace(
                                                    /-/g,
                                                    ' '
                                                )}
                                            </dd>
                                        </div>
                                    </div>
                                )}
                        </dl>
                    </div>

                    {listing.description && (
                        <div className="rounded-2xl border border-[#e7e4dd] bg-white p-5 sm:p-6">
                            <h2 className="text-xs font-semibold uppercase tracking-[0.1em] text-[#8a847c]">
                                Description
                            </h2>
                            <p className="mt-2.5 whitespace-pre-wrap text-sm leading-relaxed text-[#57534e]">
                                {listing.description}
                            </p>
                        </div>
                    )}

                    {listing.user_name && listing.user_id && (
                        <div className="rounded-2xl border border-[#e7e4dd] bg-white p-4 sm:p-5">
                            <Link
                                href={`/seller/${listing.user_id}`}
                                className="group flex items-center justify-between gap-3 rounded-xl p-1 transition-colors"
                            >
                                <div className="flex items-center gap-3.5 min-w-0">
                                    <UserAvatar
                                        name={listing.user_name}
                                        size="md"
                                    />
                                    <div className="min-w-0">
                                        <p className="truncate text-sm font-semibold text-[#161513] transition-colors group-hover:text-[#967028]">
                                            {listing.user_name}
                                        </p>
                                        <p className="text-xs text-[#8a847c]">
                                            Verified Vanderbilt student
                                        </p>
                                    </div>
                                </div>
                                <span className="shrink-0 text-xs font-medium text-[#57534e] group-hover:text-[#161513]">
                                    View listings &rarr;
                                </span>
                            </Link>
                        </div>
                    )}

                    {/* Contact Seller Card */}
                    <div className="overflow-hidden rounded-2xl border border-[#e7e4dd] bg-white">
                        <div className="border-b border-[#e7e4dd] bg-[#161513] px-5 py-3.5">
                            <h2 className="font-display text-sm font-semibold text-white">
                                {isDirect
                                    ? 'Contact seller directly'
                                    : 'Reach seller on GroupMe'}
                            </h2>
                        </div>

                        {isDirect ? (
                            <div className="space-y-3 p-5 text-sm text-[#57534e]">
                                {listing.vanderbiltEmail ? (
                                    <div className="flex items-center justify-between gap-3 rounded-xl border border-[#e7e4dd] bg-[#faf9f6] px-4 py-3">
                                        <div className="flex items-center gap-2.5 min-w-0">
                                            <Mail className="h-4 w-4 shrink-0 text-[#967028]" />
                                            <span className="truncate font-medium text-[#161513]">
                                                {listing.vanderbiltEmail}
                                            </span>
                                        </div>
                                        <a
                                            href={`mailto:${listing.vanderbiltEmail}`}
                                            className="shrink-0 rounded-full bg-[#161513] px-3.5 py-1.5 text-xs font-medium text-white hover:bg-[#2a2825]"
                                        >
                                            Email
                                        </a>
                                    </div>
                                ) : (
                                    <p className="text-sm text-[#57534e]">
                                        Search for{' '}
                                        <span className="font-semibold text-[#161513]">
                                            {sellerName}
                                        </span>{' '}
                                        in Vanderbilt Outlook to arrange campus
                                        pickup.
                                    </p>
                                )}
                                <p className="text-xs text-[#8a847c]">
                                    Meet in a public campus spot like Rand or
                                    Commons and inspect the item before paying.
                                </p>
                            </div>
                        ) : (
                            <GroupMeInstructions
                                listing={listing}
                                sellerName={sellerName}
                                searchPreview={searchPreview}
                                defaultExpanded={true}
                            />
                        )}
                    </div>
                </div>
            </div>
        </div>
    );
}
