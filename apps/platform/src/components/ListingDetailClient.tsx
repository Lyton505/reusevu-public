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
    ChevronDown,
    ChevronUp,
    BadgeCheck,
} from 'lucide-react';
import type { Listing } from '@reusevu/shared-types';
import { UserAvatar } from './UserAvatar';
import { useFavorites } from '@/context/FavoritesContext';

/**
 * Format Unix timestamp to absolute date (e.g., "Jan 3, 2026")
 * Handles both seconds and milliseconds timestamps
 */
function formatAbsoluteDate(timestamp: number): string {
    // Convert milliseconds to seconds if needed (timestamps after year 2000 in ms are > 1 trillion)
    const normalizedTimestamp =
        timestamp > 1000000000000 ? Math.floor(timestamp / 1000) : timestamp;

    const date = new Date(normalizedTimestamp * 1000);

    const months = [
        'Jan',
        'Feb',
        'Mar',
        'Apr',
        'May',
        'Jun',
        'Jul',
        'Aug',
        'Sep',
        'Oct',
        'Nov',
        'Dec',
    ];

    const month = months[date.getMonth()];
    const day = date.getDate();
    const year = date.getFullYear();

    return `${month} ${day}, ${year}`;
}

/**
 * Format price - show 'FREE' for 0, 'Best Offer' for null, 'SOLD' for sold items, or price with commas
 */
function formatPrice(price: number | null, status?: string): string {
    if (status === 'sold') {
        return 'SOLD';
    }
    if (price === null) {
        return 'Best Offer';
    }
    if (price === 0) {
        return 'FREE';
    }
    return `$${price.toLocaleString()}`;
}

/**
 * Get first 4 words from title for GroupMe search
 */
function getSearchPreview(title: string): string {
    const words = title.trim().split(/\s+/);
    return words.slice(0, 4).join(' ');
}

interface ListingDetailClientProps {
    listing: Listing;
}

/**
 * Client component for listing detail page
 * Handles image carousel, favorites, and navigation
 */
