'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
    Search,
    HelpCircle,
    ShoppingCart,
    Menu,
    CirclePlus,
    Store,
} from 'lucide-react';
import { appConfig } from '@/lib/config';

/**
 * Main navigation bar for the landing page
 * Features: brand logo, search bar, help/sell/cart icons
 * Mobile: hamburger menu + full-width search
 * Redirects to platform when user starts typing in search
 */
export function Navbar() {
    const router = useRouter();

    /**
     * Redirect to platform when user starts typing in search
     */
    const handleSearchInput = () => {
        router.push(`${appConfig.platformBaseUrl}`);
    };
    return (
        <nav className="sticky top-0 z-50 bg-white border-b border-gray-200">
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
                <div className="flex items-center justify-between h-16">
                    {/* Left: Brand */}
                    <div className="flex items-center gap-2">
                        <Link href="/" className="flex items-center gap-2">
                            <span className="text-2xl">🐿️</span>
                            <span className="text-xl font-bold">ReuseVU</span>
                        </Link>
                    </div>

                    {/* Center: Search (hidden on mobile) */}
                    <div className="hidden md:flex flex-1 max-w-2xl mx-8">
                        <div className="relative w-full">
                            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-gray-400" />
                            <input
                                type="search"
                                placeholder="Find a good deal"
                                className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-accent focus:border-transparent"
                                onFocus={handleSearchInput}
                                onInput={handleSearchInput}
                            />
                        </div>
                    </div>

                    {/* Right: Icons */}
                    <div className="flex items-center gap-4">
                        <a
                            href={`${appConfig.platformBaseUrl}/add-listing`}
                            className="hidden md:flex items-center gap-2 px-4 py-2 bg-[#b68c3d] text-white rounded-lg hover:bg-[#a07a2f] transition-colors"
                        >
                            <Store className="h-5 w-5" />
                            <span>Go to marketplace</span>
                        </a>
                        <a
                            href={appConfig.discordInviteLink}
                            target="_blank"
                            rel="noopener noreferrer "
                            className="p-2 rounded-full hover:bg-gray-100"
                            aria-label="Help"
                        >
                            <HelpCircle className="h-6 w-6" />
                        </a>
                        <a
                            href={`${appConfig.platformBaseUrl}/cart`}
                            className="p-2 rounded-full hover:bg-gray-100"
                            aria-label="Cart"
                        >
                            <ShoppingCart className="h-6 w-6" />
                        </a>
                    </div>
                </div>

                {/* Mobile: Full-width search */}
                <div className="md:hidden pb-3 space-y-2">
                    <div className="relative">
                        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-gray-400" />
                        <input
                            type="search"
                            placeholder="Find a good deal"
                            className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-accent focus:border-transparent"
                            onFocus={handleSearchInput}
                            onInput={handleSearchInput}
                        />
                    </div>
                    <a
                        href={`${appConfig.platformBaseUrl}/add-listing`}
                        className="flex items-center justify-center gap-2 w-full px-4 py-2 bg-[#b68c3d] text-white rounded-lg hover:bg-[#a07a2f] transition-colors"
                    >
                        <Store className="h-5 w-5" />
                        <span>Go to marketplace</span>
                    </a>
                </div>
            </div>
        </nav>
    );
}
