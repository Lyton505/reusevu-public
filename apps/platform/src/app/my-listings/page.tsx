'use client';

import { useState, useEffect } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { Trash2 } from 'lucide-react';
import { auth } from '@/lib/firebase';
import { appConfig } from '@/lib/config';
import type { Listing } from '@reusevu/shared-types';

interface GroupedListings {
    active: Listing[];
    pending: Listing[];
    sold: Listing[];
    rejected: Listing[];
}

/**
 * My Listings Page
 * Shows all listings created by the logged-in user
 * Grouped by status: active, pending, sold, rejected
 */
export default function MyListingsPage() {
    const router = useRouter();
    const searchParams = useSearchParams();
    const [listings, setListings] = useState<Listing[]>([]);
    const [grouped, setGrouped] = useState<GroupedListings>({
        active: [],
        pending: [],
        sold: [],
        rejected: [],
    });
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [updatingId, setUpdatingId] = useState<string | null>(null);

    /**
     * Fetch user's listings
     */
    const fetchListings = async () => {
        // console.log('fetchListings called');
        try {
            if (!auth) {
                // console.log('Auth not available, redirecting to login');
                router.push('/login');
                return;
            }
            const user = auth.currentUser;
            // console.log('Current user:', user?.uid || 'null');
            if (!user) {
                // console.log('No user found, redirecting to login');
                router.push('/login');
                return;
            }

            // console.log('Getting token...');
            const token = await user.getIdToken();
            // console.log(
            //     'Fetching from:',
            //     `${appConfig.backendBaseUrl}/my-listings`
            // );
            const response = await fetch(
                `${appConfig.backendBaseUrl}/my-listings`,
                {
                    headers: {
                        Authorization: `Bearer ${token}`,
                    },
                }
            );

            // console.log('Response status:', response.status);
            if (!response.ok) {
                throw new Error('Failed to fetch listings');
            }

            const data = await response.json();
            // console.log('Fetched listings data:', data);
            setListings(data.listings || []);
            setGrouped(
                data.grouped || {
                    active: [],
                    pending: [],
                    sold: [],
                    rejected: [],
                }
            );
            setLoading(false);
        } catch (err) {
            // console.error('Error fetching listings:', err);
            setError(
                err instanceof Error ? err.message : 'Failed to load listings'
            );
            setLoading(false);
        }
    };

    /**
     * Mark listing as sold
     */
    const markAsSold = async (listingId: string) => {
        if (!confirm('Mark this listing as sold?')) return;

        setUpdatingId(listingId);
        try {
            if (!auth) return;
            const user = auth.currentUser;
            if (!user) return;

            const token = await user.getIdToken();
            const response = await fetch(
                `${appConfig.backendBaseUrl}/listings/${listingId}`,
                {
                    method: 'PATCH',
                    headers: {
                        Authorization: `Bearer ${token}`,
                        'Content-Type': 'application/json',
                    },
                    body: JSON.stringify({ status: 'sold' }),
                }
            );

            if (!response.ok) {
                throw new Error('Failed to update listing');
            }

            // Refresh listings
            await fetchListings();
        } catch (err) {
            // console.error('Error marking as sold:', err);
            alert('Failed to mark listing as sold. Please try again.');
        } finally {
            setUpdatingId(null);
        }
    };

    /**
     * Delete listing
     */
    const deleteListing = async (listingId: string) => {
        if (
            !confirm(
                'Are you sure you want to delete this listing? This action cannot be undone.'
            )
        )
            return;

        setUpdatingId(listingId);
        try {
            if (!auth) return;
            const user = auth.currentUser;
            if (!user) return;

            const token = await user.getIdToken();
            const response = await fetch(
                `${appConfig.backendBaseUrl}/listings/${listingId}`,
                {
                    method: 'PATCH',
                    headers: {
                        Authorization: `Bearer ${token}`,
                        'Content-Type': 'application/json',
                    },
                    body: JSON.stringify({ delete: true }),
                }
            );

            if (!response.ok) {
                throw new Error('Failed to delete listing');
            }

            // Refresh listings
            await fetchListings();
        } catch (err) {
            // console.error('Error deleting listing:', err);
            alert('Failed to delete listing. Please try again.');
        } finally {
            setUpdatingId(null);
        }
    };

    useEffect(() => {
        // Wait for Firebase auth to initialize
        if (!auth) return;

        const unsubscribe = auth.onAuthStateChanged((user) => {
            // console.log('Auth state changed:', user?.uid || 'null');
            if (user) {
                fetchListings();
            } else {
                // console.log('No authenticated user, redirecting');
                router.push('/login');
            }
        });

        return () => unsubscribe();
    }, []);

    if (loading) {
        return (
            <div className="min-h-screen bg-gray-50 flex items-center justify-center">
                <div className="text-center">
                    <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-[#a07a2f] mx-auto mb-4"></div>
                    <p className="text-gray-600">Loading your listings...</p>
                </div>
            </div>
        );
    }

    return (
        <div className="min-h-screen bg-gray-50 py-8 px-4">
            <div className="max-w-6xl mx-auto">
                {/* Header */}
                <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 mb-8">
                    <div>
                        <h1 className="text-3xl font-bold text-gray-900">
                            My Listings
                        </h1>
                        <p className="text-gray-600 mt-1">
                            Manage your marketplace items
                        </p>
                    </div>
                    <Link
                        href="/add-listing"
                        className="px-6 py-3 bg-[#a07a2f] text-white rounded-lg font-medium hover:bg-[#8c6e28] transition-colors text-center md:w-auto"
                    >
                        + Create Listing
                    </Link>
                </div>

                {/* Success message */}
                {searchParams?.get('created') === 'true' && (
                    <div className="mb-6 p-4 bg-green-50 border border-green-200 rounded-lg">
                        <p className="text-green-800">
                            ✓ Listing created successfully! It's being processed
                            and will appear soon.
                        </p>
                    </div>
                )}

                {/* Error */}
                {error && (
                    <div className="mb-6 p-4 bg-red-50 border border-red-200 rounded-lg">
                        <p className="text-red-800">{error}</p>
                    </div>
                )}

                {/* Empty State */}
                {listings.length === 0 && !loading && (
                    <div className="bg-white rounded-lg shadow-sm p-12 text-center">
                        <svg
                            className="w-16 h-16 text-gray-400 mx-auto mb-4"
                            fill="none"
                            stroke="currentColor"
                            viewBox="0 0 24 24"
                        >
                            <path
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                strokeWidth={2}
                                d="M20 13V6a2 2 0 00-2-2H6a2 2 0 00-2 2v7m16 0v5a2 2 0 01-2 2H6a2 2 0 01-2-2v-5m16 0h-2.586a1 1 0 00-.707.293l-2.414 2.414a1 1 0 01-.707.293h-3.172a1 1 0 01-.707-.293l-2.414-2.414A1 1 0 006.586 13H4"
                            />
                        </svg>
                        <h2 className="text-xl font-semibold text-gray-900 mb-2">
                            No listings yet
                        </h2>
                        <p className="text-gray-600 mb-6">
                            Create your first listing to start selling!
                        </p>
                        <Link
                            href="/add-listing"
                            className="inline-block px-6 py-3 bg-[#a07a2f] text-white rounded-lg font-medium hover:bg-[#8c6e28] transition-colors"
                        >
                            Create Listing
                        </Link>
                    </div>
                )}

                {/* Listings Grid */}
                {listings.length > 0 && (
                    <div className="space-y-8">
                        {/* Active Listings */}
                        {grouped.active.length > 0 && (
                            <Section
                                title="Active"
                                count={grouped.active.length}
                                badge="bg-green-100 text-green-800"
                            >
                                <ListingGrid
                                    listings={grouped.active}
                                    onMarkSold={markAsSold}
                                    onDelete={deleteListing}
                                    updatingId={updatingId}
                                />
                            </Section>
                        )}

                        {/* Pending Listings */}
                        {grouped.pending.length > 0 && (
                            <Section
                                title="Pending Review"
                                count={grouped.pending.length}
                                badge="bg-yellow-100 text-yellow-800"
                            >
                                <div className="bg-white rounded-lg shadow-sm p-6">
                                    <p className="text-sm text-gray-600 mb-4">
                                        Your listings are being reviewed. This
                                        usually takes a few moments.
                                    </p>
                                    <ol className="space-y-2">
                                        {grouped.pending.map(
                                            (listing, index) => (
                                                <li
                                                    key={listing.id}
                                                    className="text-gray-900"
                                                >
                                                    <span className="font-medium">
                                                        {index + 1}.
                                                    </span>{' '}
                                                    {listing.title} -{' '}
                                                    <span className="text-[#a07a2f] font-semibold">
                                                        {listing.price !== null
                                                            ? `$${listing.price.toFixed(2)}`
                                                            : 'Best Offer'}
                                                    </span>
                                                </li>
                                            )
                                        )}
                                    </ol>
                                </div>
                            </Section>
                        )}

                        {/* Sold Listings */}
                        {grouped.sold.length > 0 && (
                            <Section
                                title="Sold"
                                count={grouped.sold.length}
                                badge="bg-gray-100 text-gray-800"
                            >
                                <ListingGrid
                                    listings={grouped.sold}
                                    onMarkSold={markAsSold}
                                    onDelete={deleteListing}
                                    updatingId={updatingId}
                                    isSold
                                />
                            </Section>
                        )}

                        {/* Rejected Listings */}
                        {grouped.rejected.length > 0 && (
                            <Section
                                title="Rejected"
                                count={grouped.rejected.length}
                                badge="bg-red-100 text-red-800"
                            >
                                <ListingGrid
                                    listings={grouped.rejected}
                                    onMarkSold={markAsSold}
                                    onDelete={deleteListing}
                                    updatingId={updatingId}
                                    isRejected
                                />
                            </Section>
                        )}
                    </div>
                )}
            </div>
        </div>
    );
}

/**
 * Section component for grouped listings
 */
function Section({
    title,
    count,
    badge,
    children,
}: {
    title: string;
    count: number;
    badge: string;
    children: React.ReactNode;
}) {
    return (
        <div>
            <div className="flex items-center gap-3 mb-4">
                <h2 className="text-xl font-semibold text-gray-900">{title}</h2>
                <span
                    className={`px-2.5 py-0.5 rounded-full text-sm font-medium ${badge}`}
                >
                    {count}
                </span>
            </div>
            {children}
        </div>
    );
}

/**
 * Listing grid component
 */
function ListingGrid({
    listings,
    onMarkSold,
    onDelete,
    updatingId,
    isPending = false,
    isSold = false,
    isRejected = false,
}: {
    listings: Listing[];
    onMarkSold: (id: string) => void;
    onDelete: (id: string) => void;
    updatingId: string | null;
    isPending?: boolean;
    isSold?: boolean;
    isRejected?: boolean;
}) {
    return (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {listings.map((listing) => (
                <div
                    key={listing.id}
                    className="bg-white rounded-lg shadow-sm overflow-hidden"
                >
                    {/* Image */}
                    <div className="relative h-48 bg-gray-200">
                        {listing.image_urls[0] ? (
                            <img
                                src={listing.image_urls[0]}
                                alt={listing.title}
                                className="w-full h-full object-cover"
                            />
                        ) : (
                            <div className="w-full h-full flex items-center justify-center">
                                <svg
                                    className="w-12 h-12 text-gray-400"
                                    fill="none"
                                    stroke="currentColor"
                                    viewBox="0 0 24 24"
                                >
                                    <path
                                        strokeLinecap="round"
                                        strokeLinejoin="round"
                                        strokeWidth={2}
                                        d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z"
                                    />
                                </svg>
                            </div>
                        )}

                        {/* Status Badge */}
                        {isPending && (
                            <div className="absolute top-2 right-2 px-3 py-1 bg-yellow-500 text-white text-xs font-semibold rounded-full">
                                Processing...
                            </div>
                        )}
                        {isSold && (
                            <div className="absolute top-2 right-2 px-3 py-1 bg-gray-800 text-white text-xs font-semibold rounded-full">
                                SOLD
                            </div>
                        )}
                        {isRejected && (
                            <div className="absolute top-2 right-2 px-3 py-1 bg-red-500 text-white text-xs font-semibold rounded-full">
                                Rejected
                            </div>
                        )}
                    </div>

                    {/* Content */}
                    <div className="p-4">
                        <h3 className="font-semibold text-gray-900 mb-1 line-clamp-1">
                            {listing.title}
                        </h3>
                        <p className="text-lg font-bold text-[#a07a2f] mb-2">
                            {listing.price !== null
                                ? `$${listing.price.toFixed(2)}`
                                : 'Best Offer'}
                        </p>

                        {isRejected && listing.rejection_reason && (
                            <div className="mb-3 p-2 bg-red-50 border border-red-200 rounded text-xs text-red-800">
                                {listing.rejection_reason}
                            </div>
                        )}

                        {isPending && (
                            <p className="text-sm text-gray-600 mb-3">
                                Your listing is being reviewed. This usually
                                takes a few moments.
                            </p>
                        )}

                        {/* Action Buttons */}
                        <div className="flex gap-2 mt-4">
                            <button
                                onClick={() => onDelete(listing.id)}
                                disabled={updatingId === listing.id}
                                className="flex-1 px-3 py-2 bg-gray-100 text-gray-700 text-sm font-medium rounded hover:bg-gray-200 disabled:opacity-50 disabled:cursor-not-allowed transition-colors flex items-center justify-center gap-2"
                            >
                                <Trash2 className="w-4 h-4" />
                                {updatingId === listing.id
                                    ? 'Deleting...'
                                    : 'Delete'}
                            </button>

                            {!isPending && !isSold && !isRejected && (
                                <button
                                    onClick={() => onMarkSold(listing.id)}
                                    disabled={updatingId === listing.id}
                                    className="flex-1 px-3 py-2 bg-green-600 text-white text-sm font-medium rounded hover:bg-green-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                                >
                                    {updatingId === listing.id
                                        ? 'Updating...'
                                        : 'Mark Sold'}
                                </button>
                            )}
                        </div>
                    </div>
                </div>
            ))}
        </div>
    );
}
