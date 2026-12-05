'use client';

import { useState, useCallback, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { Lock, Search, SearchX } from 'lucide-react';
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
 * Search results page with clean non-duplicated category bar and results grid.
 */
export function SearchResultsClient({
    initialListings,
    query,
    currentPage,
    totalPages,
    total,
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

    useEffect(() => {
        setIsLoading(false);
    }, [initialListings, searchParams]);

    const updateSearch = useCallback(
        (updates: Partial<SearchResultsClientProps['searchParams']>) => {
            setIsLoading(true);
            const params = new URLSearchParams();
            params.set('q', query);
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

    const handleSortChange = (newSort: SortOption) => {
        updateSearch({ sort: newSort, page: '1' });
    };

    const handleCategoryChange = (category: ProductCategorySlug) => {
        updateSearch({ category, page: '1' });
    };

    const handlePageChange = (page: number) => {
        updateSearch({ page: page.toString() });
        window.scrollTo({ top: 0, behavior: 'smooth' });
    };

    if (error) {
        return (
            <div className="mx-auto max-w-md px-4 py-16 text-center">
                <h2 className="font-display text-xl font-semibold text-[#161513]">
                    Something went wrong
                </h2>
                <p className="mt-2 text-sm text-[#57534e]">{error}</p>
                <button
                    type="button"
                    onClick={() => router.push('/')}
                    className="mt-6 rounded-full bg-[#161513] px-5 py-2.5 text-sm font-medium text-white hover:bg-[#2a2825]"
                >
                    Back to marketplace
                </button>
            </div>
        );
    }

    return (
        <div className="min-h-screen bg-[#faf9f6]">
            {/* Search Header */}
            <div className="border-b border-[#e7e4dd] bg-white">
                <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-4 sm:px-6 lg:px-8">
                    <div className="flex items-center gap-3 min-w-0">
                        <Search className="h-4 w-4 shrink-0 text-[#967028]" />
                        <div className="min-w-0">
                            <h1 className="truncate font-display text-lg font-semibold text-[#161513] sm:text-xl">
                                Results for &quot;{query}&quot;
                            </h1>
                            {total > 0 && (
                                <p className="text-xs tabular-nums text-[#8a847c]">
                                    {total} {total === 1 ? 'item' : 'items'}{' '}
                                    found
                                </p>
                            )}
                        </div>
                    </div>

                    <SortDropdown
                        value={currentSort}
                        onChange={handleSortChange}
                        searchOnly={true}
                    />
                </div>
            </div>

            {/* Single clean Category Filter bar (no double-wrapping) */}
            <CategorySelector
                selectedCategory={selectedCategory}
                onCategoryChange={handleCategoryChange}
                sticky={false}
            />

            <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
                {isLoading && (
                    <div className="flex items-center justify-center py-12">
                        <div className="h-7 w-7 animate-spin rounded-full border-2 border-[#e7e4dd] border-t-[#967028]" />
                    </div>
                )}

                {!isLoading && initialListings.length === 0 && (
                    <div className="flex flex-col items-center justify-center rounded-2xl border border-[#e7e4dd] bg-white px-6 py-16 text-center">
                        {!authLoading && !user ? (
                            <>
                                <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-full border border-[#e7e4dd] bg-[#faf9f6] text-[#8a847c]">
                                    <Lock className="h-5 w-5" />
                                </div>
                                <h2 className="font-display text-lg font-semibold text-[#161513]">
                                    Sign in to search listings
                                </h2>
                                <p className="mt-1.5 max-w-sm text-sm text-[#57534e]">
                                    Please sign in with your verified Vanderbilt
                                    account to search the marketplace.
                                </p>
                                <div className="mt-6 flex gap-2.5">
                                    <button
                                        type="button"
                                        onClick={() => window.location.reload()}
                                        className="rounded-full border border-[#d4cfc4] bg-white px-5 py-2.5 text-sm font-medium text-[#161513] hover:bg-[#f3f1ec]"
                                    >
                                        Refresh
                                    </button>
                                    <Link
                                        href="/login"
                                        className="rounded-full bg-[#161513] px-5 py-2.5 text-sm font-medium text-white hover:bg-[#2a2825]"
                                    >
                                        Sign in
                                    </Link>
                                </div>
                            </>
                        ) : (
                            <>
                                <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-full border border-[#e7e4dd] bg-[#faf9f6] text-[#8a847c]">
                                    <SearchX className="h-5 w-5" />
                                </div>
                                <h2 className="font-display text-lg font-semibold text-[#161513]">
                                    No items found
                                </h2>
                                <p className="mt-1.5 max-w-sm text-sm text-[#57534e]">
                                    We couldn&apos;t find any listings matching
                                    &quot;{query}&quot;. Try a broader search or
                                    another category.
                                </p>
                                <button
                                    type="button"
                                    onClick={() => router.push('/')}
                                    className="mt-6 rounded-full bg-[#161513] px-5 py-2.5 text-sm font-medium text-white hover:bg-[#2a2825]"
                                >
                                    Browse all listings
                                </button>
                            </>
                        )}
                    </div>
                )}

                {!isLoading && initialListings.length > 0 && (
                    <ListingsGrid
                        listings={initialListings}
                        isLoading={false}
                        isEmpty={false}
                    />
                )}

                {!isLoading && initialListings.length > 0 && totalPages > 1 && (
                    <Pagination
                        currentPage={currentPage}
                        totalPages={totalPages}
                        onPageChange={handlePageChange}
                    />
                )}
            </main>

            <ScrollToTop />
        </div>
    );
}
