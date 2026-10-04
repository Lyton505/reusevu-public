'use client';

import { CategorySelector } from '@/components/CategorySelector';
import { SelectedFilters } from '@/components/SelectedFilters';
import { ListingsGrid } from '@/components/ListingsGrid';
import { SortDropdown, type SortOption } from '@/components/SortDropdown';
import { Pagination } from '@/components/Pagination';
import { ScrollToTop } from '@/components/ScrollToTop';
import { MobileFilterSort } from '@/components/MobileFilterSort';
import { ViewSwitch } from '@/components/ViewSwitch';
import { useRouter } from 'next/navigation';
import { useCallback } from 'react';
import type { ProductCategorySlug } from '@/lib/constants/categories';
import type { Listing } from '@reusevu/shared-types';

export type ListingsLoadError = 'authentication' | 'unavailable';

interface HomeClientProps {
    initialListings: Listing[];
    selectedCategory: ProductCategorySlug;
    currentPage: number;
    sortBy: SortOption;
    totalPages: number;
    total: number;
    loadError: ListingsLoadError | null;
}

/**
 * Client component for home page interactivity
 * Handles category, sort, and pagination changes via URL updates
 */
export function HomeClient({
    initialListings,
    selectedCategory,
    currentPage,
    sortBy,
    totalPages,
    total,
    loadError,
}: HomeClientProps) {
    const router = useRouter();

    /**
     * Handle category change - updates URL params
     */
    const handleCategoryChange = useCallback(
        (category: ProductCategorySlug) => {
            const params = new URLSearchParams();

            if (category !== 'all') {
                params.set('category', category);
            }

            // Preserve sort if not default
            if (sortBy !== 'newest') {
                params.set('sortBy', sortBy);
            }

            // Reset to page 1 when changing category
            const query = params.toString();
            router.push(query ? `/?${query}` : '/', { scroll: false });
        },
        [router, sortBy]
    );

    /**
     * Handle sort change - updates URL params
     */
    const handleSortChange = useCallback(
        (newSort: SortOption) => {
            const params = new URLSearchParams();

            // Preserve category
            if (selectedCategory !== 'all') {
                params.set('category', selectedCategory);
            }

            if (newSort !== 'newest') {
                params.set('sortBy', newSort);
            }

            // Preserve current page
            if (currentPage > 1) {
                params.set('page', currentPage.toString());
            }

            const query = params.toString();
            router.push(query ? `/?${query}` : '/', { scroll: false });
        },
        [router, selectedCategory, currentPage]
    );

    /**
     * Handle page change - updates URL params and scrolls to top
     */
    const handlePageChange = useCallback(
        (page: number) => {
            const params = new URLSearchParams();

            // Preserve category
            if (selectedCategory !== 'all') {
                params.set('category', selectedCategory);
            }

            // Preserve sort
            if (sortBy !== 'newest') {
                params.set('sortBy', sortBy);
            }

            // Add page param if not page 1
            if (page > 1) {
                params.set('page', page.toString());
            }

            const query = params.toString();
            router.push(query ? `/?${query}` : '/');

            // Scroll to top
            window.scrollTo({ top: 0, behavior: 'smooth' });
        },
        [router, selectedCategory, sortBy]
    );

    /**
     * Remove category filter - reset to "all"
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

    const handleRetry = useCallback(() => {
        router.refresh();
    }, [router]);

    return (
        <>
            {/* Marketplace / Housing switch */}
            <ViewSwitch value="marketplace" />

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
                        </h1>
                        {total > 0 && (
                            <p className="text-sm text-gray-500 mt-1">
                                Showing {initialListings.length} of {total}{' '}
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
                    listings={initialListings}
                    isLoading={false}
                    isEmpty={initialListings.length === 0}
                    onViewAll={handleViewAll}
                    loadError={loadError}
                    onRetry={handleRetry}
                />

                {/* Pagination */}
                {initialListings.length > 0 && totalPages > 1 && (
                    <Pagination
                        currentPage={currentPage}
                        totalPages={totalPages}
                        onPageChange={handlePageChange}
                    />
                )}
            </main>

            {/* Scroll to Top Button */}
            <ScrollToTop />
        </>
    );
}
