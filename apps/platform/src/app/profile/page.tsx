'use client';

import { useEffect, useState } from 'react';
import { useAuth } from '@/context/AuthContext';
import { useRouter } from 'next/navigation';
import { ChevronDown, ChevronUp, LogOut, User, Mail } from 'lucide-react';
import Image from 'next/image';
import { appConfig } from '@/lib/config';
import type { Listing, ListingsResponse } from '@reusevu/shared-types';
import { ListingCard } from '@/components/ListingCard';

interface UserData {
    vanderbiltEmail?: string;
    gmail?: string;
    name?: string;
    picture?: string;
    // firebaseUid?: string;
}

/**
 * Profile page component
 * Displays user information and their listings
 */
export default function ProfilePage() {
    const { user, signOut, getIdToken, loading: authLoading } = useAuth();
    const router = useRouter();
    const [userData, setUserData] = useState<UserData | null>(null);
    const [listings, setListings] = useState<Listing[]>([]);
    const [listingsLoading, setListingsLoading] = useState(false);
    const [showListings, setShowListings] = useState(false);
    const [error, setError] = useState<string | null>(null);

    // Fetch user data and listings
    useEffect(() => {
        if (!user || authLoading) return;

        const fetchUserData = async () => {
            try {
                const token = await getIdToken();
                if (!token) return;

                // Fetch user data from backend
                const API_BASE_URL = appConfig.backendBaseUrl;
                const userResponse = await fetch(
                    `${API_BASE_URL}/user/${user.uid}`,
                    {
                        headers: {
                            Authorization: `Bearer ${token}`,
                        },
                    }
                );

                if (userResponse.ok) {
                    const data = await userResponse.json();
                    setUserData(data);
                }

                // Fetch user's listings
                setListingsLoading(true);
                const listingsResponse = await fetch(
                    `${API_BASE_URL}/apiv1/listings?userId=${user.uid}&limit=50`,
                    {
                        headers: {
                            Authorization: `Bearer ${token}`,
                        },
                    }
                );

                if (listingsResponse.ok) {
                    const data: ListingsResponse =
                        await listingsResponse.json();
                    // Filter listings to only show user's listings
                    const userListings = data.items.filter(
                        (item) => item.seller?.user_id === user.uid
                    );
                    setListings(userListings);
                }
            } catch (err) {
                console.error('Error fetching profile data:', err);
                setError('Failed to load profile data');
            } finally {
                setListingsLoading(false);
            }
        };

        fetchUserData();
    }, [user, authLoading, getIdToken]);

    /**
     * Mask Vanderbilt email - show first 5 chars + *** @vanderbilt.edu
     */
    const maskVandyEmail = (email: string | undefined): string => {
        if (!email) return 'Not verified';
        const localPart = email.split('@')[0];
        if (!localPart) return 'Not verified';
        const masked = localPart.slice(0, 5) + '***';
        return `${masked}@vanderbilt.edu`;
    };

    /**
     * Handle logout action
     */
    const handleLogout = async () => {
        await signOut();
    };

    // Show loading state while auth is initializing
    if (authLoading) {
        return (
            <div className="min-h-screen bg-gray-50 flex items-center justify-center">
                <div className="animate-pulse">
                    <div className="h-12 w-12 bg-gray-200 rounded-full"></div>
                </div>
            </div>
        );
    }

    // If not logged in, show login prompt
    if (!user) {
        return (
            <div className="min-h-screen bg-gray-50 flex items-center justify-center p-4">
                <div className="text-center">
                    <User className="h-16 w-16 text-gray-300 mx-auto mb-4" />
                    <h1 className="text-2xl font-bold text-gray-900 mb-2">
                        Not Signed In
                    </h1>
                    <p className="text-gray-600 mb-6">
                        Please sign in to view your profile
                    </p>
                    <button
                        onClick={() => router.push('/login')}
                        className="inline-flex items-center gap-2 px-6 py-3 bg-[#b68c3d] text-white rounded-lg hover:bg-[#a07a2f] transition-colors"
                    >
                        Sign In
                    </button>
                </div>
            </div>
        );
    }

    return (
        <div className="min-h-screen bg-gray-50 py-8 px-4 sm:px-6 lg:px-8">
            <div className="max-w-2xl mx-auto">
                {/* Profile Card */}
                <div className="bg-white rounded-2xl shadow-sm border border-gray-200 overflow-hidden">
                    {/* Header with Profile Picture */}
                    <div className="bg-linear-to-r from-[#CFAE70] to-[#b68c3d] p-6">
                        <div className="flex items-center gap-4">
                            {userData?.picture || user.photoURL ? (
                                <Image
                                    src={userData?.picture || user.photoURL!}
                                    alt={user.displayName || 'Profile'}
                                    width={64}
                                    height={64}
                                    className="rounded-full object-cover border-4 border-white"
                                />
                            ) : (
                                <div className="h-16 w-16 rounded-full bg-white flex items-center justify-center">
                                    <User className="h-8 w-8 text-[#b68c3d]" />
                                </div>
                            )}
                            <div className="text-white">
                                <h1 className="text-xl font-bold">
                                    {userData?.name ||
                                        user.displayName ||
                                        'User'}
                                </h1>
                                <p className="text-white/80 text-sm">
                                    ReUseVU Member
                                </p>
                            </div>
                        </div>
                    </div>

                    {/* Email Information */}
                    <div className="p-6 space-y-4">
                        {/* Gmail */}
                        <div className="flex items-center gap-3 p-3 bg-gray-50 rounded-lg">
                            <Mail className="h-5 w-5 text-gray-400" />
                            <div>
                                <p className="text-xs text-gray-500 uppercase tracking-wide">
                                    Email
                                </p>
                                <p className="font-medium text-gray-900">
                                    {userData?.gmail || user.email}
                                </p>
                            </div>
                        </div>

                        {/* Vanderbilt Email */}
                        <div className="flex items-center gap-3 p-3 bg-gray-50 rounded-lg">
                            <svg
                                className="h-5 w-5 text-[#CFAE70]"
                                viewBox="0 0 24 24"
                                fill="currentColor"
                            >
                                <path d="M12 2L2 7l10 5 10-5-10-5zM2 17l10 5 10-5M2 12l10 5 10-5" />
                            </svg>
                            <div>
                                <p className="text-xs text-gray-500 uppercase tracking-wide">
                                    Vandy Email
                                </p>
                                <p className="font-medium text-gray-900">
                                    {maskVandyEmail(userData?.vanderbiltEmail)}
                                </p>
                            </div>
                        </div>
                    </div>

                    {/* Your Listings Dropdown */}
                    <div className="border-t border-gray-200">
                        <button
                            onClick={() => setShowListings(!showListings)}
                            className="w-full flex items-center justify-between p-4 hover:bg-gray-50 transition-colors"
                        >
                            <div className="flex items-center gap-3">
                                <svg
                                    className="h-5 w-5 text-gray-400"
                                    fill="none"
                                    viewBox="0 0 24 24"
                                    stroke="currentColor"
                                >
                                    <path
                                        strokeLinecap="round"
                                        strokeLinejoin="round"
                                        strokeWidth={2}
                                        d="M16 11V7a4 4 0 00-8 0v4M5 9h14l1 12H4L5 9z"
                                    />
                                </svg>
                                <span className="font-medium text-gray-900">
                                    Your Listings
                                </span>
                                <span className="bg-[#CFAE70] text-white text-xs px-2 py-0.5 rounded-full">
                                    {listings.length}
                                </span>
                            </div>
                            {showListings ? (
                                <ChevronUp className="h-5 w-5 text-gray-400" />
                            ) : (
                                <ChevronDown className="h-5 w-5 text-gray-400" />
                            )}
                        </button>

                        {/* Dropdown Content */}
                        {showListings && (
                            <div className="p-4 bg-gray-50 border-t border-gray-200">
                                {listingsLoading ? (
                                    <div className="flex justify-center py-8">
                                        <div className="animate-pulse">
                                            <div className="h-8 w-8 bg-gray-200 rounded-full"></div>
                                        </div>
                                    </div>
                                ) : listings.length === 0 ? (
                                    <div className="text-center py-8">
                                        <p className="text-gray-500 mb-4">
                                            You haven&apos;t created any
                                            listings yet
                                        </p>
                                        <button
                                            onClick={() =>
                                                router.push('/add-listing')
                                            }
                                            className="text-[#b68c3d] hover:text-[#a07a2f] font-medium"
                                        >
                                            Create your first listing
                                        </button>
                                    </div>
                                ) : (
                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                        {listings.map((listing) => (
                                            <ListingCard
                                                key={listing.id}
                                                listing={listing}
                                                showCarousel={false}
                                            />
                                        ))}
                                    </div>
                                )}
                            </div>
                        )}
                    </div>

                    {/* Sign Out Button */}
                    <div className="p-4 border-t border-gray-200">
                        <button
                            onClick={handleLogout}
                            className="w-full flex items-center justify-center gap-2 px-4 py-3 bg-red-50 text-red-600 rounded-lg hover:bg-red-100 transition-colors font-medium"
                        >
                            <LogOut className="h-5 w-5" />
                            <span>Sign Out</span>
                        </button>
                    </div>
                </div>

                {/* Error Message */}
                {error && (
                    <div className="mt-4 p-4 bg-red-50 border border-red-200 rounded-lg text-red-700 text-sm">
                        {error}
                    </div>
                )}
            </div>
        </div>
    );
}
