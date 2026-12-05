'use client';

import { useEffect, useState } from 'react';
import { useAuth } from '@/context/AuthContext';
import { useRouter } from 'next/navigation';
import {
    BadgeCheck,
    ChevronRight,
    LogOut,
    Mail,
    ShoppingBag,
    User,
} from 'lucide-react';
import { appConfig } from '@/lib/config';
import { UserAvatar } from '@/components/UserAvatar';

interface UserData {
    vanderbiltEmail?: string;
    gmail?: string;
    name?: string;
    picture?: string;
}

/**
 * Profile page displaying verified account details and listing management link.
 */
export default function ProfilePage() {
    const { user, signOut, getIdToken, loading: authLoading } = useAuth();
    const router = useRouter();
    const [userData, setUserData] = useState<UserData | null>(null);
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        if (!user || authLoading) return;

        const fetchUserData = async () => {
            try {
                const token = await getIdToken();
                if (!token) return;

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
            } catch {
                setError('Failed to load profile data.');
            }
        };

        fetchUserData();
    }, [user, authLoading, getIdToken]);

    const maskVandyEmail = (email: string | undefined): string => {
        if (!email) return 'Not verified';
        const localPart = email.split('@')[0];
        if (!localPart) return 'Not verified';
        const masked = localPart.slice(0, 5) + '***';
        return `${masked}@vanderbilt.edu`;
    };

    const handleLogout = async () => {
        await signOut();
    };

    if (authLoading) {
        return (
            <div className="flex min-h-[60vh] items-center justify-center">
                <div className="h-8 w-8 animate-spin rounded-full border-2 border-[#e7e4dd] border-t-[#967028]" />
            </div>
        );
    }

    if (!user) {
        return (
            <div className="flex min-h-[65vh] items-center justify-center px-4">
                <div className="w-full max-w-sm rounded-2xl border border-[#e7e4dd] bg-white p-8 text-center">
                    <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full border border-[#e7e4dd] bg-[#faf9f6] text-[#8a847c]">
                        <User className="h-5 w-5" />
                    </div>
                    <h1 className="font-display text-xl font-semibold text-[#161513]">
                        Not signed in
                    </h1>
                    <p className="mt-1.5 text-sm text-[#57534e]">
                        Sign in with your Google account to view your profile.
                    </p>
                    <button
                        type="button"
                        onClick={() => router.push('/login')}
                        className="mt-6 rounded-full bg-[#161513] px-6 py-2.5 text-sm font-medium text-white hover:bg-[#2a2825]"
                    >
                        Sign in
                    </button>
                </div>
            </div>
        );
    }

    const displayName = userData?.name || user.displayName || 'Student';

    return (
        <div className="mx-auto max-w-xl px-4 py-8 sm:px-6">
            <div className="overflow-hidden rounded-2xl border border-[#e7e4dd] bg-white shadow-[0_6px_24px_rgba(22,21,19,0.04)]">
                {/* Refined Dark Header */}
                <div className="bg-[#161513] px-6 py-7 text-white">
                    <div className="flex items-center gap-4">
                        <UserAvatar
                            name={displayName}
                            imageUrl={userData?.picture}
                            size="xl"
                            className="border-2 border-[#cfae70]/40"
                        />
                        <div className="min-w-0">
                            <h1 className="truncate font-display text-xl font-semibold text-white">
                                {displayName}
                            </h1>
                            <p className="mt-1 inline-flex items-center gap-1.5 text-xs font-medium text-[#cfae70]">
                                <BadgeCheck className="h-3.5 w-3.5" />
                                Verified ReuseVU member
                            </p>
                        </div>
                    </div>
                </div>

                {/* Account Details */}
                <div className="space-y-3 p-6">
                    <div className="flex items-center gap-3.5 rounded-xl border border-[#e7e4dd] bg-[#faf9f6] px-4 py-3">
                        <Mail className="h-4 w-4 shrink-0 text-[#8a847c]" />
                        <div className="min-w-0">
                            <p className="text-[11px] font-medium uppercase tracking-wider text-[#8a847c]">
                                Account email
                            </p>
                            <p className="truncate text-sm font-medium text-[#161513]">
                                {userData?.gmail || user.email}
                            </p>
                        </div>
                    </div>

                    <div className="flex items-center gap-3.5 rounded-xl border border-[#e7e4dd] bg-[#faf9f6] px-4 py-3">
                        <BadgeCheck className="h-4 w-4 shrink-0 text-[#967028]" />
                        <div className="min-w-0">
                            <p className="text-[11px] font-medium uppercase tracking-wider text-[#8a847c]">
                                Vanderbilt email
                            </p>
                            <p className="truncate text-sm font-medium text-[#161513]">
                                {maskVandyEmail(userData?.vanderbiltEmail)}
                            </p>
                        </div>
                    </div>
                </div>

                {/* Navigation Row */}
                <div className="border-t border-[#e7e4dd]">
                    <button
                        type="button"
                        onClick={() => router.push('/my-listings')}
                        className="group flex w-full items-center justify-between px-6 py-4 text-left transition-colors hover:bg-[#faf9f6]"
                    >
                        <span className="flex items-center gap-3">
                            <ShoppingBag className="h-4 w-4 text-[#967028]" />
                            <span className="text-sm font-medium text-[#161513]">
                                My listings
                            </span>
                        </span>
                        <ChevronRight className="h-4 w-4 text-[#8a847c] transition-transform group-hover:translate-x-0.5 group-hover:text-[#161513]" />
                    </button>
                </div>

                {/* Sign Out */}
                <div className="border-t border-[#e7e4dd] p-4">
                    <button
                        type="button"
                        onClick={handleLogout}
                        className="flex w-full items-center justify-center gap-2 rounded-xl border border-[#fecdca] bg-[#fef3f2] px-4 py-2.5 text-sm font-medium text-[#b42318] transition-colors hover:bg-[#fee4e2]"
                    >
                        <LogOut className="h-4 w-4" />
                        Sign out
                    </button>
                </div>
            </div>

            {error && (
                <div className="mt-4 rounded-xl border border-[#fecdca] bg-[#fef3f2] px-4 py-3 text-sm text-[#b42318]">
                    {error}
                </div>
            )}
        </div>
    );
}
