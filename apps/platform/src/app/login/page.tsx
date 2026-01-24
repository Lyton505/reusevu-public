'use client';

import { useState } from 'react';
import { useAuth } from '@/context/AuthContext';
import { useRouter } from 'next/navigation';
import Image from 'next/image';
import './login.css';

/**
 * Login page component
 * Left side: #fafafa background with logo and animated text
 * Right side: Google sign-in with colorful gradient background
 */
export default function LoginPage() {
    const { signInWithGoogle } = useAuth();
    const router = useRouter();
    const [isLoading, setIsLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);

    /**
     * Handle Google sign-in
     */
    const handleGoogleSignIn = async () => {
        try {
            setIsLoading(true);
            setError(null);
            await signInWithGoogle();
            // User will be redirected by middleware after successful auth
            router.push('/verify');
        } catch (err: any) {
            console.error('Sign in error:', err);
            setError('Failed to sign in with Google . Please try again.');
        } finally {
            setIsLoading(false);
        }
    };

    return (
        <div className="flex h-screen overflow-hidden">
            {/* Left Side - Logo and Animated Text */}

            <div className="hidden lg:flex lg:w-1/2 bg-[#fafafa] flex-col items-center justify-center p-12">
                <div>
                    <h2 className="text-3xl font-semibold text-gray-700 mb-6 text-center">
                        ReUseVandy Web Platform
                    </h2>
                </div>

                {/* Logo with blink animation */}
                <div className="relative w-120 h-120 mb-12">
                    <Image
                        src="/reuse_logo_selection.svg"
                        alt="ReuseVU Logo"
                        fill
                        className="absolute blink-open"
                        priority
                    />
                    {/* <Image
                        src="/reuse_logo_selection_default.svg"
                        alt=""
                        fill
                        className="absolute blink-closed"
                    /> */}
                </div>

                {/* Animated Text */}
                <div className="text-center">
                    <AnimatedText />
                </div>
            </div>

            {/* Right Side - Sign In */}
            <div className="w-full lg:w-1/2 flex items-center justify-center p-8 bg-linear-to-br from-blue-200 via-purple-200 to-pink-200">
                <div className="w-full max-w-md">
                    <div className="bg-white rounded-3xl shadow-2xl p-8 sm:p-12">
                        {/* Close button */}
                        <button
                            onClick={() => router.push('/')}
                            className="absolute top-8 left-8 p-2 hover:bg-gray-100 rounded-full transition-colors"
                            aria-label="Close"
                        >
                            <svg
                                xmlns="http://www.w3.org/2000/svg"
                                className="h-6 w-6"
                                fill="none"
                                viewBox="0 0 24 24"
                                stroke="currentColor"
                            >
                                <path
                                    strokeLinecap="round"
                                    strokeLinejoin="round"
                                    strokeWidth={2}
                                    d="M6 18L18 6M6 6l12 12"
                                />
                            </svg>
                        </button>

                        {/* Heading */}
                        <div className="text-center mb-8">
                            <h1 className="text-2xl font-bold mb-3">
                                Hello, Commodore!
                            </h1>
                            <p className="text-gray-600">
                                Use your personal Google account to sign in.
                            </p>
                        </div>

                        {/* Error Message */}
                        {error && (
                            <div className="mb-6 p-4 bg-red-50 border border-red-200 rounded-lg text-red-700 text-sm">
                                {error}
                            </div>
                        )}

                        {/* Sign In Buttons */}
                        <div className="space-y-4">
                            {/* Google Sign In */}
                            <button
                                onClick={handleGoogleSignIn}
                                disabled={isLoading}
                                className="w-full flex items-center justify-center gap-3 px-6 py-3.5 bg-white border-2 border-gray-200 rounded-xl hover:bg-gray-50 transition-colors disabled:opacity-50 disabled:cursor-not-allowed font-medium"
                            >
                                <svg className="w-5 h-5" viewBox="0 0 24 24">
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

                            {/* Divider */}
                            <div className="hidden relative my-6">
                                <div className="absolute inset-0 flex items-center">
                                    <div className="w-full border-t border-gray-300"></div>
                                </div>
                                <div className="relative flex justify-center text-sm">
                                    <span className="px-4 bg-white text-gray-500">
                                        OR
                                    </span>
                                </div>
                            </div>

                            {/* Email Sign In (Placeholder) */}
                            <button
                                disabled
                                className="hidden w-full px-6 py-3.5 bg-blue-600 text-white rounded-xl hover:bg-blue-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed font-medium"
                            >
                                Continue with email
                            </button>
                        </div>

                        {/* Terms */}
                        <p className="mt-8 text-xs text-gray-500 text-center">
                            By continuing, you agree to our{' '}
                            <a
                                href="/terms"
                                className="underline hover:text-gray-700"
                            >
                                Terms of Service
                            </a>
                            . Read our{' '}
                            <a
                                href="/privacy"
                                className="underline hover:text-gray-700"
                            >
                                Privacy Policy
                            </a>
                            .
                        </p>
                    </div>
                </div>
            </div>
        </div>
    );
}

/**
 * Animated text component that cycles through Buy/Sell/Save
 */
function AnimatedText() {
    const words = ['Buy', 'Sell', 'Save'];
    const [currentWord, setCurrentWord] = useState(0);

    useState(() => {
        const interval = setInterval(() => {
            setCurrentWord((prev) => (prev + 1) % words.length);
        }, 2000);

        return () => clearInterval(interval);
    });

    return (
        <div className="text-5xl font-bold">
            <span className="inline-block min-w-50">
                <span
                    key={currentWord}
                    className="inline-block animate-fade-in-up bg-linear-to-r from-violet-400 via-purple-400 to-indigo-400 bg-clip-text text-transparent"
                >
                    {words[currentWord]}
                </span>
            </span>
            <span className="block mt-2 text-gray-800">Pre-loved items!</span>
        </div>
    );
}
