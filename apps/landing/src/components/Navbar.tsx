'use client';

import { useState, type FormEvent } from 'react';
import Link from 'next/link';
import { HelpCircle, Plus, Search, Bookmark } from 'lucide-react';
import { appConfig } from '@/lib/config';
import { PLATFORM_LINKS, getSearchUrl } from '@/lib/constants';
import { BrandLogo } from './BrandLogo';

/**
 * Search field that sends the visitor directly to platform search results.
 * An empty search opens the marketplace feed instead.
 *
 * @param {object} props - Component props.
 * @param {string} props.className - Extra classes for the form wrapper.
 * @returns {JSX.Element} The search form.
 */
function SearchForm({ className }: { className: string }) {
    const [query, setQuery] = useState('');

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
                <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-subtle" />
                <input
                    id="landing-search"
                    type="search"
                    value={query}
                    onChange={(event) => setQuery(event.target.value)}
                    placeholder="Search couches, textbooks, bikes, subleases..."
                    className="w-full rounded-full border border-border bg-surface py-2.5 pl-10 pr-4 text-sm text-ink placeholder:text-ink-subtle transition-colors hover:border-border-strong focus:border-gold-deep focus:outline-none focus:ring-2 focus:ring-gold/25"
                />
            </div>
        </form>
    );
}

/**
 * Main sticky navigation bar for reusevu.com.
 *
 * @returns {JSX.Element} The sticky navbar.
 */
export function Navbar() {
    return (
        <nav className="sticky top-0 z-50 border-b border-border bg-canvas/90 backdrop-blur-md">
            <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
                <div className="flex h-16 items-center justify-between gap-4">
                    <Link
                        href="/"
                        className="shrink-0 focus:outline-none"
                        aria-label="ReuseVU Home"
                    >
                        <BrandLogo size="md" />
                    </Link>

                    <SearchForm className="hidden max-w-md flex-1 lg:flex xl:max-w-lg" />

                    <div className="flex items-center gap-2">
                        <a
                            href={PLATFORM_LINKS.sell}
                            className="hidden items-center gap-1.5 rounded-full border border-border-strong bg-surface px-4 py-2 text-sm font-medium text-ink transition-colors hover:bg-surface-subtle sm:inline-flex"
                        >
                            <Plus className="h-4 w-4" strokeWidth={2.25} />
                            Sell an item
                        </a>
                        <a
                            href={PLATFORM_LINKS.marketplace}
                            className="inline-flex items-center rounded-full bg-ink px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-ink/88"
                        >
                            <span className="sm:hidden">Open app</span>
                            <span className="hidden sm:inline">
                                Open marketplace
                            </span>
                        </a>
                        <div className="hidden items-center gap-0.5 pl-1 sm:flex">
                            <a
                                href={appConfig.discordInviteLink}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="rounded-full p-2 text-ink-muted transition-colors hover:bg-surface-subtle hover:text-ink"
                                aria-label="Help on Discord"
                                title="Community & Help on Discord"
                            >
                                <HelpCircle className="h-[18px] w-[18px]" />
                            </a>
                            <a
                                href={`${appConfig.platformBaseUrl}/cart`}
                                className="rounded-full p-2 text-ink-muted transition-colors hover:bg-surface-subtle hover:text-ink"
                                aria-label="Saved items"
                                title="Saved items"
                            >
                                <Bookmark className="h-[18px] w-[18px]" />
                            </a>
                        </div>
                    </div>
                </div>

                <SearchForm className="flex pb-3 lg:hidden" />
            </div>
        </nav>
    );
}
