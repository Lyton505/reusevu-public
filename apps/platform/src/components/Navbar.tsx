'use client';

import Link from 'next/link';
import { useState } from 'react';
import {
    Search,
    HelpCircle,
    User,
    ShoppingCart,
    Menu,
    X,
    CirclePlus,
    LogOut,
} from 'lucide-react';
import { useAuth } from '@/context/AuthContext';

/**
 * Main navigation bar for the platform
 * Features: brand logo, search bar, help/profile/cart icons
 * Mobile: hamburger menu with options, search icon opens full-screen sheet, plus icon for add listing
 * Desktop: search bar in center, add listing button, help/profile/cart icons
 */
export function Navbar() {
    const { user, signOut } = useAuth();
    const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
    const [isSearchSheetOpen, setIsSearchSheetOpen] = useState(false);

    /**
     * Handle logout action
     */
    const handleLogout = async () => {
        await signOut();
        setIsMobileMenuOpen(false);
    };

    return (
        <>
            <nav className="sticky top-0 z-50 bg-white border-b border-gray-200">
                <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
                    <div className="flex items-center justify-between h-16">
                        {/* Left: Brand */}
                        <div className="flex items-center gap-2">
                            <button
                                className="md:hidden p-2 rounded-md hover:bg-gray-100"
                                aria-label="Menu"
                                onClick={() =>
                                    setIsMobileMenuOpen(!isMobileMenuOpen)
                                }
                            >
                                <Menu className="h-6 w-6" />
                            </button>
                            <Link href="/" className="flex items-center gap-2">
                                <span className="text-2xl">🐿️</span>
                                <span className="text-xl font-bold">
                                    ReuseVU
                                </span>
                            </Link>
                        </div>

                        {/* Center: Search (desktop only) */}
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

                        {/* Right: Desktop Icons */}
                        <div className="hidden md:flex items-center gap-4">
                            <Link
                                href="/add-listing"
                                className="flex items-center gap-2 px-4 py-2 bg-[#b68c3d] text-white rounded-lg hover:bg-[#a07a2f] transition-colors"
                            >
                                <CirclePlus className="h-5 w-5" />
                                <span>Add Listing</span>
                            </Link>
                            {/* <Link
                                href="/help"
                                className="p-2 rounded-full hover:bg-gray-100"
                                aria-label="Help"
                            >
                                <HelpCircle className="h-6 w-6" />
                            </Link> */}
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

                        {/* Right: Mobile Icons */}
                        <div className="flex md:hidden items-center gap-2">
                            <button
                                className="p-2 rounded-full hover:bg-gray-100"
                                aria-label="Add Listing"
                                onClick={() =>
                                    (window.location.href = '/add-listing')
                                }
                            >
                                <CirclePlus className="h-6 w-6" />
                            </button>
                            <button
                                className="p-2 rounded-full hover:bg-gray-100"
                                aria-label="Search"
                                onClick={() => setIsSearchSheetOpen(true)}
                            >
                                <Search className="h-6 w-6" />
                            </button>
                        </div>
                    </div>
                </div>
            </nav>

            {/* Mobile Menu - Full Screen */}
            {isMobileMenuOpen && (
                <div className="fixed inset-0 bg-white z-50 md:hidden animate-in fade-in duration-200">
                    <div className="flex flex-col h-full">
                        {/* Header with close button */}
                        <div className="flex items-center justify-between p-4 border-b border-gray-200">
                            <h2 className="text-lg font-semibold">Menu</h2>
                            <button
                                onClick={() => setIsMobileMenuOpen(false)}
                                className="p-2 rounded-full hover:bg-gray-100"
                                aria-label="Close menu"
                            >
                                <X className="h-6 w-6" />
                            </button>
                        </div>

                        {/* Menu Items */}
                        <div className="flex flex-col flex-1">
                            <Link
                                href="/cart"
                                className="flex items-center gap-3 py-4 px-6 hover:bg-gray-50 border-b border-gray-200"
                                onClick={() => setIsMobileMenuOpen(false)}
                            >
                                <ShoppingCart className="h-6 w-6 text-[#CFAE70]" />
                                <span className="text-lg">Cart</span>
                            </Link>
                            <Link
                                href="/profile"
                                className="flex items-center gap-3 py-4 px-6 hover:bg-gray-50 border-b border-gray-200"
                                onClick={() => setIsMobileMenuOpen(false)}
                            >
                                <User className="h-6 w-6 text-[#CFAE70]" />
                                <span className="text-lg">Profile</span>
                            </Link>
                            <Link
                                href="/help"
                                className="flex items-center gap-3 py-4 px-6 hover:bg-gray-50 border-b border-gray-200"
                                onClick={() => setIsMobileMenuOpen(false)}
                            >
                                <HelpCircle className="h-6 w-6 text-[#CFAE70]" />
                                <span className="text-lg">Help</span>
                            </Link>
                        </div>

                        {/* Logout at bottom */}
                        <div className="border-t border-gray-200">
                            <div className="py-3 px-6 text-center text-sm text-gray-400">
                                v0.0.2-beta
                            </div>
                            <button
                                onClick={handleLogout}
                                className="flex items-center gap-3 py-4 px-6 hover:bg-gray-50 w-full text-red-600"
                            >
                                <LogOut className="h-6 w-6" />
                                <span className="text-lg">Log Out</span>
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* Mobile Search Sheet - Full Screen */}
            {isSearchSheetOpen && (
                <div className="fixed inset-0 bg-white z-50 md:hidden animate-in fade-in duration-200">
                    <div className="flex flex-col h-full">
                        {/* Header with close button */}
                        <div className="flex items-center justify-between p-4 border-b border-gray-200">
                            <h2 className="text-lg font-semibold">
                                Search and Save
                            </h2>
                            <button
                                onClick={() => setIsSearchSheetOpen(false)}
                                className="p-2 rounded-full hover:bg-gray-100"
                                aria-label="Close search"
                            >
                                <X className="h-6 w-6" />
                            </button>
                        </div>

                        {/* Search Input */}
                        <div className="p-4">
                            <div className="relative">
                                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-gray-400" />
                                <input
                                    type="search"
                                    placeholder="Find a good deal"
                                    className="w-full pl-10 pr-4 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                                    autoFocus
                                />
                            </div>
                        </div>

                        {/* Trending Searches */}
                        <div className="flex-1 overflow-y-auto px-4">
                            <div className="flex items-center gap-2 mb-4 text-gray-600">
                                <svg
                                    className="h-5 w-5"
                                    viewBox="0 0 24 24"
                                    fill="none"
                                    stroke="currentColor"
                                >
                                    <path
                                        strokeLinecap="round"
                                        strokeLinejoin="round"
                                        strokeWidth={2}
                                        d="M13 7h8m0 0v8m0-8l-8 8-4-4-6 6"
                                    />
                                </svg>
                                <span className="font-medium">
                                    Trending Searches
                                </span>
                            </div>
                            <div className="space-y-2">
                                {[
                                    'iPhone 12',
                                    'MacBooks',
                                    'iPhone 11',
                                    'Unlocked Cell Phones',
                                    'Phone Repair',
                                    'Google Pixel 5',
                                    'Phone Deals',
                                    'iPhone 14 Pro Max',
                                    'PlayStation 5',
                                    'iPhone 13 Pro',
                                ].map((trend) => (
                                    <button
                                        key={trend}
                                        className="block w-full text-left py-3 px-4 hover:bg-gray-50 rounded-lg border-b border-gray-100"
                                    >
                                        {trend}
                                    </button>
                                ))}
                            </div>
                        </div>
                    </div>
                </div>
            )}
        </>
    );
}
