'use client';

import { useEffect, useState, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useAuth } from '@/context/AuthContext';
import { appConfig } from '@/lib/config';
import { LoadingWithFact } from '@/components/LoadingWithFact';
import Image from 'next/image';

/**
 * Microsoft OAuth callback page component
 */
function MicrosoftCallbackContent() {
    const router = useRouter();
    const searchParams = useSearchParams();
    const { getIdToken, refreshToken, user } = useAuth();
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        const handleCallback = async () => {
            try {
                // Extract code and state from URL
                const code = searchParams.get('code');
                const state = searchParams.get('state');
                const errorParam = searchParams.get('error');
                const errorDescription = searchParams.get('error_description');

                // Handle OAuth errors
                if (errorParam) {
                    console.error('OAuth error:', errorParam, errorDescription);
                    setError(
                        'Verification failed. Please try another method or contact support.'
                    );
                    return;
                }

                // Validate code exists
                if (!code || !state) {
                    setError(
                        'Verification failed. Please try another method or contact support.'
                    );
                    return;
                }

                // Get Firebase ID token
                const token = await getIdToken();
                if (!token) {
                    // Wait up to 5 seconds for token, checking every 500ms if verified
                    let retryToken = null;
                    for (let i = 0; i < 10; i++) {
                        await new Promise((resolve) =>
                            setTimeout(resolve, 500)
                        );
                        retryToken = await getIdToken();

                        if (retryToken) {
                            // Check if user is already verified
                            if (user) {
                                await user.getIdToken(true);
                                const idTokenResult =
                                    await user.getIdTokenResult();
                                if (idTokenResult.claims.schoolEmailVerified) {
                                    router.push('/');
                                    return;
                                }
                            }
                            break;
                        }
                    }

                    if (!retryToken) {
                        setError(
                            'Authentication required. Please sign in again.'
                        );
                        return;
                    }

                    // Use the retry token for subsequent requests
                    const stateValidationResponse = await fetch(
                        `${appConfig.backendBaseUrl}/auth/oauth/state/${state}`,
                        {
                            method: 'GET',
                            headers: {
                                Authorization: `Bearer ${retryToken}`,
                            },
                        }
                    );

                    if (!stateValidationResponse.ok) {
                        console.error('State validation failed');
                        setError(
                            'Verification failed. Please try another method or contact support.'
                        );
                        return;
                    }

                    const stateValidation =
                        await stateValidationResponse.json();
                    console.log('State validated:', stateValidation);

                    if (!stateValidation.valid) {
                        console.error('Invalid OAuth state');
                        setError(
                            'Verification failed. Please try another method or contact support.'
                        );
                        return;
                    }

                    // Send code to backend for verification
                    const redirectUri = `${appConfig.platformBaseUrl}/verify/microsoft/callback`;

                    const response = await fetch(
                        `${appConfig.backendBaseUrl}/user/verify/microsoft`,
                        {
                            method: 'POST',
                            headers: {
                                'Content-Type': 'application/json',
                                Authorization: `Bearer ${retryToken}`,
                            },
                            body: JSON.stringify({
                                code,
                                redirectUri,
                            }),
                        }
                    );

                    if (!response.ok) {
                        const errorData = await response
                            .json()
                            .catch(() => ({}));
                        console.error('Verification error:', errorData);
                        setError(
                            errorData.error ||
                                'Verification failed. Please try another method or contact support.'
                        );
                        return;
                    }

                    // Verification successful - refresh Firebase token to get updated claims
                    await refreshToken();

                    // Force token refresh to get the new custom claim
                    if (user) {
                        await user.getIdToken(true);
                    }

                    // Wait briefly to ensure cookie is set before redirect
                    await new Promise((resolve) => setTimeout(resolve, 100));

                    // Redirect to home
                    router.push('/');
                    return;
                }

                // Validate state with backend (Redis)
                const stateValidationResponse = await fetch(
                    `${appConfig.backendBaseUrl}/auth/oauth/state/${state}`,
                    {
                        method: 'GET',
                        headers: {
                            Authorization: `Bearer ${token}`,
                        },
                    }
                );

                if (!stateValidationResponse.ok) {
                    console.error('State validation failed');
                    setError(
                        'Verification failed. Please try another method or contact support.'
                    );
                    return;
                }

                const stateValidation = await stateValidationResponse.json();
                console.log('State validated:', stateValidation);

                if (!stateValidation.valid) {
                    console.error('Invalid OAuth state');
                    setError(
                        'Verification failed. Please try another method or contact support.'
                    );
                    return;
                }

                // Send code to backend for verification
                const redirectUri = `${appConfig.platformBaseUrl}/verify/microsoft/callback`;

                const response = await fetch(
                    `${appConfig.backendBaseUrl}/user/verify/microsoft`,
                    {
                        method: 'POST',
                        headers: {
                            'Content-Type': 'application/json',
                            Authorization: `Bearer ${token}`,
                        },
                        body: JSON.stringify({
                            code,
                            redirectUri,
                        }),
                    }
                );

                if (!response.ok) {
                    const errorData = await response.json().catch(() => ({}));
                    console.error('Verification error:', errorData);
                    setError(
                        errorData.error ||
                            'Verification failed. Please try another method or contact support.'
                    );
                    return;
                }

                // Verification successful - refresh Firebase token to get updated claims
                await refreshToken();

                // Force token refresh to get the new custom claim
                if (user) {
                    await user.getIdToken(true);
                }

                // Wait briefly to ensure cookie is set before redirect
                await new Promise((resolve) => setTimeout(resolve, 100));

                // Redirect to home
                router.push('/');
            } catch (err: unknown) {
                console.error('Error during Microsoft verification:', err);
                setError(
                    'Verification failed. Please try another method or contact support.'
                );
            }
        };

        handleCallback();
    }, [searchParams, getIdToken, refreshToken, user, router]);

    // Show loading state while processing or if no error (success case redirecting)
    if (!error) {
        return <LoadingWithFact />;
    }

    // Show error state only when there's an actual error
    return (
        <div className="min-h-screen bg-linear-to-br from-blue-50 via-purple-50 to-pink-50 flex items-center justify-center p-4">
            <div className="bg-white rounded-3xl shadow-2xl p-8 sm:p-12 max-w-md w-full">
                {/* Logo */}
                <div className="flex justify-center mb-8">
                    <a
                        href="/"
                        className="relative w-24 h-24 block cursor-pointer"
                    >
                        <Image
                            src="/reuse_logo_selection.svg"
                            alt="ReuseVU Logo"
                            fill
                            priority
                        />
                    </a>
                </div>

                {/* Error Message */}
                <div className="text-center">
                    <h1 className="text-2xl font-bold text-gray-800 mb-4">
                        Verification Failed
                    </h1>
                    <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg mb-6">
                        {error}
                    </div>
                    <p className="text-gray-600 text-sm mb-6">
                        Try refreshing the page first or retry with another
                        method.
                    </p>

                    {/* Action Buttons */}
                    <div className="space-y-3">
                        <button
                            onClick={() => (window.location.href = '/')}
                            className="w-full bg-blue-600 text-white py-3 rounded-lg font-medium hover:bg-blue-700 transition-colors"
                        >
                            Refresh Page
                        </button>
                        <button
                            onClick={() => router.push('/verify')}
                            className="w-full bg-gray-100 text-gray-800 py-3 rounded-lg font-medium hover:bg-gray-200 transition-colors"
                        >
                            Try Another Method
                        </button>
                        <a
                            href={appConfig.discordInviteLink}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="block w-full text-center text-blue-600 hover:text-blue-700 text-sm underline"
                        >
                            Get help in Discord
                        </a>
                    </div>
                </div>
            </div>
        </div>
    );
}

/**
 * Microsoft OAuth callback page
 * Handles the OAuth redirect from Microsoft
 */
export default function MicrosoftCallbackPage() {
    return (
        <Suspense fallback={<LoadingWithFact />}>
            <MicrosoftCallbackContent />
        </Suspense>
    );
}
