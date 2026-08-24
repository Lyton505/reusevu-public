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
    Users,
} from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { useFavorites } from '@/context/FavoritesContext';
import { SearchBar } from './SearchBar';
import { MobileSearchBar } from './MobileSearchBar';
import { MARKETPLACE_GROUP_JOIN_URL } from '@/lib/constants/groupme';

/**
 * Main navigation bar for the platform
 * Features: brand logo, search bar, help/profile/cart icons
 * Mobile: hamburger menu with options, search icon opens full-screen sheet, plus icon for add listing
 * Desktop: search bar in center, add listing button, help/profile/cart icons
 */
export function Navbar() {
    const { user, signOut } = useAuth();
    const { favorites } = useFavorites();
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
                            <SearchBar className="w-full" />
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
                            <a
                                href={MARKETPLACE_GROUP_JOIN_URL}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="flex items-center gap-2 px-3 py-2 rounded-lg border border-[#b68c3d] text-[#b68c3d] hover:bg-[#b68c3d]/10 transition-colors"
                                aria-label="Join the ReUseVU Marketplace GroupMe"
                            >
                                <Users className="h-5 w-5" />
                                <span className="hidden lg:inline whitespace-nowrap">
                                    Join GroupMe
                                </span>
                            </a>
                            <Link
                                href="/profile"
                                className="p-2 rounded-full hover:bg-gray-100"
                                aria-label="Profile"
                            >
                                <User className="h-6 w-6" />
                            </Link>
                            <Link
                                href="/cart"
                                className="p-2 rounded-full hover:bg-gray-100 relative"
                                aria-label="Cart"
                            >
                                <ShoppingCart className="h-6 w-6" />
                                {favorites.length > 0 && (
                                    <span className="absolute -top-1 -right-1 bg-[#b68c3d] text-white text-xs font-bold rounded-full h-5 w-5 flex items-center justify-center">
                                        {favorites.length}
                                    </span>
                                )}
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
                                <div className="relative">
                                    <ShoppingCart className="h-6 w-6 text-[#CFAE70]" />
                                    {favorites.length > 0 && (
                                        <span className="absolute -top-2 -right-2 bg-[#b68c3d] text-white text-xs font-bold rounded-full h-5 w-5 flex items-center justify-center">
                                            {favorites.length}
                                        </span>
                                    )}
                                </div>
                                <span className="text-lg">Cart</span>
                            </Link>
                            <a
                                href={MARKETPLACE_GROUP_JOIN_URL}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="flex items-center gap-3 py-4 px-6 hover:bg-gray-50 border-b border-gray-200"
                                onClick={() => setIsMobileMenuOpen(false)}
                            >
                                <Users className="h-6 w-6 text-[#CFAE70]" />
                                <span className="text-lg">Join GroupMe</span>
                            </a>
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
                                v0.0.3-beta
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

                        {/* Search Input with Autocomplete */}
                        <div className="p-4">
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
