import { HomeClient, type ListingsLoadError } from '@/components/HomeClient';
import { serverApiClient } from '@/lib/serverApiClient';
import type { ProductCategorySlug } from '@/lib/constants/categories';
import type { SortOption } from '@/components/SortDropdown';
import type { ListingsResponse } from '@reusevu/shared-types';

/**
 * Server Component - Home page with marketplace browsing
 * Fetches listings server-side and manages URL search params
 * Auth check handled by middleware
 * ISR enabled with 60-second revalidation for performance
 */
export const revalidate = 60;
export const dynamic = 'force-dynamic';

export default async function Home({
    searchParams,
}: {
    searchParams: Promise<{
        category?: string;
        sortBy?: string;
        page?: string;
    }>;
}) {
    // Await searchParams (Next.js 15+ requirement)
    const params = await searchParams;

    // Extract and validate search params
    const selectedCategory = (params.category as ProductCategorySlug) || 'all';
    const currentPage = Number(params.page) || 1;
    const sortBy = (params.sortBy as SortOption) || 'newest';

    // Fetch listings server-side
    let listings: ListingsResponse = {
        items: [],
        pagination: {
            page: 1,
            limit: 32,
            total: 0,
            totalPages: 1,
            hasMore: false,
        },
    };
    let loadError: ListingsLoadError | null = null;

    try {
        const queryParams = new URLSearchParams({
            category: selectedCategory,
            sortBy,
            page: currentPage.toString(),
            limit: '32',
        });

        const response = await serverApiClient(
            `/listings?${queryParams.toString()}`
        );

        if (response.ok) {
            listings = await response.json();
        } else {
            loadError =
                response.status === 401 || response.status === 403
                    ? 'authentication'
                    : 'unavailable';
            console.error('Failed to fetch listings', {
                status: response.status,
            });
        }
    } catch (error) {
        loadError = 'unavailable';
        console.error('Error fetching listings', error);
    }

    return (
        <HomeClient
            initialListings={listings.items}
            selectedCategory={selectedCategory}
            currentPage={currentPage}
            sortBy={sortBy}
            totalPages={listings.pagination.totalPages}
            total={listings.pagination.total}
            loadError={loadError}
        />
    );
}