export function ListingDetailClient({ listing }: ListingDetailClientProps) {
    const router = useRouter();
    const { isFavorited, addToFavorites, removeFromFavorites } = useFavorites();
    const [showGroupMeInstructions, setShowGroupMeInstructions] =
        useState(false);

    const [emblaRef, emblaApi] = useEmblaCarousel({ loop: false });
    const [selectedIndex, setSelectedIndex] = useState(0);
    const [canScrollPrev, setCanScrollPrev] = useState(false);
    const [canScrollNext, setCanScrollNext] = useState(false);

    const imageUrls = listing.image_urls || [];
    const searchPreview = getSearchPreview(listing.title);
    const sellerName = listing.user_name || 'Seller';

    const scrollPrev = useCallback(() => {
        emblaApi?.scrollPrev();
    }, [emblaApi]);

    const scrollNext = useCallback(() => {
        emblaApi?.scrollNext();
    }, [emblaApi]);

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

    const isListingFavorited = isFavorited(listing.id);

    const hasMultipleImages = imageUrls.length > 1;

    return (
        <div className="min-h-screen bg-gray-50">
            {/* Header with back button */}
            <div className="bg-white border-b border-gray-200 sticky top-0 z-40">
                <div className="max-w-7xl mx-auto px-4 py-4 flex items-center gap-4">
                    <button
                        onClick={() => router.back()}
                        className="p-2 hover:bg-gray-100 rounded-lg transition-colors"
                        aria-label="Go back"
                    >
                        <ArrowLeft className="w-5 h-5 text-gray-700" />
                    </button>
                    <div className="flex items-center gap-2 min-w-0">
                        <h1 className="text-lg font-semibold text-gray-900 truncate">
                            {listing.title}
                        </h1>
                        {listing.source_id.startsWith('98') && (
                            <div className="group relative shrink-0">
                                <BadgeCheck className="w-5 h-5 text-blue-500" />
                                <span className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 px-2 py-1 text-xs text-white bg-gray-900 rounded whitespace-nowrap opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none">
                                    Direct
                                </span>
                            </div>
                        )}
                    </div>
                </div>
            </div>

            {/* Main Content */}
            <div className="max-w-7xl mx-auto px-4 py-8">
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
                    {/* Image Carousel */}
                    <div className="bg-white rounded-lg overflow-hidden">
                        <div className="relative aspect-square bg-gray-100">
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
                                                className="object-contain"
                                                sizes="(max-width: 1024px) 100vw, 50vw"
                                                priority={index === 0}
                                                unoptimized
                                            />
                                        </div>
                                    ))}
                                </div>
                            </div>

                            {/* Carousel Controls */}
                            {hasMultipleImages && (
                                <>
                                    {canScrollPrev && (
                                        <button
                                            onClick={scrollPrev}
                                            className="absolute left-4 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-white/90 hover:bg-white flex items-center justify-center shadow-lg z-10"
                                            aria-label="Previous image"
                                        >
                                            <ChevronLeft className="w-6 h-6 text-gray-800" />
                                        </button>
                                    )}
                                    {canScrollNext && (
                                        <button
                                            onClick={scrollNext}
                                            className="absolute right-4 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-white/90 hover:bg-white flex items-center justify-center shadow-lg z-10"
                                            aria-label="Next image"
                                        >
                                            <ChevronRight className="w-6 h-6 text-gray-800" />
                                        </button>
                                    )}

                                    {/* Image Counter */}
                                    <div className="absolute top-4 right-4 bg-black/70 text-white px-3 py-1.5 rounded-full text-sm font-medium">
                                        {selectedIndex + 1} / {imageUrls.length}
                                    </div>
                                </>
                            )}

                            {/* SOLD Overlay */}
                            {listing.status === 'sold' && (
                                <div className="absolute inset-0 bg-black/50 flex items-center justify-center z-30">
                                    <div className="bg-red-600 text-white px-12 py-6 rounded-lg text-5xl font-bold shadow-lg transform rotate-[-15deg]">
                                        SOLD
                                    </div>
                                </div>
                            )}
                        </div>

                        {/* Thumbnail Navigation */}
                        {hasMultipleImages && (
                            <div className="p-4 flex gap-2 overflow-x-auto">
                                {imageUrls.map((url, index) => (
                                    <button
                                        key={index}
                                        onClick={() =>
                                            emblaApi?.scrollTo(index)
                                        }
                                        className={`shrink-0 w-20 h-20 rounded-lg overflow-hidden border-2 transition-colors ${
                                            index === selectedIndex
                                                ? 'border-gray-900'
                                                : 'border-gray-200 hover:border-gray-400'
                                        }`}
                                    >
                                        <Image
                                            src={url}
                                            alt={`Thumbnail ${index + 1}`}
                                            width={80}
                                            height={80}
                                            className="object-cover w-full h-full"
                                            unoptimized
                                        />
                                    </button>
                                ))}
                            </div>
                        )}
                    </div>

                    {/* Details Panel */}
                    <div className="space-y-6">
                        {/* Price and Favorite */}
                        <div className="bg-white rounded-lg p-6">
                            <div className="flex items-start justify-between mb-4">
                                <div>
                                    <p
                                        className={`text-3xl font-bold ${
                                            listing.status === 'sold'
                                                ? 'text-red-600'
                                                : listing.price === null ||
                                                    listing.price === 0
                                                  ? 'text-emerald-600'
                                                  : 'text-gray-900'
                                        }`}
                                    >
                                        {formatPrice(
                                            listing.price,
                                            listing.status
                                        )}
                                    </p>
                                    <div className="flex items-center gap-2 mt-2">
                                        <h2 className="text-2xl font-semibold text-gray-900">
                                            {listing.title}
                                        </h2>
                                        {listing.source_id.startsWith('98') && (
                                            <div className="group relative shrink-0">
                                                <BadgeCheck className="w-6 h-6 text-blue-500" />
                                                <span className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 px-2 py-1 text-xs text-white bg-gray-900 rounded whitespace-nowrap opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none">
                                                    Direct
                                                </span>
                                            </div>
                                        )}
                                    </div>
                                </div>
                                <button
                                    onClick={handleFavoriteClick}
                                    className="p-3 hover:bg-gray-100 rounded-full transition-colors"
                                    aria-label={
                                        isListingFavorited
                                            ? 'Remove from favorites'
                                            : 'Add to favorites'
                                    }
                                >
                                    <Heart
                                        className={`w-6 h-6 transition-colors ${
                                            isListingFavorited
                                                ? 'fill-red-500 text-red-500'
                                                : 'text-gray-600'
                                        }`}
                                    />
                                </button>
                            </div>

                            {/* Metadata Grid */}
                            <div className="grid grid-cols-2 gap-4 pt-4 border-t border-gray-200">
                                {listing.condition && (
                                    <div className="flex items-start gap-3">
                                        <PackageCheck className="w-5 h-5 text-gray-400 mt-0.5" />
                                        <div>
                                            <p className="text-sm text-gray-500">
                                                Condition
                                            </p>
                                            <p className="font-medium text-gray-900 capitalize">
                                                {listing.condition.replace(
                                                    '-',
                                                    ' '
                                                )}
                                            </p>
                                        </div>
                                    </div>
                                )}
                                <div className="flex items-start gap-3">
                                    <Calendar className="w-5 h-5 text-gray-400 mt-0.5" />
                                    <div>
                                        <p className="text-sm text-gray-500">
                                            Posted
                                        </p>
                                        <p className="font-medium text-gray-900">
                                            {formatAbsoluteDate(
                                                listing.created_at
                                            )}
                                        </p>
                                    </div>
                                </div>
                                {listing.productCategory &&
                                    listing.productCategory.length > 0 && (
                                        <div className="flex items-start gap-3">
                                            <Tag className="w-5 h-5 text-gray-400 mt-0.5" />
                                            <div>
                                                <p className="text-sm text-gray-500">
                                                    Category
                                                </p>
                                                <p className="font-medium text-gray-900 capitalize">
                                                    {listing.productCategory[0].replace(
                                                        '-',
                                                        ' '
                                                    )}
                                                </p>
                                            </div>
                                        </div>
                                    )}
                            </div>
                        </div>

                        {/* Description */}
                        {listing.description && (
                            <div className="bg-white rounded-lg p-6">
                                <h3 className="text-lg font-semibold text-gray-900 mb-3">
                                    Description
                                </h3>
                                <p className="text-gray-700 whitespace-pre-wrap">
                                    {listing.description}
                                </p>
                            </div>
                        )}

                        {/* Seller Info */}
                        {listing.user_name && listing.user_id && (
                            <div className="bg-white rounded-lg p-6">
                                <h3 className="text-lg font-semibold text-gray-900 mb-4">
                                    Seller Information
                                </h3>
                                <Link
                                    href={`/seller/${listing.user_id}`}
                                    className="flex items-center justify-between hover:bg-gray-50 rounded-lg p-2 -m-2 transition-colors group"
                                >
                                    <div className="flex items-center gap-4">
                                        <UserAvatar
                                            name={listing.user_name}
                                            size="lg"
                                        />
                                        <div>
                                            <p className="font-medium text-gray-900 group-hover:text-[#a07a2f] transition-colors">
                                                {listing.user_name}
                                            </p>
                                            <p className="text-sm text-gray-500">
                                                Member since{' '}
                                                {new Date().getFullYear()}
                                            </p>
                                        </div>
                                    </div>
                                    <span className="text-sm text-gray-400 group-hover:text-gray-500 transition-colors">
                                        View profile
                                    </span>
                                </Link>
                            </div>
                        )}

                        {/* Contact Seller Section */}
                        <div className="bg-white rounded-lg overflow-hidden border border-gray-200">
                            <div className="bg-[#a07a2f]/70 px-6 py-4">
                                <h3 className="text-lg font-semibold text-white">
                                    {listing.source_id.startsWith('98')
                                        ? 'How to Reach Seller'
                                        : 'Contact Seller'}
                                </h3>
                            </div>

                            {/* Direct Listing Contact Info */}
                            {listing.source_id.startsWith('98') ? (
                                <>
                                    {/* Direct Listing Contact Instructions */}
                                    <button
                                        onClick={() =>
                                            setShowGroupMeInstructions(
                                                !showGroupMeInstructions
                                            )
                                        }
                                        className="w-full flex items-center justify-between px-6 py-4 text-sm font-medium text-gray-700 hover:bg-gray-50 transition-colors"
                                    >
                                        <span className="flex items-center gap-2">
                                            <svg
                                                className="w-4 h-4"
                                                fill="none"
                                                viewBox="0 0 24 24"
                                                stroke="currentColor"
                                            >
                                                <path
                                                    strokeLinecap="round"
                                                    strokeLinejoin="round"
                                                    strokeWidth={2}
                                                    d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z"
                                                />
                                            </svg>
                                            Direct listing info
                                        </span>
                                        {showGroupMeInstructions ? (
                                            <ChevronUp className="w-4 h-4" />
                                        ) : (
                                            <ChevronDown className="w-4 h-4" />
                                        )}
                                    </button>

                                    {showGroupMeInstructions && (
                                        <div className="px-6 pb-6 bg-blue-50 border-t border-blue-100">
                                            <div className="space-y-3 text-sm text-gray-700 mt-3">
                                                {listing.vanderbiltEmail && (
                                                    <div className="flex gap-2">
                                                        <span className="font-semibold text-blue-600 shrink-0">
                                                            Email:
                                                        </span>
                                                        <a
                                                            href={`mailto:${listing.vanderbiltEmail}`}
                                                            className="text-blue-600 hover:text-blue-700 underline"
                                                        >
                                                            {
                                                                listing.vanderbiltEmail
                                                            }
                                                        </a>
                                                    </div>
                                                )}
                                                {/* {listing.contact_details && (
                                                    <div className="flex gap-2">
                                                        <span className="font-semibold text-blue-600 shrink-0">
                                                            Contact:
                                                        </span>
                                                        <span className="whitespace-pre-wrap">
                                                            {
                                                                listing.contact_details
                                                            }
                                                        </span>
                                                    </div>
                                                )} */}
                                                {!listing.vanderbiltEmail &&
                                                    !listing.contact_details && (
                                                        <p className="text-gray-500 italic">
                                                            Contact information
                                                            not available.
                                                            Please check back
                                                            later or contact the
                                                            seller through the
                                                            platform.
                                                        </p>
                                                    )}
                                                <div className="mt-3 pt-3 border-t border-blue-200">
                                                    <p className="text-xs text-blue-800">
                                                        💡 This is a direct
                                                        listing. Contact the
                                                        seller to arrange pickup
                                                        details.
                                                    </p>
                                                </div>
                                            </div>
                                        </div>
                                    )}
                                </>
                            ) : (
                                <>
                                    {/* GroupMe Instructions */}
                                    <button
                                        onClick={() =>
                                            setShowGroupMeInstructions(
                                                !showGroupMeInstructions
                                            )
                                        }
                                        className="w-full flex items-center justify-between px-6 py-4 text-sm font-medium text-gray-700 hover:bg-gray-50 transition-colors"
                                    >
                                        <span className="flex items-center gap-2">
                                            <svg
                                                className="w-4 h-4"
                                                viewBox="0 0 24 24"
                                                fill="currentColor"
                                            >
                                                <path d="M12 0C5.373 0 0 5.373 0 12s5.373 12 12 12 12-5.373 12-12S18.627 0 12 0zm6 16h-5v5h-2v-5H6v-2h5V9h2v5h5v2z" />
                                            </svg>
                                            How to reach seller on GroupMe
                                        </span>
                                        {showGroupMeInstructions ? (
                                            <ChevronUp className="w-4 h-4" />
                                        ) : (
                                            <ChevronDown className="w-4 h-4" />
                                        )}
                                    </button>

                                    {showGroupMeInstructions && (
                                        <div className="px-6 pb-6 bg-blue-50 border-t border-blue-100">
                                            <ol className="space-y-2 text-sm text-gray-700 mt-3">
                                                <li className="flex gap-2">
                                                    <span className="font-semibold text-blue-600 shrink-0">
                                                        1.
                                                    </span>
                                                    <span>
                                                        {listing.group_share_url ? (
                                                            <>
                                                                Join or open the
                                                                GroupMe group:{' '}
                                                                <a
                                                                    href={
                                                                        listing.group_share_url
                                                                    }
                                                                    target="_blank"
                                                                    rel="noopener noreferrer"
                                                                    className="text-blue-600 hover:text-blue-700 underline font-medium"
                                                                >
                                                                    {listing.group_name ||
                                                                        "Seller's Group"}
                                                                </a>
                                                            </>
                                                        ) : (
                                                            <>
                                                                Go to{' '}
                                                                <a
                                                                    href="https://groupme.com"
                                                                    target="_blank"
                                                                    rel="noopener noreferrer"
                                                                    className="text-blue-600 hover:text-blue-700 underline font-medium"
                                                                >
                                                                    GroupMe.com
                                                                </a>
                                                            </>
                                                        )}
                                                    </span>
                                                </li>
                                                {!listing.group_share_url && (
                                                    <li className="flex gap-2">
                                                        <span className="font-semibold text-blue-600 shrink-0">
                                                            2.
                                                        </span>
                                                        <span>
                                                            Choose the GroupMe
                                                            called{' '}
                                                            <span className="font-semibold">
                                                                {listing.group_name ||
                                                                    "the seller's group"}
                                                            </span>
                                                        </span>
                                                    </li>
                                                )}
                                                <li className="flex gap-2">
                                                    <span className="font-semibold text-blue-600 shrink-0">
                                                        {listing.group_share_url
                                                            ? '2'
                                                            : '3'}
                                                        .
                                                    </span>
                                                    <span>
                                                        Search for "
                                                        <span className="font-semibold">
                                                            {searchPreview}
                                                        </span>
                                                        " by{' '}
                                                        <span className="font-semibold">
                                                            {sellerName}
                                                        </span>
                                                    </span>
                                                </li>
                                                <li className="flex gap-2">
                                                    <span className="font-semibold text-blue-600 shrink-0">
                                                        {listing.group_share_url
                                                            ? '3'
                                                            : '4'}
                                                        .
                                                    </span>
                                                    <span>
                                                        Reach out to the seller
                                                        and arrange pickup
                                                    </span>
                                                </li>
                                            </ol>
                                        </div>
                                    )}
                                </>
                            )}
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
}
