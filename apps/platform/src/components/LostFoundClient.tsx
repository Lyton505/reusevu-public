'use client';

import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { PackageSearch, RefreshCw, Search, X } from 'lucide-react';
import {
    LOST_FOUND_CATEGORIES,
    type LostFoundCategory,
    type LostFoundItem,
} from '@reusevu/shared-types';
import { LostFoundCard } from '@/components/LostFoundCard';
import { Pagination } from '@/components/Pagination';
import { ScrollToTop } from '@/components/ScrollToTop';
import { ViewSwitch } from '@/components/ViewSwitch';
import type { ListingsLoadError } from '@/components/HomeClient';
import {
    LOST_FOUND_CATEGORY_LABELS,
    buildLostFoundHref,
    type LostFoundFilters,
} from '@/lib/utils/lostFound';

interface LostFoundClientProps {
    items: LostFoundItem[];
    filters: LostFoundFilters;
    total: number;
    totalPages: number;
    loadError: ListingsLoadError | null;
}

/**
 * Lost & Found view of the home page: lost and found items from the Lost
 * and Found, Vandy! GroupMe in one feed, newest first, with search and
 * category filters.
 *
 * @param {LostFoundClientProps} props - Component props.
 * @returns {JSX.Element} The lost and found feed.
 */
export function LostFoundClient({
    items,
    filters,
    total,
    totalPages,
    loadError,
}: LostFoundClientProps) {
    const router = useRouter();
    const [query, setQuery] = useState(filters.q);

    // Keep the box in step when the URL changes, e.g. on back navigation.
    useEffect(() => {
        setQuery(filters.q);
    }, [filters.q]);

    /**
     * Applies a filter change, returning to the first page.
     *
     * @param {Partial<LostFoundFilters>} change - Filters to change.
     * @returns {void}
     */
    const applyFilters = useCallback(
        (change: Partial<LostFoundFilters>) => {
            router.push(
                buildLostFoundHref({ ...filters, page: 1, ...change }),
                { scroll: false }
            );
        },
        [router, filters]
    );

    /**
     * Runs the search typed in the box.
     *
     * @param {FormEvent<HTMLFormElement>} event - The form submission.
     * @returns {void}
     */
    const handleSearch = (event: FormEvent<HTMLFormElement>): void => {
        event.preventDefault();
        applyFilters({ q: query.trim() });
    };

    /**
     * Moves to another page of results and scrolls to the top.
     *
     * @param {number} page - Page to show.
     * @returns {void}
     */
    const handlePageChange = useCallback(
        (page: number) => {
            router.push(buildLostFoundHref({ ...filters, page }));
            window.scrollTo({ top: 0, behavior: 'smooth' });
        },
        [router, filters]
    );

    const chips: Array<LostFoundCategory | 'all'> = [
        'all',
        ...LOST_FOUND_CATEGORIES,
    ];

    return (
        <>
            <ViewSwitch value="lost-found" />

            <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
                <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between mb-5">
                    <div>
                        <h1 className="text-2xl md:text-3xl font-bold text-gray-900">
                            Lost & Found
                        </h1>
                        <p className="text-sm text-gray-500 mt-1">
                            From the Lost and Found, Vandy! GroupMe, last 120
                            days.
                            {total > 0 && ` ${total} open.`}
                        </p>
                    </div>

                    <form
                        onSubmit={handleSearch}
                        role="search"
                        className="relative w-full md:w-80"
                    >
                        <label htmlFor="lost-found-search" className="sr-only">
                            Search lost and found
                        </label>
                        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                        <input
                            id="lost-found-search"
                            type="search"
                            value={query}
                            onChange={(event) => setQuery(event.target.value)}
                            placeholder="Search, e.g. AirPods or Stevenson"
                            maxLength={60}
                            className="w-full rounded-lg border border-gray-300 bg-white py-2 pl-9 pr-9 text-sm text-gray-900 placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-[#b68c3d]/40"
                        />
                        {filters.q && (
                            <button
                                type="button"
                                onClick={() => {
                                    setQuery('');
                                    applyFilters({ q: '' });
                                }}
                                className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1 text-gray-400 hover:text-gray-700"
                                aria-label="Clear search"
                            >
                                <X className="w-4 h-4" />
                            </button>
                        )}
                    </form>
                </div>

                <div
                    className="-mx-4 mb-6 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:px-0"
                    aria-label="Categories"
                >
                    {chips.map((chip) => {
                        const isActive = filters.category === chip;
                        return (
                            <button
                                key={chip}
                                onClick={() => applyFilters({ category: chip })}
                                aria-pressed={isActive}
                                className={`shrink-0 rounded-full border px-3 py-1.5 text-sm font-medium transition-colors ${
                                    isActive
                                        ? 'border-gray-900 bg-gray-900 text-white'
                                        : 'border-gray-300 bg-white text-gray-700 hover:bg-gray-50'
                                }`}
                            >
                                {chip === 'all'
                                    ? 'All'
                                    : LOST_FOUND_CATEGORY_LABELS[chip]}
                            </button>
                        );
                    })}
                </div>

                {loadError ? (
                    <div className="flex flex-col items-center justify-center py-16 text-center">
                        <p className="text-gray-700 font-medium">
                            {loadError === 'authentication'
                                ? 'Sign in with your Vanderbilt account to see lost and found items.'
                                : "We couldn't load lost and found items right now."}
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
                ) : items.length === 0 ? (
                    <div className="flex flex-col items-center justify-center py-16 text-center">
                        <PackageSearch className="w-12 h-12 text-gray-300 mb-3" />
                        <p className="text-gray-700 font-medium">
                            {filters.q
                                ? `Nothing matches "${filters.q}"`
                                : 'Nothing here yet'}
                        </p>
                        <p className="text-sm text-gray-500 mt-1">
                            Try another category, or post in the GroupMe so
                            people know to look.
                        </p>
                    </div>
                ) : (
                    <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4 md:gap-6">
                        {items.map((item, index) => (
                            <LostFoundCard
                                key={item.id}
                                item={item}
                                priority={index < 4}
                            />
                        ))}
                    </div>
                )}

                {items.length > 0 && totalPages > 1 && (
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
