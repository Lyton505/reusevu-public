import { HomeClient, type ListingsLoadError } from '@/components/HomeClient';
import { HousingClient } from '@/components/HousingClient';
import { LostFoundClient } from '@/components/LostFoundClient';
import {
    DEFAULT_HOUSING_FILTERS,
    type HousingFilters,
} from '@/lib/utils/housing';
import type { LostFoundFilters } from '@/lib/utils/lostFound';
import { serverApiClient } from '@/lib/serverApiClient';
import type { ProductCategorySlug } from '@/lib/constants/categories';
import type { SortOption } from '@/components/SortDropdown';
import {
    LOST_FOUND_CATEGORIES,
    type HousingListingsResponse,
    type ListingsResponse,
    type LostFoundCategory,
    type LostFoundItemsResponse,
} from '@reusevu/shared-types';

/**
 * Server Component - Home page with marketplace browsing
 * Fetches listings server-side and manages URL search params
 * Auth check handled by middleware
 * ISR enabled with 60-second revalidation for performance
 */
export const revalidate = 60;
export const dynamic = 'force-dynamic';

type HomeSearchParams = {
    view?: string;
    category?: string;
    sortBy?: string;
    page?: string;
    kind?: string;
    maxRent?: string;
    maxWalk?: string;
    gender?: string;
    q?: string;
};

/**
 * Reads a positive number from a search param.
 *
 * @param {string | undefined} value - Raw search param.
 * @returns {number | null} The number, or null when absent or invalid.
 */
function readPositiveNumber(value: string | undefined): number | null {
    const parsed = Number(value);
    return value && Number.isFinite(parsed) && parsed > 0 ? parsed : null;
}

/**
 * Parses the Housing view's filters from the URL, falling back to defaults
 * for anything missing or invalid.
 *
 * @param {HomeSearchParams} params - The page's search params.
 * @returns {HousingFilters} The filters to apply.
 */
function parseHousingFilters(params: HomeSearchParams): HousingFilters {
    const kind = params.kind === 'seeking' ? 'seeking' : 'offering';
    const sortBy =
        params.sortBy === 'cheapest' ||
        params.sortBy === 'newest' ||
        params.sortBy === 'closest'
            ? params.sortBy
            : DEFAULT_HOUSING_FILTERS.sortBy;
    const gender =
        params.gender === 'female' || params.gender === 'male'
            ? params.gender
            : null;

    return {
        kind,
        sortBy,
        maxRent: readPositiveNumber(params.maxRent),
        maxWalkMinutes: readPositiveNumber(params.maxWalk),
        gender,
        page: readPositiveNumber(params.page) ?? 1,
    };
}

/**
 * Renders the Housing view of the home page.
 *
 * @param {HomeSearchParams} params - The page's search params.
 * @returns {Promise<JSX.Element>} The housing feed.
 */
async function HousingView({ params }: { params: HomeSearchParams }) {
    const filters = parseHousingFilters(params);
    let housing: HousingListingsResponse = {
        items: [],
        pagination: {
            page: 1,
            limit: 30,
            total: 0,
            totalPages: 1,
            hasMore: false,
        },
    };
    let loadError: ListingsLoadError | null = null;

    try {
        const query = new URLSearchParams({
            kind: filters.kind,
            sortBy: filters.sortBy,
            page: filters.page.toString(),
            limit: '30',
        });
        if (filters.maxRent !== null) {
            query.set('maxRent', filters.maxRent.toString());
        }
        if (filters.maxWalkMinutes !== null) {
            query.set('maxWalkMinutes', filters.maxWalkMinutes.toString());
        }
        if (filters.gender !== null) query.set('gender', filters.gender);

        const response = await serverApiClient(`/housing?${query.toString()}`);
        if (response.ok) {
            housing = await response.json();
        } else {
            loadError =
                response.status === 401 || response.status === 403
                    ? 'authentication'
                    : 'unavailable';
            console.error('Failed to fetch housing', {
                status: response.status,
            });
        }
    } catch (error) {
        loadError = 'unavailable';
        console.error('Error fetching housing', error);
    }

    return (
        <HousingClient
            listings={housing.items}
            filters={filters}
            total={housing.pagination.total}
            totalPages={housing.pagination.totalPages}
            loadError={loadError}
        />
    );
}

/**
 * Parses the Lost & Found view's filters from the URL, falling back to
 * defaults for anything missing or invalid.
 *
 * @param {HomeSearchParams} params - The page's search params.
 * @returns {LostFoundFilters} The filters to apply.
 */
function parseLostFoundFilters(params: HomeSearchParams): LostFoundFilters {
    const category = LOST_FOUND_CATEGORIES.find(
        (candidate) => candidate === params.category
    );
    return {
        category: (category as LostFoundCategory | undefined) ?? 'all',
        q: (params.q ?? '').trim().slice(0, 60),
        page: readPositiveNumber(params.page) ?? 1,
    };
}

/**
 * Renders the Lost & Found view of the home page.
 *
 * @param {HomeSearchParams} params - The page's search params.
 * @returns {Promise<JSX.Element>} The lost and found feed.
 */
async function LostFoundView({ params }: { params: HomeSearchParams }) {
    const filters = parseLostFoundFilters(params);
    let result: LostFoundItemsResponse = {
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
        const query = new URLSearchParams({
            category: filters.category,
            page: filters.page.toString(),
            limit: '32',
        });
        if (filters.q) query.set('q', filters.q);

        const response = await serverApiClient(
            `/lost-found?${query.toString()}`
        );
        if (response.ok) {
            result = await response.json();
        } else {
            loadError =
                response.status === 401 || response.status === 403
                    ? 'authentication'
                    : 'unavailable';
            console.error('Failed to fetch lost and found', {
                status: response.status,
            });
        }
    } catch (error) {
        loadError = 'unavailable';
        console.error('Error fetching lost and found', error);
    }

    return (
        <LostFoundClient
            items={result.items}
            filters={filters}
            total={result.pagination.total}
            totalPages={result.pagination.totalPages}
            loadError={loadError}
        />
    );
}

export default async function Home({
    searchParams,
}: {
    searchParams: Promise<HomeSearchParams>;
}) {
    // Await searchParams (Next.js 15+ requirement)
    const params = await searchParams;

    if (params.view === 'housing') {
        return <HousingView params={params} />;
    }

    if (params.view === 'lost-found') {
        return <LostFoundView params={params} />;
    }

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
