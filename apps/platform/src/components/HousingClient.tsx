'use client';

import { useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { House, RefreshCw } from 'lucide-react';
import type {
    HousingGender,
    HousingListing,
    HousingSortOption,
} from '@reusevu/shared-types';
import { HousingCard } from '@/components/HousingCard';
import { Pagination } from '@/components/Pagination';
import { ScrollToTop } from '@/components/ScrollToTop';
import { ViewSwitch } from '@/components/ViewSwitch';
import type { ListingsLoadError } from '@/components/HomeClient';
import { buildHousingHref, type HousingFilters } from '@/lib/utils/housing';

const RENT_OPTIONS = [600, 800, 1000, 1200, 1500, 2000];
const WALK_OPTIONS = [10, 15, 20, 30, 45];
const SORT_LABELS: Record<HousingSortOption, string> = {
    closest: 'Closest to Rand',
    cheapest: 'Cheapest',
    newest: 'Newest',
};

interface HousingClientProps {
    listings: HousingListing[];
    filters: HousingFilters;
    total: number;
    totalPages: number;
    loadError: ListingsLoadError | null;
}

const selectClassName =
    'px-3 py-2 bg-white border border-gray-300 rounded-lg text-sm font-medium text-gray-700 hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-[#b68c3d]/40';

/**
 * Housing view of the home page: places near campus from the Vandy Housing
 * GroupMe, and a toggle to see people looking for a place instead.
 *
 * @param {HousingClientProps} props - Component props.
 * @returns {JSX.Element} The housing feed with filters.
 */
export function HousingClient({
    listings,
    filters,
    total,
    totalPages,
    loadError,
}: HousingClientProps) {
    const router = useRouter();
    const isSeeking = filters.kind === 'seeking';

    /**
     * Applies a filter change, returning to the first page.
     *
     * @param {Partial<HousingFilters>} change - Filters to change.
     * @returns {void}
     */
    const applyFilters = useCallback(
        (change: Partial<HousingFilters>) => {
            router.push(buildHousingHref({ ...filters, page: 1, ...change }), {
                scroll: false,
            });
        },
        [router, filters]
    );

    /**
     * Moves to another page of results and scrolls to the top.
     *
     * @param {number} page - Page to show.
     * @returns {void}
     */
    const handlePageChange = useCallback(
        (page: number) => {
            router.push(buildHousingHref({ ...filters, page }));
            window.scrollTo({ top: 0, behavior: 'smooth' });
        },
        [router, filters]
    );

    /**
     * Reads a numeric select value, where an empty value means no filter.
     *
     * @param {string} value - The select's value.
     * @returns {number | null} The number, or null for "Any".
     */
    const readOptionalNumber = (value: string): number | null =>
        value === '' ? null : Number(value);

    return (
        <>
            <ViewSwitch value="housing" />

            <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
                <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between mb-6">
                    <div>
                        <h1 className="text-2xl md:text-3xl font-bold text-gray-900">
                            {isSeeking
                                ? 'People looking for housing'
                                : 'Housing near Vandy'}
                        </h1>
                        <p className="text-sm text-gray-500 mt-1">
                            {isSeeking
                                ? 'Have a room to fill? These people are looking.'
                                : 'Sublets, leases, and rooms from the Vandy Housing GroupMe, measured to Rand.'}
                            {total > 0 && ` ${total} active.`}
                        </p>
                    </div>

                    <div
                        role="tablist"
                        aria-label="Post type"
                        className="inline-flex self-start p-1 bg-gray-100 rounded-lg"
                    >
                        {(
                            [
                                ['offering', 'Places'],
                                ['seeking', 'People looking'],
                            ] as const
                        ).map(([kind, label]) => (
                            <button
                                key={kind}
                                role="tab"
                                aria-selected={filters.kind === kind}
                                onClick={() =>
                                    applyFilters({
                                        kind,
                                        sortBy:
                                            kind === 'seeking'
                                                ? 'newest'
                                                : 'closest',
                                    })
                                }
                                className={`px-3 py-1.5 rounded-md text-sm font-medium transition-colors ${
                                    filters.kind === kind
                                        ? 'bg-white text-gray-900 shadow-sm'
                                        : 'text-gray-600 hover:text-gray-900'
                                }`}
                            >
                                {label}
                            </button>
                        ))}
                    </div>
                </div>

                <div className="flex flex-wrap gap-2 mb-6">
                    <label className="sr-only" htmlFor="housing-sort">
                        Sort
                    </label>
                    <select
                        id="housing-sort"
                        className={selectClassName}
                        value={filters.sortBy}
                        onChange={(event) =>
                            applyFilters({
                                sortBy: event.target.value as HousingSortOption,
                            })
                        }
                    >
                        {(Object.keys(SORT_LABELS) as HousingSortOption[]).map(
                            (option) => (
                                <option key={option} value={option}>
                                    Sort: {SORT_LABELS[option]}
                                </option>
                            )
                        )}
                    </select>

                    <label className="sr-only" htmlFor="housing-rent">
                        {isSeeking ? 'Budget' : 'Max rent'}
                    </label>
                    <select
                        id="housing-rent"
                        className={selectClassName}
                        value={filters.maxRent ?? ''}
                        onChange={(event) =>
                            applyFilters({
                                maxRent: readOptionalNumber(event.target.value),
                            })
                        }
                    >
                        <option value="">
                            {isSeeking ? 'Any budget' : 'Any rent'}
                        </option>
                        {RENT_OPTIONS.map((amount) => (
                            <option key={amount} value={amount}>
                                Up to ${amount.toLocaleString()}/mo
                            </option>
                        ))}
                    </select>

                    {!isSeeking && (
                        <>
                            <label className="sr-only" htmlFor="housing-walk">
                                Max walk to Rand
                            </label>
                            <select
                                id="housing-walk"
                                className={selectClassName}
                                value={filters.maxWalkMinutes ?? ''}
                                onChange={(event) =>
                                    applyFilters({
                                        maxWalkMinutes: readOptionalNumber(
                                            event.target.value
                                        ),
                                    })
                                }
                            >
                                <option value="">Any distance</option>
                                {WALK_OPTIONS.map((minutes) => (
                                    <option key={minutes} value={minutes}>
                                        Within {minutes} min walk
                                    </option>
                                ))}
                            </select>
                        </>
                    )}

                    <label className="sr-only" htmlFor="housing-gender">
                        Open to
                    </label>
                    <select
                        id="housing-gender"
                        className={selectClassName}
                        value={filters.gender ?? ''}
                        onChange={(event) =>
                            applyFilters({
                                gender:
                                    event.target.value === ''
                                        ? null
                                        : (event.target.value as HousingGender),
                            })
                        }
                    >
                        <option value="">Open to anyone</option>
                        <option value="female">Open to women</option>
                        <option value="male">Open to men</option>
                    </select>
                </div>

                {loadError ? (
                    <div className="flex flex-col items-center justify-center py-16 text-center">
                        <p className="text-gray-700 font-medium">
                            {loadError === 'authentication'
                                ? 'Sign in with your Vanderbilt account to see housing.'
                                : "We couldn't load housing right now."}
                        </p>
                        {loadError === 'unavailable' && (
                            <button
                                onClick={() => router.refresh()}
                                className="mt-4 inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#b68c3d] text-white text-sm font-medium hover:bg-[#a07a2f]"
                            >
                                <RefreshCw className="w-4 h-4" />
                                Try again
                            </button>
                        )}
                    </div>
                ) : listings.length === 0 ? (
                    <div className="flex flex-col items-center justify-center py-16 text-center">
                        <House className="w-12 h-12 text-gray-300 mb-3" />
                        <p className="text-gray-700 font-medium">
                            Nothing matches these filters
                        </p>
                        <p className="text-sm text-gray-500 mt-1">
                            Try a higher rent or a longer walk.
                        </p>
                    </div>
                ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 md:gap-6">
                        {listings.map((listing, index) => (
                            <HousingCard
                                key={listing.id}
                                listing={listing}
                                priority={index < 3}
                            />
                        ))}
                    </div>
                )}

                {listings.length > 0 && totalPages > 1 && (
                    <Pagination
                        currentPage={filters.page}
                        totalPages={totalPages}
                        onPageChange={handlePageChange}
                    />
                )}
            </main>

            <ScrollToTop />
        </>
    );
}
