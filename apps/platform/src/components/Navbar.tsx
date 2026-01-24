'use client';

import Link from 'next/link';
import { Search, HelpCircle, User, ShoppingCart, Menu } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';

/**
 * Main navigation bar for the platform
 * Features: brand logo, search bar, help/profile/cart icons
 * Mobile: hamburger menu + full-width search
 */
export function Navbar() {
    const { user } = useAuth();

    return (
        <nav className="sticky top-0 z-50 bg-white border-b border-gray-200">
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
                <div className="flex items-center justify-between h-16">
                    {/* Left: Brand */}
                    <div className="flex items-center gap-2">
                        <button
                            className="md:hidden p-2 rounded-md hover:bg-gray-100"
                            aria-label="Menu"
                        >
                            <Menu className="h-6 w-6" />
                        </button>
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
                                className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                            />
                        </div>
                    </div>

                    {/* Right: Icons */}
                    <div className="flex items-center gap-4">
                        <Link
                            href="/help"
                            className="p-2 rounded-full hover:bg-gray-100"
                            aria-label="Help"
                        >
                            <HelpCircle className="h-6 w-6" />
                        </Link>
                        <Link
                            href="/profile"
                            className="p-2 rounded-full hover:bg-gray-100"
                            aria-label="Profile"
                        >
                            <User className="h-6 w-6" />
                        </Link>
                        <Link
                            href="/cart"
                            className="p-2 rounded-full hover:bg-gray-100"
                            aria-label="Cart"
                        >
                            <ShoppingCart className="h-6 w-6" />
                        </Link>
                    </div>
                </div>

                {/* Mobile: Full-width search */}
                <div className="md:hidden pb-3">
                    <div className="relative">
                        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-gray-400" />
                        <input
                            type="search"
                            placeholder="Find a good deal"
                            className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                        />
                    </div>
                </div>
            </div>
        </nav>
    );
}
