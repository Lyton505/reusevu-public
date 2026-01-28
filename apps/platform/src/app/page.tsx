import { Navbar } from '@/components/Navbar';
import { HomeClient } from '@/components/HomeClient';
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
            console.error('Failed to fetch listings:', response.status);
        }
    } catch (error) {
        console.error('Error fetching listings:', error);
    }

    return (
        <div className="min-h-screen bg-[#fafafa]">
            <Navbar />
            <HomeClient
                initialListings={listings.items}
                selectedCategory={selectedCategory}
                currentPage={currentPage}
                sortBy={sortBy}
                totalPages={listings.pagination.totalPages}
                total={listings.pagination.total}
            />
        </div>
    );
}
