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
 * and Found, Vandy! GroupMe in one feed, newest first.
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

    useEffect(() => {
        setQuery(filters.q);
    }, [filters.q]);

    const applyFilters = useCallback(
        (change: Partial<LostFoundFilters>) => {
            router.push(
                buildLostFoundHref({ ...filters, page: 1, ...change }),
                { scroll: false }
            );
        },
        [router, filters]
    );

    const handleSearch = (event: FormEvent<HTMLFormElement>): void => {
        event.preventDefault();
        applyFilters({ q: query.trim() });
    };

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

            <main className="mx-auto max-w-7xl px-4 py-5 sm:px-6 sm:py-7 lg:px-8">
                <div className="mb-5 flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
                    <div>
                        <h1 className="font-display text-xl font-semibold tracking-[-0.02em] text-[#161513] sm:text-2xl">
                            Lost &amp; Found
                        </h1>
                        <p className="mt-1 text-sm text-[#57534e]">
                            Campus lost and found reports from the last 120
                            days.
                            {total > 0 && (
                                <span className="tabular-nums text-[#8a847c]">
                                    {' '}
                                    &middot; {total} open
                                </span>
                            )}
                        </p>
                    </div>

                    <form
                        onSubmit={handleSearch}
                        role="search"
                        className="relative w-full md:w-72"
                    >
                        <label htmlFor="lost-found-search" className="sr-only">
                            Filter lost and found
                        </label>
                        <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#8a847c]" />
                        <input
                            id="lost-found-search"
                            type="search"
                            value={query}
                            onChange={(event) => setQuery(event.target.value)}
                            placeholder="Filter lost & found (e.g. AirPods)"
                            maxLength={60}
                            className="w-full rounded-full border border-[#e7e4dd] bg-white py-2 pl-9 pr-9 text-sm text-[#161513] placeholder:text-[#8a847c] transition-colors hover:border-[#d4cfc4] focus:border-[#967028] focus:outline-none focus:ring-2 focus:ring-[#cfae70]/25"
                        />
                        {filters.q && (
                            <button
                                type="button"
                                onClick={() => {
                                    setQuery('');
                                    applyFilters({ q: '' });
                                }}
                                className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-full p-1 text-[#8a847c] hover:text-[#161513]"
                                aria-label="Clear filter"
                            >
                                <X className="h-3.5 w-3.5" />
                            </button>
                        )}
                    </form>
                </div>

                <div
                    className="-mx-4 mb-6 flex gap-2 overflow-x-auto px-4 pb-1 scrollbar-hide sm:mx-0 sm:flex-wrap sm:px-0"
                    aria-label="Categories"
                >
                    {chips.map((chip) => {
                        const isActive = filters.category === chip;
                        return (
                            <button
                                key={chip}
                                type="button"
                                onClick={() => applyFilters({ category: chip })}
                                aria-pressed={isActive}
                                className={`shrink-0 rounded-full border px-3 py-1.5 text-xs font-medium transition-colors sm:px-3.5 sm:text-sm ${
                                    isActive
                                        ? 'border-[#161513] bg-[#161513] text-white'
                                        : 'border-[#e7e4dd] bg-white text-[#57534e] hover:border-[#d4cfc4] hover:bg-[#faf9f6] hover:text-[#161513]'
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
                        <p className="font-medium text-[#161513]">
                            {loadError === 'authentication'
                                ? 'Sign in with your Vanderbilt account to see lost and found items.'
                                : "We couldn't load lost and found items right now."}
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
                ) : items.length === 0 ? (
                    <div className="flex flex-col items-center justify-center rounded-2xl border border-[#e7e4dd] bg-white px-6 py-16 text-center">
                        <PackageSearch className="mb-3 h-10 w-10 text-[#c8c2b7]" />
                        <p className="font-display text-base font-semibold text-[#161513]">
                            {filters.q
                                ? `Nothing matches "${filters.q}"`
                                : 'Nothing here yet'}
                        </p>
                        <p className="mt-1 text-sm text-[#57534e]">
                            Try another category, or post in the GroupMe so
                            people know to keep an eye out.
                        </p>
                    </div>
                ) : (
                    <div className="grid grid-cols-2 gap-3.5 sm:gap-5 md:grid-cols-3 lg:grid-cols-4">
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
