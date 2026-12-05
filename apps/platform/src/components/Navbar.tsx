'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useState } from 'react';
import {
    Search,
    HelpCircle,
    User,
    Bookmark,
    Menu,
    X,
    Plus,
    LogOut,
    Users,
} from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { useFavorites } from '@/context/FavoritesContext';
import { appConfig } from '@/lib/config';
import { SearchBar } from './SearchBar';
import { MobileSearchBar } from './MobileSearchBar';
import { BrandLogo } from './BrandLogo';
import { MARKETPLACE_GROUP_JOIN_URL } from '@/lib/constants/groupme';

/**
 * Main navigation bar for app.reusevu.com.
 */
export function Navbar() {
    const pathname = usePathname();
    const { signOut } = useAuth();
    const { favorites } = useFavorites();
    const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
    const [isSearchSheetOpen, setIsSearchSheetOpen] = useState(false);

    const isAddListingPage = pathname === '/add-listing';

    const handleLogout = async () => {
        await signOut();
        setIsMobileMenuOpen(false);
    };

    return (
        <>
            <nav className="sticky top-0 z-50 border-b border-[#e7e4dd] bg-[#faf9f6]/92 backdrop-blur-md">
                <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
                    <div className="flex h-16 items-center justify-between gap-3">
                        {/* Left: Mobile menu trigger + Brand */}
                        <div className="flex items-center gap-2">
                            <button
                                type="button"
                                className="-ml-1.5 rounded-full p-2 text-[#161513] transition-colors hover:bg-[#f3f1ec] md:hidden"
                                aria-label="Open menu"
                                onClick={() => setIsMobileMenuOpen(true)}
                            >
                                <Menu className="h-5 w-5" />
                            </button>
                            <Link
                                href="/"
                                className="shrink-0 focus:outline-none"
                                aria-label="ReuseVU Home"
                            >
                                <BrandLogo size="md" />
                            </Link>
                        </div>

                        {/* Center: Search (desktop) */}
                        <div className="mx-4 hidden max-w-lg flex-1 md:flex lg:mx-8 lg:max-w-xl">
                            <SearchBar className="w-full" />
                        </div>

                        {/* Right: Desktop actions */}
                        <div className="hidden items-center gap-2 md:flex">
                            {!isAddListingPage && (
                                <Link
                                    href="/add-listing"
                                    className="inline-flex items-center gap-1.5 rounded-full bg-[#161513] px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-[#2a2825]"
                                >
                                    <Plus
                                        className="h-4 w-4"
                                        strokeWidth={2.25}
                                    />
                                    <span>Sell</span>
                                </Link>
                            )}
                            <a
                                href={MARKETPLACE_GROUP_JOIN_URL}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1.5 rounded-full border border-[#d4cfc4] bg-white px-3.5 py-2 text-sm font-medium text-[#161513] transition-colors hover:bg-[#f3f1ec]"
                                aria-label="Join the ReuseVU Marketplace GroupMe"
                            >
                                <Users className="h-4 w-4 text-[#967028]" />
                                <span className="hidden whitespace-nowrap lg:inline">
                                    GroupMe
                                </span>
                            </a>

                            <div className="ml-1 flex items-center gap-0.5">
                                <Link
                                    href="/cart"
                                    className="relative rounded-full p-2 text-[#57534e] transition-colors hover:bg-[#f3f1ec] hover:text-[#161513]"
                                    aria-label="Saved items"
                                    title="Saved items"
                                >
                                    <Bookmark className="h-5 w-5" />
                                    {favorites.length > 0 && (
                                        <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#161513] px-1 text-[10px] font-semibold tabular-nums text-white">
                                            {favorites.length}
                                        </span>
                                    )}
                                </Link>
                                <Link
                                    href="/profile"
                                    className="rounded-full p-2 text-[#57534e] transition-colors hover:bg-[#f3f1ec] hover:text-[#161513]"
                                    aria-label="Profile"
                                    title="Profile"
                                >
                                    <User className="h-5 w-5" />
                                </Link>
                            </div>
                        </div>

                        {/* Right: Mobile icons */}
                        <div className="flex items-center gap-1 md:hidden">
                            <button
                                type="button"
                                className="rounded-full p-2 text-[#161513] transition-colors hover:bg-[#f3f1ec]"
                                aria-label="Search"
                                onClick={() => setIsSearchSheetOpen(true)}
                            >
                                <Search className="h-5 w-5" />
                            </button>
                            <Link
                                href="/cart"
                                className="relative rounded-full p-2 text-[#161513] transition-colors hover:bg-[#f3f1ec]"
                                aria-label="Saved items"
                            >
                                <Bookmark className="h-5 w-5" />
                                {favorites.length > 0 && (
                                    <span className="absolute right-0.5 top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#161513] px-1 text-[10px] font-semibold tabular-nums text-white">
                                        {favorites.length}
                                    </span>
                                )}
                            </Link>
                            {!isAddListingPage && (
                                <Link
                                    href="/add-listing"
                                    className="ml-1 inline-flex items-center gap-1 rounded-full bg-[#161513] px-3 py-1.5 text-xs font-medium text-white"
                                    aria-label="Sell an item"
                                >
                                    <Plus
                                        className="h-3.5 w-3.5"
                                        strokeWidth={2.5}
                                    />
                                    Sell
                                </Link>
                            )}
                        </div>
                    </div>
                </div>
            </nav>

            {/* Mobile Menu Sheet */}
            {isMobileMenuOpen && (
                <div className="fixed inset-0 z-50 bg-[#faf9f6] md:hidden animate-in fade-in duration-150">
                    <div className="flex h-full flex-col">
                        <div className="flex items-center justify-between border-b border-[#e7e4dd] bg-white px-4 py-3.5">
                            <BrandLogo size="sm" />
                            <button
                                type="button"
                                onClick={() => setIsMobileMenuOpen(false)}
                                className="rounded-full p-2 text-[#57534e] hover:bg-[#f3f1ec] hover:text-[#161513]"
                                aria-label="Close menu"
                            >
                                <X className="h-5 w-5" />
                            </button>
                        </div>

                        <div className="flex-1 divide-y divide-[#e7e4dd] bg-white">
                            <Link
                                href="/add-listing"
                                className="flex items-center gap-3.5 px-5 py-4 text-base font-medium text-[#161513] hover:bg-[#faf9f6]"
                                onClick={() => setIsMobileMenuOpen(false)}
                            >
                                <Plus className="h-5 w-5 text-[#967028]" />
                                Sell an item
                            </Link>
                            <Link
                                href="/cart"
                                className="flex items-center justify-between px-5 py-4 text-base font-medium text-[#161513] hover:bg-[#faf9f6]"
                                onClick={() => setIsMobileMenuOpen(false)}
                            >
                                <span className="flex items-center gap-3.5">
                                    <Bookmark className="h-5 w-5 text-[#967028]" />
                                    Saved items
                                </span>
                                {favorites.length > 0 && (
                                    <span className="rounded-full bg-[#161513] px-2 py-0.5 text-xs font-semibold tabular-nums text-white">
                                        {favorites.length}
                                    </span>
                                )}
                            </Link>
                            <Link
                                href="/my-listings"
                                className="flex items-center gap-3.5 px-5 py-4 text-base font-medium text-[#161513] hover:bg-[#faf9f6]"
                                onClick={() => setIsMobileMenuOpen(false)}
                            >
                                <User className="h-5 w-5 text-[#967028]" />
                                My listings
                            </Link>
                            <Link
                                href="/profile"
                                className="flex items-center gap-3.5 px-5 py-4 text-base font-medium text-[#161513] hover:bg-[#faf9f6]"
                                onClick={() => setIsMobileMenuOpen(false)}
                            >
                                <User className="h-5 w-5 text-[#967028]" />
                                Profile
                            </Link>
                            <a
                                href={MARKETPLACE_GROUP_JOIN_URL}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="flex items-center gap-3.5 px-5 py-4 text-base font-medium text-[#161513] hover:bg-[#faf9f6]"
                                onClick={() => setIsMobileMenuOpen(false)}
                            >
                                <Users className="h-5 w-5 text-[#967028]" />
                                Join Marketplace GroupMe
                            </a>
                            <a
                                href={appConfig.discordInviteLink}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="flex items-center gap-3.5 px-5 py-4 text-base font-medium text-[#161513] hover:bg-[#faf9f6]"
                                onClick={() => setIsMobileMenuOpen(false)}
                            >
                                <HelpCircle className="h-5 w-5 text-[#967028]" />
                                Help &amp; Feedback (Discord)
                            </a>
                        </div>

                        <div className="border-t border-[#e7e4dd] bg-white p-4">
                            <button
                                type="button"
                                onClick={handleLogout}
                                className="flex w-full items-center justify-center gap-2 rounded-xl border border-[#fecdca] bg-[#fef3f2] px-4 py-3 text-sm font-medium text-[#b42318]"
                            >
                                <LogOut className="h-4 w-4" />
                                Sign out
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* Mobile Search Sheet */}
            {isSearchSheetOpen && (
                <div className="fixed inset-0 z-50 bg-white md:hidden animate-in fade-in duration-150">
                    <div className="flex h-full flex-col">
                        <div className="flex items-center justify-between border-b border-[#e7e4dd] px-4 py-3.5">
                            <h2 className="font-display text-base font-semibold text-[#161513]">
                                Search marketplace
                            </h2>
                            <button
                                type="button"
                                onClick={() => setIsSearchSheetOpen(false)}
                                className="rounded-full p-2 text-[#57534e] hover:bg-[#f3f1ec] hover:text-[#161513]"
                                aria-label="Close search"
                            >
                                <X className="h-5 w-5" />
                            </button>
                        </div>

                        <div className="flex-1 overflow-hidden p-4">
                            <MobileSearchBar
                                onClose={() => setIsSearchSheetOpen(false)}
                            />
                        </div>
                    </div>
                </div>
            )}
        </>
    );
}
