'use client';

import { useRouter } from 'next/navigation';
import { ArrowLeft } from 'lucide-react';
import { UserAvatar } from '@/components/UserAvatar';
import { ListingsGrid } from '@/components/ListingsGrid';
import { Pagination } from '@/components/Pagination';
import type { Listing } from '@reusevu/shared-types';

/**
 * User/Seller information interface
 */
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
 * Client component for seller profile page
 * Displays seller information and their active listings with pagination
 */
export function SellerProfileClient({
    seller,
    listings,
    currentPage,
    totalPages,
    total,
}: SellerProfileClientProps) {
    const router = useRouter();

    /**
     * Handle page change - updates URL params and scrolls to top
     */
    const handlePageChange = (page: number) => {
        const params = new URLSearchParams();

        if (page > 1) {
            params.set('page', page.toString());
        }

        const query = params.toString();
        router.push(`/seller/${seller.firebaseUid}${query ? `?${query}` : ''}`);

        // Scroll to top
        window.scrollTo({ top: 0, behavior: 'smooth' });
    };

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
                    <h1 className="text-lg font-semibold text-gray-900">
                        Seller Profile
                    </h1>
                </div>
            </div>

            {/* Main Content */}
            <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
                {/* Seller Info Card */}
                <div className="bg-white rounded-lg p-6 mb-8 shadow-sm">
                    <div className="flex items-center gap-4 mb-4">
                        <UserAvatar
                            name={seller.displayName}
                            imageUrl={seller.photoURL}
                            size="lg"
                        />
                        <div>
                            <h2 className="text-2xl font-bold text-gray-900">
                                {seller.displayName}
                            </h2>
                            <p className="text-sm text-gray-600">
                                {seller.vanderbiltEmail}
                            </p>
                        </div>
                    </div>
                </div>

                {/* Listings Section */}
                <div className="mb-6">
                    <h3 className="text-xl font-semibold text-gray-900 mb-4">
                        Listings by {seller.displayName} ({total} active)
                    </h3>
                </div>

                {/* Listings or Empty State */}
                {listings.length > 0 ? (
                    <>
                        <ListingsGrid listings={listings} />

                        {/* Pagination */}
                        {totalPages > 1 && (
                            <div className="mt-8">
                                <Pagination
                                    currentPage={currentPage}
                                    totalPages={totalPages}
                                    onPageChange={handlePageChange}
                                />
                            </div>
                        )}
                    </>
                ) : (
                    <div className="bg-white rounded-lg p-12 text-center">
                        <p className="text-gray-600 text-lg">
                            No active listings
                        </p>
                    </div>
                )}
            </main>
        </div>
    );
}
