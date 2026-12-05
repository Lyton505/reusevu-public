'use client';

import { useState, useEffect } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { Camera, Check, Package, Plus, Trash2 } from 'lucide-react';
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
 * My Listings page — manage active, pending, sold, and rejected direct posts.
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

    const fetchListings = async () => {
        try {
            if (!auth) {
                router.push('/login');
                return;
            }
            const user = auth.currentUser;
            if (!user) {
                router.push('/login');
                return;
            }

            const token = await user.getIdToken();
            const response = await fetch(
                `${appConfig.backendBaseUrl}/my-listings`,
                {
                    headers: {
                        Authorization: `Bearer ${token}`,
                    },
                }
            );

            if (!response.ok) {
                throw new Error('Failed to fetch listings');
            }

            const data = await response.json();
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
            setError(
                err instanceof Error ? err.message : 'Failed to load listings'
            );
            setLoading(false);
        }
    };

    const markAsSold = async (listingId: string) => {
        if (!confirm('Mark this listing as sold?')) return;

        setUpdatingId(listingId);
        try {
            if (!auth?.currentUser) return;
            const token = await auth.currentUser.getIdToken();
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

            if (!response.ok) throw new Error('Failed to update listing');
            await fetchListings();
        } catch {
            setError('Failed to mark listing as sold. Please try again.');
        } finally {
            setUpdatingId(null);
        }
    };

    const deleteListing = async (listingId: string) => {
        if (
            !confirm(
                'Delete this listing permanently? This action cannot be undone.'
            )
        )
            return;

        setUpdatingId(listingId);
        try {
            if (!auth?.currentUser) return;
            const token = await auth.currentUser.getIdToken();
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

            if (!response.ok) throw new Error('Failed to delete listing');
            await fetchListings();
        } catch {
            setError('Failed to delete listing. Please try again.');
        } finally {
            setUpdatingId(null);
        }
    };

    useEffect(() => {
        if (!auth) return;

        const unsubscribe = auth.onAuthStateChanged((user) => {
            if (user) {
                fetchListings();
            } else {
                router.push('/login');
            }
        });

        return () => unsubscribe();
    }, []);

    if (loading) {
        return (
            <div className="flex min-h-[60vh] items-center justify-center">
                <div className="h-8 w-8 animate-spin rounded-full border-2 border-[#e7e4dd] border-t-[#967028]" />
            </div>
        );
    }

    return (
        <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6 sm:py-8">
            <div className="mb-7 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
                <div>
                    <h1 className="font-display text-2xl font-semibold tracking-[-0.02em] text-[#161513]">
                        My listings
                    </h1>
                    <p className="mt-1 text-sm text-[#57534e]">
                        Manage items you&apos;ve posted directly on ReuseVU.
                    </p>
                </div>
                <Link
                    href="/add-listing"
                    className="inline-flex items-center justify-center gap-1.5 rounded-full bg-[#161513] px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-[#2a2825]"
                >
                    <Plus className="h-4 w-4" />
                    Post listing
                </Link>
            </div>

            {searchParams?.get('created') === 'true' && (
                <div className="mb-6 flex items-center gap-2.5 rounded-xl border border-[#c6e1ca] bg-[#e6f2e8] px-4 py-3 text-sm text-[#265d34]">
                    <Check className="h-4 w-4 shrink-0" />
                    Listing submitted! It is being processed and will appear in
                    the marketplace shortly.
                </div>
            )}

            {error && (
                <div className="mb-6 rounded-xl border border-[#fecdca] bg-[#fef3f2] px-4 py-3 text-sm text-[#b42318]">
                    {error}
                </div>
            )}

            {listings.length === 0 && !loading && (
                <div className="rounded-2xl border border-[#e7e4dd] bg-white p-12 text-center">
                    <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full border border-[#e7e4dd] bg-[#faf9f6] text-[#967028]">
                        <Package className="h-5 w-5" />
                    </div>
                    <h2 className="font-display text-lg font-semibold text-[#161513]">
                        No listings yet
                    </h2>
                    <p className="mt-1.5 text-sm text-[#57534e]">
                        Post your first item to reach verified Vanderbilt
                        students.
                    </p>
                    <Link
                        href="/add-listing"
                        className="mt-6 inline-flex items-center gap-1.5 rounded-full bg-[#161513] px-6 py-2.5 text-sm font-medium text-white hover:bg-[#2a2825]"
                    >
                        <Plus className="h-4 w-4" />
                        Post listing
                    </Link>
                </div>
            )}

            {listings.length > 0 && (
                <div className="space-y-8">
                    {grouped.active.length > 0 && (
                        <Section
                            title="Active"
                            count={grouped.active.length}
                            badge="bg-[#e6f2e8] text-[#265d34]"
                        >
                            <ListingGrid
                                listings={grouped.active}
                                onMarkSold={markAsSold}
                                onDelete={deleteListing}
                                updatingId={updatingId}
                            />
                        </Section>
                    )}

                    {grouped.pending.length > 0 && (
                        <Section
                            title="Pending review"
                            count={grouped.pending.length}
                            badge="bg-[#f7ecd6] text-[#87580c]"
                        >
                            <div className="rounded-2xl border border-[#e7e4dd] bg-white p-5">
                                <p className="mb-3 text-sm text-[#57534e]">
                                    Your listings are being reviewed. This
                                    usually takes just a moment.
                                </p>
                                <ol className="space-y-2 text-sm">
                                    {grouped.pending.map((listing, index) => (
                                        <li
                                            key={listing.id}
                                            className="flex items-center justify-between border-t border-[#f3f1ec] pt-2 text-[#161513] first:border-0 first:pt-0"
                                        >
                                            <span>
                                                <span className="mr-2 font-medium text-[#8a847c]">
                                                    {index + 1}.
                                                </span>
                                                {listing.title}
                                            </span>
                                            <span className="font-semibold tabular-nums text-[#967028]">
                                                {listing.price !== null
                                                    ? `$${listing.price.toFixed(2)}`
                                                    : 'Best Offer'}
                                            </span>
                                        </li>
                                    ))}
                                </ol>
                            </div>
                        </Section>
                    )}

                    {grouped.sold.length > 0 && (
                        <Section
                            title="Sold"
                            count={grouped.sold.length}
                            badge="bg-[#f3f1ec] text-[#57534e]"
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

                    {grouped.rejected.length > 0 && (
                        <Section
                            title="Rejected"
                            count={grouped.rejected.length}
                            badge="bg-[#fef3f2] text-[#b42318]"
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
    );
}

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
        <section>
            <div className="mb-4 flex items-center gap-2.5">
                <h2 className="font-display text-lg font-semibold text-[#161513]">
                    {title}
                </h2>
                <span
                    className={`rounded-full px-2.5 py-0.5 text-xs font-semibold tabular-nums ${badge}`}
                >
                    {count}
                </span>
            </div>
            {children}
        </section>
    );
}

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
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {listings.map((listing) => (
                <div
                    key={listing.id}
                    className="overflow-hidden rounded-xl border border-[#e7e4dd] bg-white"
                >
                    <div className="relative h-48 bg-[#f3f1ec]">
                        {listing.image_urls[0] ? (
                            <img
                                src={listing.image_urls[0]}
                                alt={listing.title}
                                className="h-full w-full object-cover"
                            />
                        ) : (
                            <div className="flex h-full w-full items-center justify-center text-[#c8c2b7]">
                                <Camera className="h-8 w-8" />
                            </div>
                        )}

                        {isPending && (
                            <span className="absolute right-2.5 top-2.5 rounded-full bg-[#f7ecd6] px-2.5 py-0.5 text-xs font-semibold text-[#87580c]">
                                Processing
                            </span>
                        )}
                        {isSold && (
                            <span className="absolute right-2.5 top-2.5 rounded-full bg-[#161513] px-2.5 py-0.5 text-xs font-semibold text-white">
                                Sold
                            </span>
                        )}
                        {isRejected && (
                            <span className="absolute right-2.5 top-2.5 rounded-full bg-[#fef3f2] px-2.5 py-0.5 text-xs font-semibold text-[#b42318]">
                                Rejected
                            </span>
                        )}
                    </div>

                    <div className="p-4">
                        <h3 className="line-clamp-1 text-sm font-semibold text-[#161513]">
                            {listing.title}
                        </h3>
                        <p className="mt-1 font-display text-base font-semibold tabular-nums text-[#161513]">
                            {listing.price !== null
                                ? `$${listing.price.toLocaleString()}`
                                : 'Best Offer'}
                        </p>

                        {isRejected && listing.rejection_reason && (
                            <div className="mt-2.5 rounded-lg border border-[#fecdca] bg-[#fef3f2] p-2.5 text-xs text-[#b42318]">
                                {listing.rejection_reason}
                            </div>
                        )}

                        <div className="mt-4 flex gap-2">
                            <button
                                type="button"
                                onClick={() => onDelete(listing.id)}
                                disabled={updatingId === listing.id}
                                className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-full border border-[#e7e4dd] bg-white px-3 py-2 text-xs font-medium text-[#57534e] transition-colors hover:border-[#fecdca] hover:bg-[#fef3f2] hover:text-[#b42318] disabled:opacity-50"
                            >
                                <Trash2 className="h-3.5 w-3.5" />
                                {updatingId === listing.id
                                    ? 'Deleting...'
                                    : 'Delete'}
                            </button>

                            {!isPending && !isSold && !isRejected && (
                                <button
                                    type="button"
                                    onClick={() => onMarkSold(listing.id)}
                                    disabled={updatingId === listing.id}
                                    className="flex-1 rounded-full bg-[#161513] px-3 py-2 text-xs font-medium text-white transition-colors hover:bg-[#2a2825] disabled:opacity-50"
                                >
                                    {updatingId === listing.id
                                        ? 'Updating...'
                                        : 'Mark sold'}
                                </button>
                            )}
                        </div>
                    </div>
                </div>
            ))}
        </div>
    );
}
