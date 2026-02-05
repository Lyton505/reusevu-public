'use client';

import { useState, useCallback, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { Search, SlidersHorizontal, SearchX } from 'lucide-react';
import { ListingsGrid } from '@/components/ListingsGrid';
import { Pagination } from '@/components/Pagination';
import { CategorySelector } from '@/components/CategorySelector';
import { SortDropdown, type SortOption } from '@/components/SortDropdown';
import { ScrollToTop } from '@/components/ScrollToTop';
import { useAuth } from '@/context/AuthContext';
import Link from 'next/link';
import type { Listing } from '@reusevu/shared-types';
import type { ProductCategorySlug } from '@/lib/constants/categories';

interface SearchResultsClientProps {
    initialListings: Listing[];
    query: string;
    currentPage: number;
    totalPages: number;
    total: number;
    hasMore: boolean;
    error: string | null;
    searchParams: {
        q?: string;
        category?: string;
        condition?: string;
        minPrice?: string;
        maxPrice?: string;
        freeOnly?: string;
        sort?: 'relevance' | 'newest' | 'price-asc' | 'price-desc' | 'direct';
        page?: string;
    };
}

/**
 * Client component for search results page
 * Handles filtering, sorting, and pagination
 */
export function SearchResultsClient({
    initialListings,
    query,
    currentPage,
    totalPages,
    total,
    hasMore,
    error,
    searchParams,
}: SearchResultsClientProps) {
    const router = useRouter();
    const { user, loading: authLoading } = useAuth();
    const [isLoading, setIsLoading] = useState(false);

    const currentSort: SortOption =
        (searchParams.sort as SortOption) || 'relevance';
    const selectedCategory: ProductCategorySlug =
        (searchParams.category as ProductCategorySlug) || 'all';

    /**
     * Reset loading state when new results are received
     */
    useEffect(() => {
        setIsLoading(false);
    }, [initialListings, searchParams]);

    /**
     * Update URL with new search params and trigger navigation
     */
    const updateSearch = useCallback(
        (updates: Partial<SearchResultsClientProps['searchParams']>) => {
            setIsLoading(true);

            const params = new URLSearchParams();

            // Always preserve query
            params.set('q', query);

            // Apply updates
            const newParams = { ...searchParams, ...updates };

            if (newParams.category && newParams.category !== 'all') {
                params.set('category', newParams.category);
            }
            if (newParams.sort && newParams.sort !== 'relevance') {
                params.set('sort', newParams.sort);
            }
            if (newParams.page && newParams.page !== '1') {
                params.set('page', newParams.page);
            }

            router.push(`/search?${params.toString()}`);
        },
        [query, searchParams, router]
    );

    /**
     * Handle sort change
     */
    const handleSortChange = (newSort: SortOption) => {
        updateSearch({ sort: newSort, page: '1' });
    };

    /**
     * Handle category change
     */
    const handleCategoryChange = (category: ProductCategorySlug) => {
        updateSearch({ category, page: '1' });
    };

    /**
     * Handle page change
     */
    const handlePageChange = (page: number) => {
        updateSearch({ page: page.toString() });
        window.scrollTo({ top: 0, behavior: 'smooth' });
    };

    if (error) {
        return (
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
                <div className="text-center">
                    <h2 className="text-2xl font-bold text-gray-900 mb-4">
                        Something went wrong
                    </h2>
                    <p className="text-gray-600 mb-6">{error}</p>
                    <button
                        onClick={() => router.push('/')}
                        className="inline-flex items-center gap-2 px-4 py-2 bg-[#b68c3d] text-white rounded-lg hover:bg-[#a07a2f] transition-colors"
                    >
                        Back to Home
                    </button>
                </div>
            </div>
        );
    }

    return (
        <div className="min-h-screen bg-[#fafafa]">
            {/* Search Header */}
            <div className="bg-white border-b border-gray-200">
                <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
                    <div className="flex items-center gap-3">
                        <Search className="h-5 w-5 text-gray-400" />
                        <div>
                            <h1 className="text-xl font-semibold text-gray-900">
                                Results for &quot;{query}&quot;
                            </h1>
                            {total > 0 && (
                                <p className="text-sm text-gray-500 mt-1">
                                    {total} {total === 1 ? 'item' : 'items'}{' '}
                                    found
                                </p>
                            )}
                        </div>
                    </div>
                </div>
            </div>

            {/* Category Filter */}
            <div className="bg-white border-b border-gray-200">
                <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
                    <CategorySelector
                        selectedCategory={selectedCategory}
                        onCategoryChange={handleCategoryChange}
                    />
                </div>
            </div>

            {/* Results */}
            <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
                {/* Sort and Filter Controls */}
                <div className="flex items-center justify-between mb-6">
                    <div className="flex items-center gap-2">
                        <SlidersHorizontal className="h-5 w-5 text-gray-400" />
                        <span className="text-sm text-gray-600">Filters</span>
                    </div>
                    <SortDropdown
                        value={currentSort}
                        onChange={handleSortChange}
                        searchOnly={true}
                    />
                </div>

                {/* Loading State */}
                {isLoading && (
                    <div className="flex items-center justify-center py-12">
                        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-[#b68c3d]"></div>
                    </div>
                )}

                {/* Empty State */}
                {!isLoading && initialListings.length === 0 && (
                    <div className="flex flex-col items-center justify-center py-16 text-center">
                        {!authLoading && !user ? (
                            <>
                                <div className="w-20 h-20 bg-gray-100 rounded-full flex items-center justify-center mb-6">
                                    <svg
                                        className="w-10 h-10 text-gray-400"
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
                                <h2 className="text-xl font-semibold text-gray-900 mb-2">
                                    Please Log In
                                </h2>
                                <p className="text-gray-600 max-w-md mb-6">
                                    You need to be logged in to search listings.
                                    Please log in or refresh the page.
                                </p>
                                <div className="flex flex-col sm:flex-row gap-3 justify-center">
                                    <button
                                        onClick={() => window.location.reload()}
                                        className="px-6 py-3 bg-white border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 transition-colors font-medium"
                                    >
                                        Refresh Page
                                    </button>
                                    <Link
                                        href="/login"
                                        className="px-6 py-3 bg-[#b68c3d] text-white rounded-lg hover:bg-[#a07a2f] transition-colors font-medium"
                                    >
                                        Go to Login
                                    </Link>
                                </div>
                            </>
                        ) : (
                            <>
                                <div className="w-20 h-20 bg-gray-100 rounded-full flex items-center justify-center mb-6">
                                    <SearchX className="w-10 h-10 text-gray-400" />
                                </div>
                                <h2 className="text-xl font-semibold text-gray-900 mb-2">
                                    No items found
                                </h2>
                                <p className="text-gray-600 max-w-md mb-6">
                                    We couldn&apos;t find any items matching
                                    &quot;{query}&quot;. Try adjusting your
                                    search or filters.
                                </p>
                                <button
                                    onClick={() => router.push('/')}
                                    className="inline-flex items-center gap-2 px-6 py-3 bg-[#b68c3d] text-white rounded-lg hover:bg-[#a07a2f] transition-colors"
                                >
                                    Browse All Listings
                                </button>
                            </>
                        )}
                    </div>
                )}

                {/* Results Grid */}
                {!isLoading && initialListings.length > 0 && (
                    <ListingsGrid
                        listings={initialListings}
                        isLoading={false}
                        isEmpty={false}
                    />
                )}

                {/* Pagination */}
                {!isLoading && initialListings.length > 0 && totalPages > 1 && (
                    <div className="mt-8">
                        <Pagination
                            currentPage={currentPage}
                            totalPages={totalPages}
                            onPageChange={handlePageChange}
                        />
                    </div>
                )}
            </main>

            <ScrollToTop />
        </div>
    );
}
