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
import {
    getCategoryBySlug,
    type ProductCategorySlug,
} from '@/lib/constants/categories';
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
 * Client component for Marketplace feed interactivity.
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
    const activeCategory = getCategoryBySlug(selectedCategory);

    const handleCategoryChange = useCallback(
        (category: ProductCategorySlug) => {
            const params = new URLSearchParams();
            if (category !== 'all') {
                params.set('category', category);
            }
            if (sortBy !== 'newest') {
                params.set('sortBy', sortBy);
            }
            const query = params.toString();
            router.push(query ? `/?${query}` : '/', { scroll: false });
        },
        [router, sortBy]
    );

    const handleSortChange = useCallback(
        (newSort: SortOption) => {
            const params = new URLSearchParams();
            if (selectedCategory !== 'all') {
                params.set('category', selectedCategory);
            }
            if (newSort !== 'newest') {
                params.set('sortBy', newSort);
            }
            if (currentPage > 1) {
                params.set('page', currentPage.toString());
            }
            const query = params.toString();
            router.push(query ? `/?${query}` : '/', { scroll: false });
        },
        [router, selectedCategory, currentPage]
    );

    const handlePageChange = useCallback(
        (page: number) => {
            const params = new URLSearchParams();
            if (selectedCategory !== 'all') {
                params.set('category', selectedCategory);
            }
            if (sortBy !== 'newest') {
                params.set('sortBy', sortBy);
            }
            if (page > 1) {
                params.set('page', page.toString());
            }
            const query = params.toString();
            router.push(query ? `/?${query}` : '/');
            window.scrollTo({ top: 0, behavior: 'smooth' });
        },
        [router, selectedCategory, sortBy]
    );

    const handleRemoveCategory = useCallback(() => {
        handleCategoryChange('all');
    }, [handleCategoryChange]);

    const handleViewAll = useCallback(() => {
        handleCategoryChange('all');
    }, [handleCategoryChange]);

    const handleRetry = useCallback(() => {
        router.refresh();
    }, [router]);

    const heading =
        selectedCategory === 'all'
            ? 'Campus Marketplace'
            : activeCategory?.label || 'Campus Marketplace';

    return (
        <>
            <ViewSwitch value="marketplace" />

            <CategorySelector
                selectedCategory={selectedCategory}
                onCategoryChange={handleCategoryChange}
            />

            <SelectedFilters
                selectedCategory={selectedCategory}
                onRemoveCategory={handleRemoveCategory}
            />

            <main className="mx-auto max-w-7xl px-4 py-5 sm:px-6 sm:py-7 lg:px-8">
                {/* Compact Header + Sort on one line across both mobile & desktop */}
                <div className="mb-5 flex items-end justify-between gap-3 sm:mb-6">
                    <div className="min-w-0">
                        <h1 className="font-display text-xl font-semibold tracking-[-0.02em] text-[#161513] sm:text-2xl">
                            {heading}
                        </h1>
                        {total > 0 && (
                            <p className="mt-0.5 text-xs tabular-nums text-[#8a847c] sm:text-sm">
                                {total.toLocaleString()}{' '}
                                {total === 1 ? 'listing' : 'listings'}
                            </p>
                        )}
                    </div>

                    <div className="hidden shrink-0 md:block">
                        <SortDropdown
                            value={sortBy}
                            onChange={handleSortChange}
                        />
                    </div>
                    <div className="shrink-0 md:hidden">
                        <MobileFilterSort
                            sortBy={sortBy}
                            onSortChange={handleSortChange}
                        />
                    </div>
                </div>

                <ListingsGrid
                    listings={initialListings}
                    isLoading={false}
                    isEmpty={initialListings.length === 0}
                    onViewAll={handleViewAll}
                    loadError={loadError}
                    onRetry={handleRetry}
                />

                {initialListings.length > 0 && totalPages > 1 && (
                    <Pagination
                        currentPage={currentPage}
                        totalPages={totalPages}
                        onPageChange={handlePageChange}
                    />
                )}
            </main>

            <ScrollToTop />
        </>
    );
}
