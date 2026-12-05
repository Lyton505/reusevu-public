'use client';

import { useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { ChevronDown, House, RefreshCw, X } from 'lucide-react';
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
import {
    DEFAULT_HOUSING_FILTERS,
    buildHousingHref,
    type HousingFilters,
} from '@/lib/utils/housing';

const RENT_OPTIONS = [600, 800, 1000, 1200, 1500, 2000];
const WALK_OPTIONS = [10, 15, 20, 30, 45];
const SORT_LABELS: Record<HousingSortOption, string> = {
    newest: 'Newest',
    closest: 'Closest to Rand',
    cheapest: 'Lowest rent',
};

interface HousingClientProps {
    listings: HousingListing[];
    filters: HousingFilters;
    total: number;
    totalPages: number;
    loadError: ListingsLoadError | null;
}

/**
 * Pill-styled select wrapper with custom chevron and active-filter tint.
 */
function FilterSelect({
    id,
    label,
    value,
    isActive,
    onChange,
    children,
}: {
    id: string;
    label: string;
    value: string | number;
    isActive?: boolean;
    onChange: (value: string) => void;
    children: React.ReactNode;
}) {
    return (
        <div className="relative">
            <label className="sr-only" htmlFor={id}>
                {label}
            </label>
            <select
                id={id}
                value={value}
                onChange={(event) => onChange(event.target.value)}
                className={`appearance-none rounded-full border py-1.5 pl-3.5 pr-8 text-xs font-medium transition-colors focus:border-[#967028] focus:outline-none focus:ring-2 focus:ring-[#cfae70]/25 sm:text-sm ${
                    isActive
                        ? 'border-[#e8d7b4] bg-[#fbf6ea] text-[#161513]'
                        : 'border-[#e7e4dd] bg-white text-[#57534e] hover:border-[#d4cfc4] hover:text-[#161513]'
                }`}
            >
                {children}
            </select>
            <ChevronDown className="pointer-events-none absolute right-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#8a847c]" />
        </div>
    );
}

/**
 * Housing view of the home page: places near campus from the Vandy Housing
 * GroupMe, and a toggle to see people looking for a place instead.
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

    const hasActiveFilters =
        filters.sortBy !== DEFAULT_HOUSING_FILTERS.sortBy ||
        filters.maxRent !== null ||
        filters.maxWalkMinutes !== null ||
        filters.gender !== null;

    const applyFilters = useCallback(
        (change: Partial<HousingFilters>) => {
            router.push(buildHousingHref({ ...filters, page: 1, ...change }), {
                scroll: false,
            });
        },
        [router, filters]
    );

    const handlePageChange = useCallback(
        (page: number) => {
            router.push(buildHousingHref({ ...filters, page }));
            window.scrollTo({ top: 0, behavior: 'smooth' });
        },
        [router, filters]
    );

    const readOptionalNumber = (value: string): number | null =>
        value === '' ? null : Number(value);

    return (
        <>
            <ViewSwitch value="housing" />

            <main className="mx-auto max-w-7xl px-4 py-5 sm:px-6 sm:py-7 lg:px-8">
                <div className="mb-5 flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
                    <div>
                        <h1 className="font-display text-xl font-semibold tracking-[-0.02em] text-[#161513] sm:text-2xl">
                            {isSeeking
                                ? 'Students looking for housing'
                                : 'Off-campus housing'}
                        </h1>
                        <p className="mt-1 text-sm text-[#57534e]">
                            {isSeeking
                                ? 'Have a room to fill? These Vanderbilt students are looking.'
                                : 'Subleases, leases, and rooms near Vanderbilt, measured to Rand.'}
                            {total > 0 && (
                                <span className="tabular-nums text-[#8a847c]">
                                    {' '}
                                    &middot; {total} active
                                </span>
                            )}
                        </p>
                    </div>

                    <div
                        role="tablist"
                        aria-label="Post type"
                        className="inline-flex self-start rounded-full border border-[#e7e4dd] bg-[#f3f1ec] p-1"
                    >
                        {(
                            [
                                ['offering', 'Places'],
                                ['seeking', 'People looking'],
                            ] as const
                        ).map(([kind, label]) => (
                            <button
                                key={kind}
                                type="button"
                                role="tab"
                                aria-selected={filters.kind === kind}
                                onClick={() => applyFilters({ kind })}
                                className={`whitespace-nowrap rounded-full px-3.5 py-1.5 text-xs font-medium transition-all sm:text-sm ${
                                    filters.kind === kind
                                        ? 'bg-white text-[#161513] shadow-[0_1px_2px_rgba(22,21,19,0.08)]'
                                        : 'text-[#57534e] hover:text-[#161513]'
                                }`}
                            >
                                {label}
                            </button>
                        ))}
                    </div>
                </div>

                {/* Filter Bar */}
                <div className="mb-6 flex flex-wrap items-center gap-2">
                    <FilterSelect
                        id="housing-sort"
                        label="Sort"
                        value={filters.sortBy}
                        isActive={filters.sortBy !== 'newest'}
                        onChange={(value) =>
                            applyFilters({
                                sortBy: value as HousingSortOption,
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
                    </FilterSelect>

                    <FilterSelect
                        id="housing-rent"
                        label={isSeeking ? 'Budget' : 'Max rent'}
                        value={filters.maxRent ?? ''}
                        isActive={filters.maxRent !== null}
                        onChange={(value) =>
                            applyFilters({
                                maxRent: readOptionalNumber(value),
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
                    </FilterSelect>

                    {!isSeeking && (
                        <FilterSelect
                            id="housing-walk"
                            label="Max walk to Rand"
                            value={filters.maxWalkMinutes ?? ''}
                            isActive={filters.maxWalkMinutes !== null}
                            onChange={(value) =>
                                applyFilters({
                                    maxWalkMinutes: readOptionalNumber(value),
                                })
                            }
                        >
                            <option value="">Any distance</option>
                            {WALK_OPTIONS.map((minutes) => (
                                <option key={minutes} value={minutes}>
                                    Within {minutes} min walk
                                </option>
                            ))}
                        </FilterSelect>
                    )}

                    <FilterSelect
                        id="housing-gender"
                        label="Open to"
                        value={filters.gender ?? ''}
                        isActive={filters.gender !== null}
                        onChange={(value) =>
                            applyFilters({
                                gender:
                                    value === ''
                                        ? null
                                        : (value as HousingGender),
                            })
                        }
                    >
                        <option value="">Open to anyone</option>
                        <option value="female">Women only</option>
                        <option value="male">Men only</option>
                    </FilterSelect>

                    {hasActiveFilters && (
                        <button
                            type="button"
                            onClick={() =>
                                applyFilters({
                                    sortBy: DEFAULT_HOUSING_FILTERS.sortBy,
                                    maxRent: null,
                                    maxWalkMinutes: null,
                                    gender: null,
                                })
                            }
                            className="inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-xs font-medium text-[#57534e] transition-colors hover:bg-[#f3f1ec] hover:text-[#161513]"
                        >
                            <X className="h-3.5 w-3.5" />
                            Reset
                        </button>
                    )}
                </div>

                {loadError ? (
                    <div className="flex flex-col items-center justify-center py-16 text-center">
                        <p className="font-medium text-[#161513]">
                            {loadError === 'authentication'
                                ? 'Sign in with your Vanderbilt account to see housing.'
                                : "We couldn't load housing right now."}
                        </p>
                        {loadError === 'unavailable' && (
                            <button
                                type="button"
                                onClick={() => router.refresh()}
                                className="mt-4 inline-flex items-center gap-2 rounded-full bg-[#161513] px-5 py-2.5 text-sm font-medium text-white hover:bg-[#2a2825]"
                            >
                                <RefreshCw className="h-4 w-4" />
                                Try again
                            </button>
                        )}
                    </div>
                ) : listings.length === 0 ? (
                    <div className="flex flex-col items-center justify-center rounded-2xl border border-[#e7e4dd] bg-white px-6 py-16 text-center">
                        <House className="mb-3 h-10 w-10 text-[#c8c2b7]" />
                        <p className="font-display text-base font-semibold text-[#161513]">
                            No housing posts match these filters
                        </p>
                        <p className="mt-1 text-sm text-[#57534e]">
                            Try raising your max rent or widening the distance
                            filter.
                        </p>
                    </div>
                ) : (
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 md:gap-5 lg:grid-cols-3">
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
