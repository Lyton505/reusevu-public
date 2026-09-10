'use client';

import { ListingCard } from './ListingCard';
import type { Listing } from '@reusevu/shared-types';
import { useAuth } from '@/context/AuthContext';
import Link from 'next/link';

interface ListingsGridProps {
    listings: Listing[];
    isLoading?: boolean;
    isEmpty?: boolean;
    onViewAll?: () => void;
    loadError?: 'authentication' | 'unavailable' | null;
    onRetry?: () => void;
}

/**
 * Loading skeleton for listing cards
 */
function ListingCardSkeleton() {
    return (
        <div className="bg-white rounded-xl overflow-hidden border border-gray-200 shadow-sm animate-pulse">
            <div className="aspect-square bg-[#f6f6f6]" />
            <div className="p-4 space-y-3">
                <div className="h-4 bg-gray-200 rounded w-3/4" />
                <div className="h-4 bg-gray-200 rounded w-1/2" />
                <div className="flex justify-between">
                    <div className="h-3 bg-gray-200 rounded w-1/4" />
                    <div className="h-3 bg-gray-200 rounded w-1/4" />
                </div>
            </div>
        </div>
    );
}

/**
 * Empty state component
 * Shows different messages based on authentication status
 */
function EmptyState({ onViewAll }: { onViewAll?: () => void }) {
    const { user, loading: authLoading } = useAuth();

    // If auth is still loading, show a simple loading state
    if (authLoading) {
        return (
            <div className="col-span-full flex flex-col items-center justify-center py-16 px-4">
                <div className="text-center max-w-md">
                    <div className="w-16 h-16 mx-auto mb-4 rounded-full bg-gray-100 flex items-center justify-center">
                        <div className="w-8 h-8 border-4 border-gray-300 border-t-[#b68c3d] rounded-full animate-spin" />
                    </div>
                    <p className="text-gray-600">Loading...</p>
                </div>
            </div>
        );
    }

    // If user is not authenticated, show login prompt
    if (!user) {
        return (
            <div className="col-span-full flex flex-col items-center justify-center py-16 px-4">
                <div className="text-center max-w-md">
                    <div className="w-16 h-16 mx-auto mb-4 rounded-full bg-gray-100 flex items-center justify-center">
                        <svg
                            className="w-8 h-8 text-gray-400"
                            fill="none"
                            viewBox="0 0 24 24"
                            stroke="currentColor"
                        >
                            <path
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                strokeWidth={2}
                                d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z"
                            />
                        </svg>
                    </div>
                    <h3 className="text-xl font-semibold text-gray-900 mb-2">
                        Please Log In
                    </h3>
                    <p className="text-gray-600 mb-6">
                        You need to be logged in to view listings. Please log in
                        or refresh the page.
                    </p>
                    <div className="flex flex-col sm:flex-row gap-3 justify-center">
                        <button
                            onClick={() => window.location.reload()}
                            className="px-6 py-2.5 bg-white border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 transition-colors font-medium"
                        >
                            Refresh Page
                        </button>
                        <Link
                            href="/login"
                            className="px-6 py-2.5 bg-[#b68c3d] text-white rounded-lg hover:bg-[#a07a2f] transition-colors font-medium"
                        >
                            Go to Login
                        </Link>
                    </div>
                </div>
            </div>
        );
    }

    // Default empty state for authenticated users
    return (
        <div className="col-span-full flex flex-col items-center justify-center py-16 px-4">
            <div className="text-center max-w-md">
                <div className="w-16 h-16 mx-auto mb-4 rounded-full bg-gray-100 flex items-center justify-center">
                    <svg
                        className="w-8 h-8 text-gray-400"
                        fill="none"
                        viewBox="0 0 24 24"
                        stroke="currentColor"
                    >
                        <path
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            strokeWidth={2}
                            d="M20 13V6a2 2 0 00-2-2H6a2 2 0 00-2 2v7m16 0v5a2 2 0 01-2 2H6a2 2 0 01-2-2v-5m16 0h-2.586a1 1 0 00-.707.293l-2.414 2.414a1 1 0 01-.707.293h-3.172a1 1 0 01-.707-.293l-2.414-2.414A1 1 0 006.586 13H4"
                        />
                    </svg>
                </div>
                <h3 className="text-xl font-semibold text-gray-900 mb-2">
                    No listings available
                </h3>
                <p className="text-gray-600 mb-6">
                    No listings are available for that category.
                </p>
                {onViewAll && (
                    <button
                        onClick={onViewAll}
                        className="px-6 py-2.5 bg-gray-900 text-white rounded-lg hover:bg-gray-800 transition-colors font-medium"
                    >
                        View All
                    </button>
                )}
            </div>
        </div>
    );
}

function LoadError({
    type,
    onRetry,
}: {
    type: 'authentication' | 'unavailable';
    onRetry?: () => void;
}) {
    const authenticationError = type === 'authentication';

    return (
        <div className="col-span-full flex flex-col items-center justify-center py-16 px-4">
            <div className="text-center max-w-md">
                <h3 className="text-xl font-semibold text-gray-900 mb-2">
                    {authenticationError
                        ? 'Reconnecting to the marketplace'
                        : 'Marketplace temporarily unavailable'}
                </h3>
                <p className="text-gray-600 mb-6">
                    {authenticationError
                        ? 'Your session is being refreshed. Try loading the listings again.'
                        : 'We could not load the listings. Please try again in a moment.'}
                </p>
                {onRetry && (
                    <button
                        onClick={onRetry}
                        className="px-6 py-2.5 bg-gray-900 text-white rounded-lg hover:bg-gray-800 transition-colors font-medium"
                    >
                        Try Again
                    </button>
                )}
            </div>
        </div>
    );
}

/**
 * Grid component for displaying marketplace listings
 */
export function ListingsGrid({
    listings,
    isLoading = false,
    isEmpty = false,
    onViewAll,
    loadError,
    onRetry,
}: ListingsGridProps) {
    // Show loading state
    if (isLoading) {
        return (
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4 md:gap-6">
                {Array.from({ length: 12 }).map((_, i) => (
                    <ListingCardSkeleton key={i} />
                ))}
            </div>
        );
    }

    if (loadError) {
        return (
            <div className="grid grid-cols-1">
                <LoadError type={loadError} onRetry={onRetry} />
            </div>
        );
    }

    // Show empty state
    if (isEmpty || listings.length === 0) {
        return (
            <div className="grid grid-cols-1">
                <EmptyState onViewAll={onViewAll} />
            </div>
        );
    }

    // Show listings grid
    return (
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4 md:gap-6">
            {listings.map((listing, index) => (
                <ListingCard
                    key={listing.id}
                    listing={listing}
                    showCarousel={true} // Desktop carousel, mobile first image
                    priority={index === 0} // First image gets priority for LCP
                />
            ))}
        </div>
    );
}
