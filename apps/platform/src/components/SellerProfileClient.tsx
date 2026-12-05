'use client';

import { useRouter } from 'next/navigation';
import { ArrowLeft, BadgeCheck } from 'lucide-react';
import { UserAvatar } from '@/components/UserAvatar';
import { ListingsGrid } from '@/components/ListingsGrid';
import { Pagination } from '@/components/Pagination';
import type { Listing } from '@reusevu/shared-types';

interface SellerInfo {
    firebaseUid: string;
    displayName: string;
    email: string;
    photoURL?: string;
    vanderbiltEmail: string;
}

interface SellerProfileClientProps {
    seller: SellerInfo;
    listings: Listing[];
    currentPage: number;
    totalPages: number;
    total: number;
}

/**
 * Seller profile page displaying verified seller info and active listings.
 */
export function SellerProfileClient({
    seller,
    listings,
    currentPage,
    totalPages,
    total,
}: SellerProfileClientProps) {
    const router = useRouter();

    const handlePageChange = (page: number) => {
        const params = new URLSearchParams();
        if (page > 1) params.set('page', page.toString());
        const query = params.toString();
        router.push(`/seller/${seller.firebaseUid}${query ? `?${query}` : ''}`);
        window.scrollTo({ top: 0, behavior: 'smooth' });
    };

    return (
        <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
            <button
                type="button"
                onClick={() => router.back()}
                className="mb-5 inline-flex items-center gap-1.5 text-sm font-medium text-[#57534e] transition-colors hover:text-[#161513]"
            >
                <ArrowLeft className="h-4 w-4" />
                Back
            </button>

            <div className="mb-8 rounded-2xl border border-[#e7e4dd] bg-white p-6">
                <div className="flex items-center gap-4">
                    <UserAvatar
                        name={seller.displayName}
                        imageUrl={seller.photoURL}
                        size="lg"
                    />
                    <div className="min-w-0">
                        <h1 className="truncate font-display text-2xl font-semibold tracking-[-0.02em] text-[#161513]">
                            {seller.displayName}
                        </h1>
                        <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#57534e]">
                            <span className="inline-flex items-center gap-1 font-medium text-[#967028]">
                                <BadgeCheck className="h-3.5 w-3.5" />
                                Verified Vanderbilt student
                            </span>
                            {seller.vanderbiltEmail && (
                                <span className="text-[#8a847c]">
                                    {seller.vanderbiltEmail}
                                </span>
                            )}
                        </div>
                    </div>
                </div>
            </div>

            <div className="mb-5">
                <h2 className="font-display text-lg font-semibold text-[#161513]">
                    Listings by {seller.displayName}{' '}
                    <span className="text-sm font-normal tabular-nums text-[#8a847c]">
                        ({total} active)
                    </span>
                </h2>
            </div>

            {listings.length > 0 ? (
                <>
                    <ListingsGrid listings={listings} />
                    {totalPages > 1 && (
                        <Pagination
                            currentPage={currentPage}
                            totalPages={totalPages}
                            onPageChange={handlePageChange}
                        />
                    )}
                </>
            ) : (
                <div className="rounded-2xl border border-[#e7e4dd] bg-white p-12 text-center">
                    <p className="text-sm text-[#57534e]">
                        No active listings right now.
                    </p>
                </div>
            )}
        </main>
    );
}
