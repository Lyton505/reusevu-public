'use client';

import { useState, type FormEvent } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { HelpCircle, Plus, Search, ShoppingCart } from 'lucide-react';
import { appConfig } from '@/lib/config';
import { PLATFORM_LINKS, getSearchUrl } from '@/lib/constants';

/**
 * Search field that sends the visitor to platform search results.
 * An empty search opens the marketplace feed instead.
 *
 * @param {object} props - Component props.
 * @param {string} props.className - Extra classes for the form wrapper.
 * @returns {JSX.Element} The search form.
 */
function SearchForm({ className }: { className: string }) {
    const [query, setQuery] = useState('');

    /**
     * Navigates to the platform with the typed query.
     *
     * @param {FormEvent<HTMLFormElement>} event - The form submit event.
     */
    const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        const trimmed = query.trim();
        window.location.href = trimmed
            ? getSearchUrl(trimmed)
            : PLATFORM_LINKS.marketplace;
    };

    return (
        <form role="search" onSubmit={handleSubmit} className={className}>
            <label htmlFor="landing-search" className="sr-only">
                Search ReuseVU
            </label>
            <div className="relative w-full">
                <Search className="absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-gray-500" />
                <input
                    id="landing-search"
                    type="search"
                    value={query}
                    onChange={(event) => setQuery(event.target.value)}
                    placeholder="Search couches, textbooks, bikes..."
                    className="w-full rounded-full border border-gray-200 bg-gray-50 py-3 pl-12 pr-4 text-[15px] transition-colors focus:border-gold focus:bg-white focus:outline-none focus:ring-2 focus:ring-gold/40"
                />
            </div>
        </form>
    );
}

/**
 * Main navigation bar for the landing page.
 * Brand, a real search bar that hands off to platform search, and the
 * primary sell and marketplace actions.
 *
 * @returns {JSX.Element} The sticky navbar.
 */
export function Navbar() {
    return (
        <nav className="sticky top-0 z-50 border-b border-gray-100 bg-white/90 backdrop-blur-md">
            <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
                <div className="flex h-16 items-center justify-between gap-4 md:h-[72px]">
                    <Link href="/" className="flex shrink-0 items-center gap-2">
                        <Image
                            src="/rv_section_logo.png"
                            alt=""
                            width={36}
                            height={36}
                            className="h-9 w-9"
                            priority
                        />
                        <span className="font-display text-2xl font-extrabold tracking-tight text-ink">
                            Reuse<span className="text-gold-deep">VU</span>
                        </span>
                    </Link>

                    <SearchForm className="hidden max-w-xl flex-1 lg:flex" />

                    <div className="flex items-center gap-1 sm:gap-2">
                        <a
                            href={PLATFORM_LINKS.sell}
                            className="hidden items-center gap-1.5 rounded-full bg-lime px-4 py-2.5 font-semibold text-ink transition-transform hover:-translate-y-0.5 sm:flex"
                        >
                            <Plus className="h-4 w-4" strokeWidth={3} />
                            Sell
                        </a>
                        <a
                            href={PLATFORM_LINKS.marketplace}
                            className="rounded-full bg-ink px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-black sm:text-base"
                        >
                            <span className="sm:hidden">Browse</span>
                            <span className="hidden sm:inline">
                                Open marketplace
                            </span>
                        </a>
                        <a
                            href={appConfig.discordInviteLink}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="hidden rounded-full p-2.5 hover:bg-gray-100 sm:block"
                            aria-label="Help on Discord"
                        >
                            <HelpCircle className="h-5 w-5" />
                        </a>
                        <a
                            href={`${appConfig.platformBaseUrl}/cart`}
                            className="rounded-full p-2.5 hover:bg-gray-100"
                            aria-label="Cart"
                        >
                            <ShoppingCart className="h-5 w-5" />
                        </a>
                    </div>
                </div>

                <SearchForm className="flex pb-3 lg:hidden" />
            </div>
        </nav>
    );
}
