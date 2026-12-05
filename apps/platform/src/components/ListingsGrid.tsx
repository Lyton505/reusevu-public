'use client';

import { ListingCard } from './ListingCard';
import type { Listing } from '@reusevu/shared-types';
import { useAuth } from '@/context/AuthContext';
import Link from 'next/link';
import { Lock, Package, RefreshCw } from 'lucide-react';

interface ListingsGridProps {
    listings: Listing[];
    isLoading?: boolean;
    isEmpty?: boolean;
    onViewAll?: () => void;
    loadError?: 'authentication' | 'unavailable' | null;
    onRetry?: () => void;
}

function ListingCardSkeleton() {
    return (
        <div className="overflow-hidden rounded-xl border border-[#e7e4dd] bg-white animate-pulse">
            <div className="aspect-square bg-[#f3f1ec]" />
            <div className="space-y-2.5 p-3.5">
                <div className="h-4 w-1/3 rounded bg-[#f3f1ec]" />
                <div className="h-3.5 w-4/5 rounded bg-[#f3f1ec]" />
                <div className="h-3 w-1/2 rounded bg-[#f3f1ec]" />
            </div>
        </div>
    );
}

function EmptyState({ onViewAll }: { onViewAll?: () => void }) {
    const { user, loading: authLoading } = useAuth();

    if (authLoading) {
        return (
            <div className="col-span-full flex flex-col items-center justify-center px-4 py-16">
                <div className="h-8 w-8 animate-spin rounded-full border-2 border-[#e7e4dd] border-t-[#967028]" />
                <p className="mt-3 text-sm text-[#57534e]">Loading...</p>
            </div>
        );
    }

    if (!user) {
        return (
            <div className="col-span-full flex flex-col items-center justify-center px-4 py-16 text-center">
                <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-full border border-[#e7e4dd] bg-white">
                    <Lock className="h-5 w-5 text-[#8a847c]" />
                </div>
                <h3 className="font-display text-lg font-semibold text-[#161513]">
                    Sign in to browse listings
                </h3>
                <p className="mt-1.5 max-w-sm text-sm text-[#57534e]">
                    ReuseVU is verified for Vanderbilt students. Sign in or
                    refresh your session to continue.
                </p>
                <div className="mt-6 flex flex-wrap justify-center gap-2.5">
                    <button
                        type="button"
                        onClick={() => window.location.reload()}
                        className="rounded-full border border-[#d4cfc4] bg-white px-5 py-2.5 text-sm font-medium text-[#161513] hover:bg-[#f3f1ec]"
                    >
                        Refresh page
                    </button>
                    <Link
                        href="/login"
                        className="rounded-full bg-[#161513] px-5 py-2.5 text-sm font-medium text-white hover:bg-[#2a2825]"
                    >
                        Sign in
                    </Link>
                </div>
            </div>
        );
    }

    return (
        <div className="col-span-full flex flex-col items-center justify-center px-4 py-16 text-center">
            <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-full border border-[#e7e4dd] bg-white">
                <Package className="h-5 w-5 text-[#8a847c]" />
            </div>
            <h3 className="font-display text-lg font-semibold text-[#161513]">
                No listings in this category yet
            </h3>
            <p className="mt-1.5 max-w-sm text-sm text-[#57534e]">
                Check back soon or browse everything currently posted across
                campus.
            </p>
            {onViewAll && (
                <button
                    type="button"
                    onClick={onViewAll}
                    className="mt-6 rounded-full bg-[#161513] px-5 py-2.5 text-sm font-medium text-white hover:bg-[#2a2825]"
                >
                    View all listings
                </button>
            )}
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
        <div className="col-span-full flex flex-col items-center justify-center px-4 py-16 text-center">
            <h3 className="font-display text-lg font-semibold text-[#161513]">
                {authenticationError
                    ? 'Refreshing your session'
                    : 'Marketplace temporarily unavailable'}
            </h3>
            <p className="mt-1.5 max-w-sm text-sm text-[#57534e]">
                {authenticationError
                    ? 'Your session is being refreshed. Try loading the listings again.'
                    : 'We could not load listings right now. Please try again in a moment.'}
            </p>
            {onRetry && (
                <button
                    type="button"
                    onClick={onRetry}
                    className="mt-6 inline-flex items-center gap-2 rounded-full bg-[#161513] px-5 py-2.5 text-sm font-medium text-white hover:bg-[#2a2825]"
                >
                    <RefreshCw className="h-4 w-4" />
                    Try again
                </button>
            )}
        </div>
    );
}

/**
 * Responsive marketplace grid.
 */
export function ListingsGrid({
    listings,
    isLoading = false,
    isEmpty = false,
    onViewAll,
    loadError,
    onRetry,
}: ListingsGridProps) {
    if (isLoading) {
        return (
            <div className="grid grid-cols-2 gap-3.5 sm:gap-5 md:grid-cols-3 lg:grid-cols-4">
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

    if (isEmpty || listings.length === 0) {
        return (
            <div className="grid grid-cols-1">
                <EmptyState onViewAll={onViewAll} />
            </div>
        );
    }

    return (
        <div className="grid grid-cols-2 gap-3.5 sm:gap-5 md:grid-cols-3 lg:grid-cols-4">
            {listings.map((listing, index) => (
                <ListingCard
                    key={listing.id}
                    listing={listing}
                    showCarousel={true}
                    priority={index < 4}
                />
            ))}
        </div>
    );
}
