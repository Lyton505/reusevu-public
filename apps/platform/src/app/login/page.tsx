'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/context/AuthContext';
import { LoadingWithFact } from '@/components/LoadingWithFact';
import { BrandLogo } from '@/components/BrandLogo';

/**
 * Login page component for app.reusevu.com.
 * Minimal split layout on desktop, clean centered card on mobile.
 */
export default function LoginPage() {
    const { signInWithGoogle } = useAuth();
    const router = useRouter();
    const [isLoading, setIsLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const handleGoogleSignIn = async () => {
        try {
            setIsLoading(true);
            setError(null);
            await signInWithGoogle();
            router.push('/verify');
        } catch {
            setError('Failed to sign in with Google. Please try again.');
            setIsLoading(false);
        }
    };

    if (isLoading) {
        return <LoadingWithFact />;
    }

    return (
        <div className="grid min-h-screen bg-[#faf9f6] lg:grid-cols-12">
            {/* Left Brand Panel (Desktop) */}
            <aside className="relative hidden flex-col justify-between bg-[#161513] p-12 text-white lg:col-span-5 lg:flex xl:p-16">
                <div>
                    <BrandLogo tone="dark" size="lg" />
                </div>

                <div className="max-w-md">
                    <h2 className="font-display text-4xl font-semibold leading-[1.1] tracking-[-0.03em] text-white xl:text-[2.75rem]">
                        Buy, sell, and find housing across campus.
                    </h2>
                </div>

                <p className="text-xs text-white/40">
                    Student-run project. Not affiliated with Vanderbilt
                    University.
                </p>
            </aside>

            {/* Right Sign-In Panel */}
            <main className="flex flex-col items-center justify-center px-4 py-12 sm:px-6 lg:col-span-7 lg:px-12">
                <div className="w-full max-w-[420px]">
                    <div className="mb-8 flex justify-center lg:hidden">
                        <BrandLogo size="lg" />
                    </div>

                    <div className="rounded-2xl border border-[#e7e4dd] bg-white p-7 shadow-[0_10px_30px_rgba(22,21,19,0.05)] sm:p-10">
                        <div>
                            <h1 className="font-display text-2xl font-semibold tracking-[-0.02em] text-[#161513]">
                                Sign in to ReuseVU
                            </h1>
                            <p className="mt-2 text-sm leading-relaxed text-[#57534e]">
                                Continue with your Google account. First-time
                                visitors verify their{' '}
                                <span className="font-medium text-[#161513]">
                                    @vanderbilt.edu
                                </span>{' '}
                                email on the next step.
                            </p>
                        </div>

                        {error && (
                            <div className="mt-6 rounded-xl border border-[#fecdca] bg-[#fef3f2] px-4 py-3 text-sm text-[#b42318]">
                                {error}
                            </div>
                        )}

                        <div className="mt-7">
                            <button
                                type="button"
                                onClick={handleGoogleSignIn}
                                disabled={isLoading}
                                className="flex w-full items-center justify-center gap-3 rounded-xl border border-[#d4cfc4] bg-white px-5 py-3 text-sm font-medium text-[#161513] shadow-[0_1px_2px_rgba(22,21,19,0.04)] transition-colors hover:border-[#161513]/40 hover:bg-[#faf9f6] disabled:cursor-not-allowed disabled:opacity-50"
                            >
                                <svg
                                    className="h-5 w-5"
                                    viewBox="0 0 24 24"
                                    aria-hidden="true"
                                >
                                    <path
                                        fill="#4285F4"
                                        d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                                    />
                                    <path
                                        fill="#34A853"
                                        d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                                    />
                                    <path
                                        fill="#FBBC05"
                                        d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
                                    />
                                    <path
                                        fill="#EA4335"
                                        d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
                                    />
                                </svg>
                                {isLoading
                                    ? 'Signing in...'
                                    : 'Continue with Google'}
                            </button>
                        </div>

                        <p className="mt-7 text-center text-xs leading-relaxed text-[#8a847c]">
                            By continuing, you agree to our{' '}
                            <Link
                                href="/terms"
                                className="text-[#57534e] underline underline-offset-2 transition-colors hover:text-[#967028]"
                            >
                                Terms of Service
                            </Link>{' '}
                            and{' '}
                            <Link
                                href="/privacy"
                                className="text-[#57534e] underline underline-offset-2 transition-colors hover:text-[#967028]"
                            >
                                Privacy Policy
                            </Link>
                            .
                        </p>
                    </div>
                </div>
            </main>
        </div>
    );
}
