'use client';

import { useState, useCallback, useEffect } from 'react';
import Image from 'next/image';
import { useParams, useRouter } from 'next/navigation';
import useEmblaCarousel from 'embla-carousel-react';
import {
    ChevronLeft,
    ChevronRight,
    Heart,
    MapPin,
    Calendar,
    Tag,
    PackageCheck,
    ArrowLeft,
} from 'lucide-react';
import type { Listing } from '@reusevu/shared-types';
import { apiClient } from '@/lib/apiClient';
import { useAuth } from '@/context/AuthContext';

/**
 * Format Unix timestamp to friendly relative time
 */
function formatRelativeTime(timestamp: number): string {
    const now = Math.floor(Date.now() / 1000);
    const diff = now - timestamp;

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

    if (days < 5) {
        return `${days} days ago`;
    }

    if (days < 7) {
        return 'within the week';
    }

    if (days < 30) {
        return 'within the month';
    }

    if (days < 365) {
        return 'within the year';
    }

    const date = new Date(timestamp * 1000);
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const year = String(date.getFullYear()).slice(-2);
    return `${month}-${year}`;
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
 * Listing details page
 */
export default function ListingDetailPage() {
    const params = useParams();
    const router = useRouter();
    const listingId = params.id as string;
    const { loading: authLoading } = useAuth();

    const [listing, setListing] = useState<Listing | null>(null);
    const [isLoading, setIsLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [isFavorited, setIsFavorited] = useState(false);

    const [emblaRef, emblaApi] = useEmblaCarousel({ loop: false });
    const [selectedIndex, setSelectedIndex] = useState(0);
    const [canScrollPrev, setCanScrollPrev] = useState(false);
    const [canScrollNext, setCanScrollNext] = useState(false);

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

    // Fetch listing details
    // Wait for auth to be ready before fetching to prevent 401 errors
    useEffect(() => {
        async function fetchListing() {
            try {
                setIsLoading(true);
                setError(null);

                const response = await apiClient(`/listings/${listingId}`);

                if (!response.ok) {
                    if (response.status === 404) {
                        setError('Listing not found');
                    } else {
                        setError('Failed to load listing');
                    }
                    return;
                }

                const data = await response.json();
                setListing(data.listing);
            } catch (err) {
                console.error('Error fetching listing:', err);
                setError('Failed to load listing');
            } finally {
                setIsLoading(false);
            }
        }

        if (listingId && !authLoading) {
            fetchListing();
        }
    }, [listingId, authLoading]);

    const handleFavoriteClick = () => {
        setIsFavorited(!isFavorited);
        // TODO: Implement favorite functionality with backend
    };

    // Loading state
    if (isLoading) {
        return (
            <div className="min-h-screen bg-gray-50 flex items-center justify-center">
                <div className="text-center">
                    <div className="w-16 h-16 border-4 border-gray-300 border-t-gray-900 rounded-full animate-spin mx-auto mb-4" />
                    <p className="text-gray-600">Loading listing...</p>
                </div>
            </div>
        );
    }

    // Error state
    if (error || !listing) {
        return (
            <div className="min-h-screen bg-gray-50 flex items-center justify-center px-4">
                <div className="text-center max-w-md">
                    <div className="w-16 h-16 mx-auto mb-4 rounded-full bg-red-100 flex items-center justify-center">
                        <Tag className="w-8 h-8 text-red-600" />
                    </div>
                    <h1 className="text-2xl font-bold text-gray-900 mb-2">
                        Listing not found
                    </h1>
                    <p className="text-gray-600 mb-6">
                        The listing you're looking for doesn't exist or has been
                        removed.
                    </p>
                    <button
                        onClick={() => router.push('/')}
                        className="px-6 py-3 bg-gray-900 text-white rounded-lg hover:bg-gray-800 transition-colors font-medium"
                    >
                        View All Listings
                    </button>
                </div>
            </div>
        );
    }

    const hasMultipleImages = listing.image_urls.length > 1;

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
                    <h1 className="text-lg font-semibold text-gray-900 truncate">
                        {listing.title}
                    </h1>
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
                                    {listing.image_urls.map((url, index) => (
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
                                                unoptimized={url.includes(
                                                    'cloudfront.net'
                                                )}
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
                                        {selectedIndex + 1} /{' '}
                                        {listing.image_urls.length}
                                    </div>
                                </>
                            )}
                        </div>

                        {/* Thumbnail Navigation */}
                        {hasMultipleImages && (
                            <div className="p-4 flex gap-2 overflow-x-auto">
                                {listing.image_urls.map((url, index) => (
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
                                            unoptimized={url.includes(
                                                'cloudfront.net'
                                            )}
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
                                            listing.price === null ||
                                            listing.price === 0
                                                ? 'text-emerald-600'
                                                : 'text-gray-900'
                                        }`}
                                    >
                                        {formatPrice(listing.price)}
                                    </p>
                                    <h2 className="text-2xl font-semibold text-gray-900 mt-2">
                                        {listing.title}
                                    </h2>
                                </div>
                                <button
                                    onClick={handleFavoriteClick}
                                    className="p-3 hover:bg-gray-100 rounded-full transition-colors"
                                    aria-label={
                                        isFavorited
                                            ? 'Remove from favorites'
                                            : 'Add to favorites'
                                    }
                                >
                                    <Heart
                                        className={`w-6 h-6 transition-colors ${
                                            isFavorited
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
                                            {formatRelativeTime(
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
                        {listing.seller && (
                            <div className="bg-white rounded-lg p-6">
                                <h3 className="text-lg font-semibold text-gray-900 mb-4">
                                    Seller Information
                                </h3>
                                <div className="flex items-center gap-4">
                                    {listing.seller.avatar_url ? (
                                        <Image
                                            src={listing.seller.avatar_url}
                                            alt={listing.seller.name}
                                            width={48}
                                            height={48}
                                            className="rounded-full"
                                        />
                                    ) : (
                                        <div className="w-12 h-12 rounded-full bg-gray-200 flex items-center justify-center">
                                            <span className="text-gray-600 font-semibold text-lg">
                                                {listing.seller.name
                                                    .charAt(0)
                                                    .toUpperCase()}
                                            </span>
                                        </div>
                                    )}
                                    <div>
                                        <p className="font-medium text-gray-900">
                                            {listing.seller.name}
                                        </p>
                                        <p className="text-sm text-gray-500">
                                            Member since{' '}
                                            {new Date().getFullYear()}
                                        </p>
                                    </div>
                                </div>
                            </div>
                        )}

                        {/* Contact Button (placeholder for future) */}
                        <div className="bg-white rounded-lg p-6">
                            <button
                                className="w-full py-3 bg-gray-900 text-white rounded-lg font-semibold hover:bg-gray-800 transition-colors"
                                disabled
                            >
                                Contact Seller (Coming Soon)
                            </button>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
}
