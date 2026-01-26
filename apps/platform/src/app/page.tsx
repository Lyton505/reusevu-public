'use client';

import { useAuth } from '@/context/AuthContext';
import { Navbar } from '@/components/Navbar';
import { ProtectedRoute } from '@/components/ProtectedRoute';
import { CategorySelector } from '@/components/CategorySelector';
import { SelectedFilters } from '@/components/SelectedFilters';
import { ListingsGrid } from '@/components/ListingsGrid';
import { SortDropdown, type SortOption } from '@/components/SortDropdown';
import { Pagination } from '@/components/Pagination';
import { ScrollToTop } from '@/components/ScrollToTop';
import { MobileFilterSort } from '@/components/MobileFilterSort';
import { useSearchParams, useRouter } from 'next/navigation';
import { Suspense, useState, useEffect, useCallback } from 'react';
import type { ProductCategorySlug } from '@/lib/constants/categories';
import type { Listing, ListingsResponse } from '@reusevu/shared-types';
import { apiClient } from '@/lib/apiClient';

/**
 * Home page content with marketplace browsing
 * Manages category, sort, and pagination via URL search params
 */
function HomeContent() {
    const { user, loading: authLoading } = useAuth();
    const router = useRouter();
    const searchParams = useSearchParams();

    // State
    const [listings, setListings] = useState<Listing[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const [totalPages, setTotalPages] = useState(1);
    const [total, setTotal] = useState(0);
    const [cachedListings, setCachedListings] = useState<Listing[]>([]);

    // Get params from URL
    const selectedCategory =
        (searchParams.get('category') as ProductCategorySlug) || 'all';
    const currentPage = Number(searchParams.get('page')) || 1;
    const sortBy = (searchParams.get('sortBy') as SortOption) || 'newest';

    /**
     * Fetch listings from API
     */
    const fetchListings = useCallback(
        async (category: string, sort: SortOption, page: number) => {
            try {
                setIsLoading(true);

                const params = new URLSearchParams({
                    category,
                    sortBy: sort,
                    page: page.toString(),
                    limit: '32',
                });

                const response = await apiClient(
                    `/listings?${params.toString()}`
                );

                if (!response.ok) {
                    console.error('Failed to fetch listings:', response);
                    throw new Error('Failed to fetch listings');
                }

                const data: ListingsResponse = await response.json();

                setListings(data.items);
                setCachedListings(data.items);
                setTotalPages(data.pagination.totalPages);
                setTotal(data.pagination.total);
            } catch (error) {
                console.error('Error fetching listings:', error);
                setListings([]);
            } finally {
                setIsLoading(false);
            }
        },
        []
    );

    /**
     * Apply client-side filtering and sorting
     */
    const applyClientSideFiltering = useCallback(
        (allListings: Listing[], category: string, sort: SortOption) => {
            let filtered = [...allListings];

            // Filter by category
            if (category !== 'all') {
                filtered = filtered.filter((listing) =>
                    listing.productCategory?.includes(category)
                );
            }

            // Sort
            filtered.sort((a, b) => {
                switch (sort) {
                    case 'price-asc':
                        // Best Offer (null) last, freebies (0) first
                        if (a.price === null && b.price === null) return 0;
                        if (a.price === null) return 1; // a goes to end
                        if (b.price === null) return -1; // b goes to end
                        return a.price - b.price; // Normal sort (0 will be first)

                    case 'price-desc':
                        // Best Offer (null) last, highest prices first
                        if (a.price === null && b.price === null) return 0;
                        if (a.price === null) return 1; // a goes to end
                        if (b.price === null) return -1; // b goes to end
                        return b.price - a.price; // Normal descending sort

                    case 'newest':
                    default:
                        return b.created_at - a.created_at;
                }
            });

            return filtered;
        },
        []
    );

    /**
     * Handle category change with smart caching
     */
    const handleCategoryChange = useCallback(
        (category: ProductCategorySlug) => {
            const params = new URLSearchParams(searchParams.toString());

            if (category === 'all') {
                params.delete('category');
            } else {
                params.set('category', category);
            }

            // Check if we can use cached data
            const filtered = applyClientSideFiltering(
                cachedListings,
                category,
                sortBy
            );

            if (filtered.length >= 20) {
                // Use cached data, stay on current page
                setListings(filtered.slice(0, 30));
                params.delete('page'); // Reset to page 1
            } else {
                // Need to fetch from backend
                params.delete('page'); // Reset to page 1
            }

            router.push(`?${params.toString()}`, { scroll: false });
        },
        [searchParams, router, cachedListings, sortBy, applyClientSideFiltering]
    );

    /**
     * Handle sort change
     */
    const handleSortChange = useCallback(
        (newSort: SortOption) => {
            const params = new URLSearchParams(searchParams.toString());
            params.set('sortBy', newSort);
            router.push(`?${params.toString()}`, { scroll: false });
        },
        [searchParams, router]
    );

    /**
     * Handle page change
     */
    const handlePageChange = useCallback(
        (page: number) => {
            const params = new URLSearchParams(searchParams.toString());
            params.set('page', page.toString());
            router.push(`?${params.toString()}`); // Allow scroll

            // Scroll to top
            window.scrollTo({ top: 0, behavior: 'smooth' });
        },
        [searchParams, router]
    );

    /**
     * Remove category filter (reset to "all")
     */
    const handleRemoveCategory = useCallback(() => {
        handleCategoryChange('all');
    }, [handleCategoryChange]);

    /**
     * Handle View All button in empty state
     */
    const handleViewAll = useCallback(() => {
        handleCategoryChange('all');
    }, [handleCategoryChange]);

    // Fetch listings on mount and when params change
    // Wait for auth to be ready before fetching
    useEffect(() => {
        if (!authLoading) {
            fetchListings(selectedCategory, sortBy, currentPage);
        }
    }, [selectedCategory, sortBy, currentPage, fetchListings, authLoading]);

    return (
        <ProtectedRoute>
            <div className="min-h-screen bg-[#fafafa]">
                <Navbar />

                {/* Category Selector */}
                <CategorySelector
                    selectedCategory={selectedCategory}
                    onCategoryChange={handleCategoryChange}
                />

                {/* Selected Filters */}
                <SelectedFilters
                    selectedCategory={selectedCategory}
                    onRemoveCategory={handleRemoveCategory}
                />

                {/* Main Content */}
                <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
                    {/* Header with Sort */}
                    <div className="flex items-center justify-between mb-6">
                        <div>
                            <h1 className="text-2xl md:text-3xl font-bold text-gray-900">
                                Featured at Vandy
                                {/* <span className="ml-3 text-xs bg-orange-100 text-orange-700 px-2.5 py-1 rounded-full font-semibold uppercase tracking-wide">
                                    Hot Picks
                                </span> */}
                            </h1>
                            {total > 0 && (
                                <p className="text-sm text-gray-500 mt-1">
                                    Showing {listings.length} of {total}{' '}
                                    listings
                                </p>
                            )}
                        </div>

                        {/* Desktop Sort */}
                        <div className="hidden md:block">
                            <SortDropdown
                                value={sortBy}
                                onChange={handleSortChange}
                            />
                        </div>
                    </div>

                    {/* Mobile Filter & Sort */}
                    <div className="md:hidden mb-6">
                        <MobileFilterSort
                            sortBy={sortBy}
                            onSortChange={handleSortChange}
                        />
                    </div>

                    {/* Listings Grid */}
                    <ListingsGrid
                        listings={listings}
                        isLoading={isLoading}
                        isEmpty={!isLoading && listings.length === 0}
                        onViewAll={handleViewAll}
                    />

                    {/* Pagination */}
                    {!isLoading && listings.length > 0 && (
                        <Pagination
                            currentPage={currentPage}
                            totalPages={totalPages}
                            onPageChange={handlePageChange}
                        />
                    )}
                </main>

                {/* Scroll to Top Button */}
                <ScrollToTop />
            </div>
        </ProtectedRoute>
    );
}

/**
 * Home page with Suspense boundary for search params
 */
export default function Home() {
    return (
        <Suspense fallback={<div>Loading...</div>}>
            <HomeContent />
        </Suspense>
    );
}
