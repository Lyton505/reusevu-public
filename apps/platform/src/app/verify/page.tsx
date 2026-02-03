'use client';

import { useEffect, useState, useRef } from 'react';
import { useAuth } from '@/context/AuthContext';
import { useRouter } from 'next/navigation';
import Image from 'next/image';
import { appConfig } from '@/lib/config';
import { LoadingWithFact } from '@/components/LoadingWithFact';

/**
 * Email verification page
 * Verifies that the user has a Vanderbilt email address
 */
export default function VerifyPage() {
    const { user, signOut, getIdToken, refreshToken, loading } = useAuth();
    const router = useRouter();
    const [step, setStep] = useState<'email' | 'pin'>('email');
    const [email, setEmail] = useState('');
    const [emailError, setEmailError] = useState<string | null>(null);
    const [pin, setPin] = useState(['', '', '', '', '']);
    const [isLoading, setIsLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [countdown, setCountdown] = useState(0);
    const [canResend, setCanResend] = useState(true);

    const pinRefs = useRef<(HTMLInputElement | null)[]>([]);

    useEffect(() => {
        // Wait for auth to finish loading before redirecting
        if (loading) return;

        if (!user) {
            router.push('/login');
            return;
        }
    }, [user, loading, router]);

    useEffect(() => {
        // Countdown timer
        if (countdown > 0) {
            const timer = setTimeout(() => setCountdown(countdown - 1), 1000);
            return () => clearTimeout(timer);
        } else if (countdown === 0 && !canResend) {
            setCanResend(true);
        }
    }, [countdown, canResend]);

    /**
     * Validate email format (must contain a dot and be valid username)
     */
    const validateEmail = (emailValue: string): boolean => {
        setEmailError(null);

        if (!emailValue) {
            setEmailError('Email is required');
            return false;
        }

        if (!emailValue.includes('.')) {
            setEmailError('Internal error, please try again later');
            // setEmailError('Email must contain a dot (e.g., john.doe)');
            return false;
        }

        // Check for valid characters (alphanumeric, dots, hyphens, underscores)
        const validEmailPattern = /^[a-zA-Z0-9._-]+$/;
        if (!validEmailPattern.test(emailValue)) {
            setEmailError(
                'Email contains invalid characters(nb: the @vanderbilt.edu is added automatically)'
            );
            return false;
        }

        // Ensure it doesn't start or end with a dot
        if (emailValue.startsWith('.') || emailValue.endsWith('.')) {
            setEmailError('Email cannot start or end with a dot');
            return false;
        }

        return true;
    };

    /**
     * Handle email submission
     */
    const handleEmailSubmit = async (e: React.FormEvent) => {
        e.preventDefault();

        if (!validateEmail(email)) {
            return;
        }

        try {
            setIsLoading(true);
            setError(null);

            const token = await getIdToken();
            if (!token) {
                throw new Error('No authentication token found');
            }

            const API_BASE_URL = appConfig.backendBaseUrl;
            const response = await fetch(`${API_BASE_URL}/user/verify`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    Authorization: `Bearer ${token}`,
                },
                body: JSON.stringify({
                    email: `${email}@vanderbilt.edu`,
                }),
            });

            if (!response.ok) {
                const errorData = await response.json().catch(() => ({
                    message:
                        'Failed to send verification email. Please contact support.',
                }));

                // Check for 403 status code
                if (response.status === 403) {
                    setError('You are not admin');
                    setIsLoading(false);
                    return;
                }

                throw new Error(
                    errorData.message || 'Failed to send verification email'
                );
            }

            // Move to PIN step and start countdown
            setStep('pin');
            setCountdown(30);
            setCanResend(false);
        } catch (err: unknown) {
            // console.error('Error sending verification email:', err);
            const errorMessage =
                err instanceof Error
                    ? err.message
                    : 'Failed to send verification email';
            setError(errorMessage);
        } finally {
            setIsLoading(false);
        }
    };

    /**
     * Handle PIN input change
     */
    const handlePinChange = (index: number, value: string) => {
        // Only allow digits
        if (value && !/^\d$/.test(value)) {
            return;
        }

        const newPin = [...pin];
        newPin[index] = value;
        setPin(newPin);

        // Auto-focus next input
        if (value && index < 4) {
            pinRefs.current[index + 1]?.focus();
        }
    };

    /**
     * Handle PIN input keydown (backspace)
     */
    const handlePinKeyDown = (
        index: number,
        e: React.KeyboardEvent<HTMLInputElement>
    ) => {
        if (e.key === 'Backspace' && !pin[index] && index > 0) {
            pinRefs.current[index - 1]?.focus();
        }
    };

    /**
     * Handle paste event - distribute pasted content across all inputs
     */
    const handlePinPaste = (e: React.ClipboardEvent<HTMLInputElement>) => {
        e.preventDefault();
        const pastedData = e.clipboardData.getData('text').trim();

        // Only accept digits
        const digits = pastedData.replace(/\D/g, '').slice(0, 5);

        if (digits.length > 0) {
            const newPin = [...pin];
            for (let i = 0; i < 5; i++) {
                newPin[i] = digits[i] || '';
            }
            setPin(newPin);

            // Focus the last filled input or the first empty one
            const lastFilledIndex = Math.min(digits.length - 1, 4);
            pinRefs.current[lastFilledIndex]?.focus();
        }
    };

    /**
     * Handle PIN submission
     */
    const handlePinSubmit = async (e: React.FormEvent) => {
        e.preventDefault();

        const pinValue = pin.join('');
        if (pinValue.length !== 5) {
            setError('Please enter all 5 digits');
            return;
        }

        try {
            setIsLoading(true);
            setError(null);

            const token = await getIdToken();
            if (!token) {
                throw new Error('No authentication token found');
            }

            const API_BASE_URL = appConfig.backendBaseUrl;
            const response = await fetch(`${API_BASE_URL}/user/verify`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    Authorization: `Bearer ${token}`,
                },
                body: JSON.stringify({
                    email: `${email}@vanderbilt.edu`,
                    pin: pinValue,
                }),
            });

            if (!response.ok) {
                const errorData = await response.json().catch(() => ({}));

                // Check for 403 status code
                if (response.status === 403) {
                    setError('You are not admin');
                    setPin(['', '', '', '', '']);
                    setIsLoading(false);
                    return;
                }

                // console.error('Verification error data:', errorData);
                throw new Error(errorData.error || 'Failed to verify PIN');
            }

            // Verification successful - refresh token to get updated claims
            await refreshToken();

            // Force token refresh to get the new custom claim
            if (user) {
                await user.getIdToken(true);
            }

            router.push('/');
        } catch (err: unknown) {
            // console.error('Error verifying PIN:', err);
            const errorMessage =
                err instanceof Error ? err.message : 'Failed to verify PIN';

            if (errorMessage.includes('Too many failed attempts')) {
                setError('Too many failed attempts. Please contact support.');
                setPin(['', '', '', '', '']);
                pinRefs.current[0]?.focus();
            } else {
                setError('Invalid or expired pin');
            }
        } finally {
            setIsLoading(false);
        }
    };

    /**
     * Handle resend verification
     */
    const handleResend = async () => {
        setPin(['', '', '', '', '']);
        setError(null);
        const fakeEvent = {
            preventDefault: () => {},
        } as React.FormEvent;
        await handleEmailSubmit(fakeEvent);
    };

    // Show loading while auth initializes
    if (loading) {
        return <LoadingWithFact />;
    }

    if (!user) {
        return null;
    }

    return (
        <div className="min-h-screen bg-linear-to-br from-blue-50 via-purple-50 to-pink-50 flex items-center justify-center p-4">
            <div className="bg-white rounded-3xl shadow-2xl p-8 sm:p-12 max-w-md w-full">
                {/* Logo */}
                <div className="flex justify-center mb-8">
                    <div className="relative w-24 h-24">
                        <Image
                            src="/reuse_logo_selection.svg"
                            alt="ReuseVU Logo"
                            fill
                            priority
                        />
                    </div>
                </div>

                {/* Title */}
                <h1 className="text-2xl font-bold text-center mb-2">
                    Verify Your Vanderbilt Email
                </h1>
                <p className="text-gray-600 text-center mb-8">
                    {step === 'email'
                        ? 'Enter your Vanderbilt email to receive a verification PIN'
                        : `Enter the 5-digit PIN sent to ${email}@vanderbilt.edu`}
                </p>

                {/* Email Step */}
                {step === 'email' && (
                    <form onSubmit={handleEmailSubmit} className="space-y-6">
                        <div>
                            <div className="flex flex-col items-baseline gap-1 mb-1">
                                <label
                                    htmlFor="email"
                                    className="block text-sm font-medium text-gray-700"
                                >
                                    Vanderbilt Email:
                                </label>
                                <div>
                                    {email && (
                                        <span className="text-sm text-gray-400">
                                            {email.length > 20
                                                ? `${email.substring(0, 20)}...@vanderbilt.edu`
                                                : `${email}@vanderbilt.edu`}
                                        </span>
                                    )}
                                </div>
                            </div>

                            <div className="flex flex-col sm:flex-row sm:items-center gap-2">
                                <input
                                    id="email"
                                    type="text"
                                    value={email}
                                    onChange={(e) => {
                                        setEmail(e.target.value);
                                        setEmailError(null);
                                    }}
                                    placeholder="amazing.commodore"
                                    className={`flex-1 px-4 py-3 border rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent ${
                                        emailError
                                            ? 'border-red-500'
                                            : 'border-gray-300'
                                    }`}
                                    disabled={isLoading}
                                />
                                <span className="text-gray-600 whitespace-nowrap sm:block hidden">
                                    @vanderbilt.edu
                                </span>
                                <span className="text-gray-600 text-sm sm:hidden">
                                    @vanderbilt.edu
                                </span>
                            </div>
                            {emailError && (
                                <p className="text-red-500 text-sm mt-2">
                                    {emailError}
                                </p>
                            )}
                        </div>

                        {error && (
                            <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg">
                                {error}
                                {error === 'You are not admin' &&
                                    appConfig.discordInviteLink && (
                                        <p className="text-gray-500 text-sm mt-2">
                                            <a
                                                href={
                                                    appConfig.discordInviteLink
                                                }
                                                target="_blank"
                                                rel="noopener noreferrer"
                                                className="text-gray-500 hover:text-gray-700 underline"
                                            >
                                                Join the server to request early
                                                access (Reuse Web)
                                            </a>
                                        </p>
                                    )}
                            </div>
                        )}

                        <button
                            type="submit"
                            disabled={isLoading || !email}
                            className="w-full bg-blue-600 text-white py-3 rounded-lg font-medium hover:bg-blue-700 disabled:bg-gray-300 disabled:cursor-not-allowed transition-colors"
                        >
                            {isLoading ? 'Sending...' : 'Send Verification PIN'}
                        </button>
                    </form>
                )}

                {/* PIN Step */}
                {step === 'pin' && (
                    <form onSubmit={handlePinSubmit} className="space-y-6">
                        {/* Email Quarantine Disclaimer */}
                        <div className="bg-yellow-50 border border-yellow-200 rounded-lg px-4 py-3">
                            <div className="flex gap-3">
                                {/* Envelope Icon */}
                                <div className="shrink-0">
                                    <svg
                                        className="w-6 h-6 text-yellow-600 mt-0.5"
                                        fill="none"
                                        stroke="currentColor"
                                        viewBox="0 0 24 24"
                                        xmlns="http://www.w3.org/2000/svg"
                                    >
                                        <path
                                            strokeLinecap="round"
                                            strokeLinejoin="round"
                                            strokeWidth={2}
                                            d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z"
                                        />
                                    </svg>
                                </div>
                                <div className="flex-1">
                                    <h3 className="font-semibold text-yellow-900 mb-1">
                                        Check your email
                                    </h3>
                                    <p className="text-sm text-yellow-800">
                                        If you don&apos;t see the email shortly,
                                        check your spam folder or your{' '}
                                        <a
                                            href="https://security.microsoft.com/quarantine"
                                            target="_blank"
                                            rel="noopener noreferrer"
                                            className="font-medium text-yellow-700 hover:text-yellow-900 underline"
                                        >
                                            Vandy Microsoft Quarantine
                                        </a>
                                        .
                                    </p>
                                </div>
                            </div>
                        </div>

                        <div>
                            {/* PIN Input Boxes */}
                            <div className="flex justify-center gap-3 mb-4">
                                {pin.map((digit, index) => (
                                    <input
                                        key={index}
                                        ref={(el) => {
                                            pinRefs.current[index] = el;
                                        }}
                                        type="text"
                                        inputMode="numeric"
                                        maxLength={1}
                                        value={digit}
                                        onChange={(e) =>
                                            handlePinChange(
                                                index,
                                                e.target.value
                                            )
                                        }
                                        onKeyDown={(e) =>
                                            handlePinKeyDown(index, e)
                                        }
                                        onPaste={handlePinPaste}
                                        className="w-14 h-14 text-center text-2xl font-bold border-2 border-gray-300 rounded-lg focus:border-blue-500 focus:ring-2 focus:ring-blue-500 focus:outline-none"
                                        disabled={isLoading}
                                    />
                                ))}
                            </div>
                        </div>

                        {error && (
                            <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg">
                                {error}
                                {error === 'You are not admin' &&
                                    appConfig.discordInviteLink && (
                                        <p className="text-gray-500 text-sm mt-2">
                                            <a
                                                href={
                                                    appConfig.discordInviteLink
                                                }
                                                target="_blank"
                                                rel="noopener noreferrer"
                                                className="text-gray-500 hover:text-gray-700 underline"
                                            >
                                                Join the server to request early
                                                access (Reuse Web)
                                            </a>
                                        </p>
                                    )}
                            </div>
                        )}

                        <button
                            type="submit"
                            disabled={isLoading || pin.join('').length !== 5}
                            className="w-full bg-blue-600 text-white py-3 rounded-lg font-medium hover:bg-blue-700 disabled:bg-gray-300 disabled:text-gray-600 disabled:cursor-not-allowed transition-colors"
                        >
                            {isLoading ? 'Verifying...' : 'Confirm'}
                        </button>

                        {/* Countdown and Resend */}
                        <div className="text-center">
                            {countdown > 0 ? (
                                <p className="text-gray-600">
                                    Resend PIN in {countdown} seconds
                                </p>
                            ) : (
                                <button
                                    type="button"
                                    onClick={handleResend}
                                    disabled={!canResend || isLoading}
                                    className="text-blue-600 hover:text-blue-700 font-medium disabled:text-gray-400 disabled:cursor-not-allowed"
                                >
                                    Resend PIN
                                </button>
                            )}
                        </div>

                        <button
                            type="button"
                            onClick={() => {
                                setStep('email');
                                setPin(['', '', '', '', '']);
                                setError(null);
                            }}
                            className="w-full text-gray-600 hover:text-gray-800 text-sm"
                        >
                            Change email
                        </button>
                    </form>
                )}

                {/* Sign out option */}
                <div className="mt-6 pt-6 border-t border-gray-200">
                    <button
                        onClick={signOut}
                        className="w-full text-gray-600 hover:text-gray-800 text-sm"
                    >
                        Sign out
                    </button>
                </div>

                {/* Discord help link */}
                <div className="mt-4 text-center">
                    <p className="text-sm text-gray-600">
                        Can&apos;t login?{' '}
                        <a
                            href={appConfig.discordInviteLink}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-blue-600 hover:text-blue-700 underline"
                        >
                            Get help in the Discord (Reuse Web)
                        </a>
                    </p>
                </div>
            </div>
        </div>
    );
}
