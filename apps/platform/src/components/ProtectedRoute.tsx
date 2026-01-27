'use client';

import { useEffect } from 'react';
import { useAuth } from '@/context/AuthContext';
import { useRouter, usePathname } from 'next/navigation';

/**
 * Higher-order component to protect routes
 * Redirects unauthenticated users to /login
 * Redirects unverified users to /verify
 */
export function ProtectedRoute({ children }: { children: React.ReactNode }) {
    const { user, loading } = useAuth();
    const router = useRouter();
    const pathname = usePathname();

    useEffect(() => {
        if (loading) return;

        // Public routes that don't require authentication
        const publicPaths = ['/login', '/verify', '/terms', '/privacy'];
        const isPublicPath = publicPaths.some((path) =>
            pathname.startsWith(path)
        );

        if (isPublicPath) return;

        // If not authenticated, redirect to login
        if (!user) {
            router.push('/login');
            return;
        }

        // If authenticated but email not verified, redirect to verify
        if (!user.emailVerified) {
            router.push('/verify');
            return;
        }
    }, [user, loading, router, pathname]);

    // Show loading state while checking authentication
    if (loading) {
        return (
            <div className="flex h-screen items-center justify-center bg-[#fafafa]">
                <div className="text-center">
                    <div className="w-16 h-16 border-4 border-blue-600 border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
                    <p className="text-gray-600">Loading...</p>
                </div>
            </div>
        );
    }

    // Public routes that don't require authentication
    const publicPaths = ['/login', '/verify', '/terms', '/privacy'];
    const isPublicPath = publicPaths.some((path) => pathname.startsWith(path));

    // Only render children if public path or user is authenticated and verified
    if (!isPublicPath && (!user || !user.emailVerified)) {
        return null; // Don't render anything while redirecting to prevent flicker
    }

    return <>{children}</>;
}
