import { Suspense } from 'react';
import { SearchResultsClient } from '@/components/SearchResultsClient';
import { serverApiClient } from '@/lib/serverApiClient';
import type { Listing } from '@reusevu/shared-types';
import { redirect } from 'next/navigation';

// Force dynamic rendering for this page
export const dynamic = 'force-dynamic';

interface SearchPageProps {
    searchParams: Promise<{
        q?: string;
        category?: string;
        condition?: string;
        minPrice?: string;
        maxPrice?: string;
        freeOnly?: string;
        sort?: 'relevance' | 'newest' | 'price-asc' | 'price-desc' | 'direct';
        page?: string;
    }>;
}

/**
 * Search Results Page
 * Server component that fetches initial search results
 */
export default async function SearchPage({ searchParams }: SearchPageProps) {
    const params = await searchParams;
    const query = params.q || '';

    // console.log('[Search Page] params:', params); // Debug log

    // Redirect to home if no query
    if (!query.trim()) {
        redirect('/');
    }

    const page = parseInt(params.page || '1', 10);
    const limit = 30;

    // Build search URL with filters
    const searchUrl = new URLSearchParams();
    searchUrl.set('q', query);
    searchUrl.set('page', page.toString());
    searchUrl.set('limit', limit.toString());

    if (params.category) {
        searchUrl.set('category', params.category);
    }
    if (params.condition) {
        searchUrl.set('condition', params.condition);
    }
    if (params.minPrice) {
        searchUrl.set('minPrice', params.minPrice);
    }
    if (params.maxPrice) {
        searchUrl.set('maxPrice', params.maxPrice);
    }
    if (params.freeOnly === 'true') {
        searchUrl.set('freeOnly', 'true');
    }
    if (params.sort) {
        searchUrl.set('sort', params.sort);
    }

    // Fetch search results from API
    let listings: Listing[] = [];
    let total = 0;
    let totalPages = 0;
    let hasMore = false;
    let error: string | null = null;

    try {
        const response = await serverApiClient(
            `/search?${searchUrl.toString()}`
        );

        if (response.ok) {
            const data = await response.json();
            listings = data.items || [];
            total = data.pagination?.total || 0;
            totalPages = data.pagination?.totalPages || 0;
            hasMore = data.pagination?.hasMore || false;
        } else {
            error = 'Failed to load search results';
        }
    } catch (err) {
        // console.error('Search error:', err);
        error = 'Failed to load search results';
    }

    return (
        <Suspense fallback={<SearchResultsLoading />}>
            <SearchResultsClient
                initialListings={listings}
                query={query}
                currentPage={page}
                totalPages={totalPages}
                total={total}
                hasMore={hasMore}
                error={error}
                searchParams={params}
            />
        </Suspense>
    );
}

function SearchResultsLoading() {
    return (
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
            <div className="animate-pulse">
                <div className="h-8 bg-gray-200 rounded w-1/3 mb-4"></div>
                <div className="h-4 bg-gray-200 rounded w-1/4 mb-8"></div>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
                    {[...Array(8)].map((_, i) => (
                        <div
                            key={i}
                            className="h-64 bg-gray-200 rounded-lg"
                        ></div>
                    ))}
                </div>
            </div>
        </div>
    );
}
