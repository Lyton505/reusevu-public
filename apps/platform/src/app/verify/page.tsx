'use client';

import { useEffect, useState, useRef } from 'react';
import { useAuth } from '@/context/AuthContext';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { ArrowLeft, Mail } from 'lucide-react';
import { appConfig } from '@/lib/config';
import { LoadingWithFact } from '@/components/LoadingWithFact';
import { BrandLogo } from '@/components/BrandLogo';

/**
 * Email verification page.
 * Verifies that the user has a Vanderbilt email address via Microsoft SSO,
 * @vanderbilt.edu email PIN, or manual Discord verification.
 */
export default function VerifyPage() {
    const { user, signOut, getIdToken, refreshToken, loading } = useAuth();
    const router = useRouter();
    const [step, setStep] = useState<'methods' | 'email' | 'pin'>('methods');
    const [email, setEmail] = useState('');
    const [emailError, setEmailError] = useState<string | null>(null);
    const [pin, setPin] = useState(['', '', '', '', '']);
    const [isLoading, setIsLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [countdown, setCountdown] = useState(0);
    const [canResend, setCanResend] = useState(true);

    const pinRefs = useRef<(HTMLInputElement | null)[]>([]);

    useEffect(() => {
        if (loading) return;

        if (!user) {
            router.push('/login');
            return;
        }
    }, [user, loading, router]);

    useEffect(() => {
        if (countdown > 0) {
            const timer = setTimeout(() => setCountdown(countdown - 1), 1000);
            return () => clearTimeout(timer);
        } else if (countdown === 0 && !canResend) {
            setCanResend(true);
        }
    }, [countdown, canResend]);

    /**
     * Auto-refresh polling to detect verification completion.
     */
    useEffect(() => {
        if (!user || loading) return;

        const startTime = Date.now();
        const POLL_INTERVAL = 2000;
        const MAX_DURATION = 30000;

        const checkVerification = async () => {
            try {
                const idTokenResult = await user.getIdTokenResult(true);
                if (idTokenResult.claims.schoolEmailVerified) {
                    router.push('/');
                }
            } catch (err) {
                console.debug('Verification poll error:', err);
            }
        };

        checkVerification();

        const interval = setInterval(() => {
            const elapsed = Date.now() - startTime;
            if (elapsed >= MAX_DURATION) {
                clearInterval(interval);
                return;
            }
            checkVerification();
        }, POLL_INTERVAL);

        return () => clearInterval(interval);
    }, [user, loading, router]);

    /**
     * Handle Microsoft authentication.
     */
    const handleMicrosoftAuth = async () => {
        try {
            setIsLoading(true);
            setError(null);

            const token = await getIdToken();
            if (!token) {
                setError('Authentication required. Please sign in again.');
                setIsLoading(false);
                return;
            }

            const stateResponse = await fetch(
                `${appConfig.backendBaseUrl}/auth/oauth/state`,
                {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                        Authorization: `Bearer ${token}`,
                    },
                    body: JSON.stringify({
                        firebaseUid: user?.uid,
                    }),
                }
            );

            if (!stateResponse.ok) {
                throw new Error('Failed to save OAuth state');
            }

            const { state } = await stateResponse.json();

            const redirectUri = `${appConfig.platformBaseUrl}/verify/microsoft/callback`;

            const authUrl = new URL(
                'https://login.microsoftonline.com/organizations/oauth2/v2.0/authorize'
            );

            authUrl.searchParams.set('client_id', appConfig.microsoftClientId);
            authUrl.searchParams.set('response_type', 'code');
            authUrl.searchParams.set('redirect_uri', redirectUri);
            authUrl.searchParams.set('scope', 'openid email');
            authUrl.searchParams.set('response_mode', 'query');
            authUrl.searchParams.set('state', state);

            window.location.href = authUrl.toString();
        } catch (err: unknown) {
            console.error('Error initiating Microsoft auth:', err);
            setError(
                'Could not start Microsoft verification. Please try again or use another method.'
            );
            setIsLoading(false);
        }
    };

    /**
     * Validate Vanderbilt email local part.
     */
    const validateEmail = (emailValue: string): boolean => {
        setEmailError(null);

        if (!emailValue) {
            setEmailError('Please enter your Vanderbilt email username.');
            return false;
        }

        if (!emailValue.includes('.')) {
            setEmailError(
                'Enter your full Vanderbilt username including the dot (e.g. first.last).'
            );
            return false;
        }

        const validEmailPattern = /^[a-zA-Z0-9._-]+$/;
        if (!validEmailPattern.test(emailValue)) {
            setEmailError(
                'Enter only the part before @vanderbilt.edu using letters, numbers, or dots.'
            );
            return false;
        }

        if (emailValue.startsWith('.') || emailValue.endsWith('.')) {
            setEmailError('Username cannot start or end with a dot.');
            return false;
        }

        return true;
    };

    /**
     * Handle email submission.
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
                        'Failed to send verification email. Please try again.',
                }));

                if (response.status === 403) {
                    setError(
                        'This account is not eligible for email verification right now. Reach out on Discord for help.'
                    );
                    setIsLoading(false);
                    return;
                }

                throw new Error(
                    errorData.message || 'Failed to send verification email'
                );
            }

            setStep('pin');
            setCountdown(30);
            setCanResend(false);
        } catch (err: unknown) {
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
     * Handle PIN input change.
     */
    const handlePinChange = (index: number, value: string) => {
        if (value && !/^\d$/.test(value)) {
            return;
        }

        const newPin = [...pin];
        newPin[index] = value;
        setPin(newPin);

        if (value && index < 4) {
            pinRefs.current[index + 1]?.focus();
        }
    };

    /**
     * Handle PIN input keydown.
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
     * Handle paste across PIN inputs.
     */
    const handlePinPaste = (e: React.ClipboardEvent<HTMLInputElement>) => {
        e.preventDefault();
        const pastedData = e.clipboardData.getData('text').trim();
        const digits = pastedData.replace(/\D/g, '').slice(0, 5);

        if (digits.length > 0) {
            const newPin = [...pin];
            for (let i = 0; i < 5; i++) {
                newPin[i] = digits[i] || '';
            }
            setPin(newPin);

            const lastFilledIndex = Math.min(digits.length - 1, 4);
            pinRefs.current[lastFilledIndex]?.focus();
        }
    };

    /**
     * Handle PIN submission.
     */
    const handlePinSubmit = async (e: React.FormEvent) => {
        e.preventDefault();

        const pinValue = pin.join('');
        if (pinValue.length !== 5) {
            setError('Please enter all 5 digits.');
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

                if (response.status === 403) {
                    setError(
                        'Verification could not be completed for this account. Reach out on Discord for assistance.'
                    );
                    setPin(['', '', '', '', '']);
                    setIsLoading(false);
                    return;
                }

                throw new Error(errorData.error || 'Failed to verify PIN');
            }

            await refreshToken();

            if (user) {
                await user.getIdToken(true);
            }

            router.push('/');
        } catch (err: unknown) {
            const errorMessage =
                err instanceof Error ? err.message : 'Failed to verify PIN';

            if (errorMessage.includes('Too many failed attempts')) {
                setError('Too many failed attempts. Please contact support.');
                setPin(['', '', '', '', '']);
                pinRefs.current[0]?.focus();
            } else {
                setError('Invalid or expired PIN. Please try again.');
            }
        } finally {
            setIsLoading(false);
        }
    };

    /**
     * Handle resend verification PIN.
     */
    const handleResend = async () => {
        setPin(['', '', '', '', '']);
        setError(null);
        const fakeEvent = {
            preventDefault: () => {},
        } as React.FormEvent;
        await handleEmailSubmit(fakeEvent);
    };

    if (loading) {
        return <LoadingWithFact />;
    }

    if (!user) {
        return null;
    }

    return (
        <div className="flex min-h-screen flex-col items-center justify-center bg-[#faf9f6] px-4 py-12">
            <div className="w-full max-w-[440px]">
                <div className="mb-8 flex justify-center">
                    <Link href="/" aria-label="ReuseVU Home">
                        <BrandLogo size="md" />
                    </Link>
                </div>

                <div className="rounded-2xl border border-[#e7e4dd] bg-white p-7 shadow-[0_10px_30px_rgba(22,21,19,0.05)] sm:p-9">
                    <div className="mb-6">
                        <h1 className="font-display text-2xl font-semibold tracking-[-0.02em] text-[#161513]">
                            Verify your Vanderbilt email
                        </h1>
                        <p className="mt-1.5 text-sm leading-relaxed text-[#57534e]">
                            {step === 'methods'
                                ? 'Choose a quick way to confirm you are a Vanderbilt student.'
                                : step === 'email'
                                  ? 'We will send a 5-digit PIN to your @vanderbilt.edu inbox.'
                                  : `Enter the 5-digit PIN sent to ${email}@vanderbilt.edu.`}
                        </p>
                    </div>

                    {/* Step 1: Method Selection */}
                    {step === 'methods' && (
                        <div className="space-y-3">
                            <div>
                                <button
                                    type="button"
                                    onClick={handleMicrosoftAuth}
                                    disabled={isLoading}
                                    className="flex w-full items-center justify-between gap-3 rounded-xl border border-[#161513] bg-[#161513] px-4 py-3.5 text-sm font-medium text-white transition-colors hover:bg-[#2a2825] disabled:cursor-not-allowed disabled:opacity-50"
                                >
                                    <span className="flex items-center gap-3">
                                        <svg
                                            className="h-4 w-4 shrink-0"
                                            viewBox="0 0 23 23"
                                            fill="none"
                                            aria-hidden="true"
                                        >
                                            <rect
                                                width="10.97"
                                                height="10.97"
                                                fill="#F25022"
                                            />
                                            <rect
                                                x="12.03"
                                                width="10.97"
                                                height="10.97"
                                                fill="#7FBA00"
                                            />
                                            <rect
                                                y="12.03"
                                                width="10.97"
                                                height="10.97"
                                                fill="#00A4EF"
                                            />
                                            <rect
                                                x="12.03"
                                                y="12.03"
                                                width="10.97"
                                                height="10.97"
                                                fill="#FFB900"
                                            />
                                        </svg>
                                        <span>Continue with Microsoft</span>
                                    </span>
                                    <span className="rounded-full bg-[#cfae70] px-2 py-0.5 text-[11px] font-semibold text-[#161513]">
                                        Fastest
                                    </span>
                                </button>
                                <p className="mt-1.5 pl-1 text-xs text-[#8a847c]">
                                    Instant verification via your Vanderbilt
                                    Microsoft account.
                                </p>
                            </div>

                            <div className="flex items-center gap-3 py-2">
                                <div className="h-px flex-1 bg-[#e7e4dd]" />
                                <span className="text-xs text-[#8a847c]">
                                    or
                                </span>
                                <div className="h-px flex-1 bg-[#e7e4dd]" />
                            </div>

                            <button
                                type="button"
                                onClick={() => {
                                    setError(null);
                                    setStep('email');
                                }}
                                disabled={isLoading}
                                className="flex w-full items-center justify-center gap-2.5 rounded-xl border border-[#d4cfc4] bg-white px-4 py-3 text-sm font-medium text-[#161513] transition-colors hover:bg-[#faf9f6] disabled:cursor-not-allowed disabled:opacity-50"
                            >
                                <Mail className="h-4 w-4 text-[#967028]" />
                                <span>Verify with email PIN</span>
                            </button>

                            <a
                                href={appConfig.discordInviteLink}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="flex w-full items-center justify-center gap-2.5 rounded-xl border border-[#e7e4dd] bg-[#faf9f6] px-4 py-3 text-sm font-medium text-[#57534e] transition-colors hover:border-[#d4cfc4] hover:text-[#161513]"
                            >
                                <svg
                                    className="h-4 w-4 shrink-0"
                                    fill="currentColor"
                                    viewBox="0 0 24 24"
                                    aria-hidden="true"
                                >
                                    <path d="M20.317 4.37a19.791 19.791 0 0 0-4.885-1.515.074.074 0 0 0-.079.037c-.21.375-.444.864-.608 1.25a18.27 18.27 0 0 0-5.487 0 12.64 12.64 0 0 0-.617-1.25.077.077 0 0 0-.079-.037A19.736 19.736 0 0 0 3.677 4.37a.07.07 0 0 0-.032.027C.533 9.046-.32 13.58.099 18.057a.082.082 0 0 0 .031.057 19.9 19.9 0 0 0 5.993 3.03.078.078 0 0 0 .084-.028c.462-.63.874-1.295 1.226-1.994a.076.076 0 0 0-.041-.106 13.107 13.107 0 0 1-1.872-.892.077.077 0 0 1-.008-.128 10.2 10.2 0 0 0 .372-.292.074.074 0 0 1 .077-.01c3.928 1.793 8.18 1.793 12.062 0a.074.074 0 0 1 .078.01c.12.098.246.198.373.292a.077.077 0 0 1-.006.127 12.299 12.299 0 0 1-1.873.892.077.077 0 0 0-.041.107c.36.698.772 1.362 1.225 1.993a.076.076 0 0 0 .084.028 19.839 19.839 0 0 0 6.002-3.03.077.077 0 0 0 .032-.054c.5-5.177-.838-9.674-3.549-13.66a.061.061 0 0 0-.031-.03zM8.02 15.33c-1.183 0-2.157-1.085-2.157-2.419 0-1.333.956-2.419 2.157-2.419 1.21 0 2.176 1.096 2.157 2.42 0 1.333-.956 2.418-2.157 2.418zm7.975 0c-1.183 0-2.157-1.085-2.157-2.419 0-1.333.955-2.419 2.157-2.419 1.21 0 2.176 1.096 2.157 2.42 0 1.333-.946 2.418-2.157 2.418z" />
                                </svg>
                                <span>Manual Discord verification</span>
                            </a>

                            {error && (
                                <div className="rounded-xl border border-[#fecdca] bg-[#fef3f2] px-4 py-3 text-sm text-[#b42318]">
                                    {error}
                                </div>
                            )}
                        </div>
                    )}

                    {/* Step 2: Email Input */}
                    {step === 'email' && (
                        <form
                            onSubmit={handleEmailSubmit}
                            className="space-y-5"
                        >
                            <div>
                                <label
                                    htmlFor="email"
                                    className="mb-1.5 block text-sm font-medium text-[#161513]"
                                >
                                    Vanderbilt email
                                </label>
                                <div className="flex items-center overflow-hidden rounded-xl border border-[#d4cfc4] bg-white focus-within:border-[#967028] focus-within:ring-2 focus-within:ring-[#cfae70]/25">
                                    <input
                                        id="email"
                                        type="text"
                                        value={email}
                                        onChange={(e) => {
                                            setEmail(e.target.value);
                                            setEmailError(null);
                                        }}
                                        placeholder="first.last"
                                        className="min-w-0 flex-1 bg-transparent px-3.5 py-2.5 text-sm text-[#161513] placeholder:text-[#8a847c] focus:outline-none"
                                        disabled={isLoading}
                                    />
                                    <span className="shrink-0 border-l border-[#e7e4dd] bg-[#faf9f6] px-3 py-2.5 text-sm text-[#57534e]">
                                        @vanderbilt.edu
                                    </span>
                                </div>
                                {emailError && (
                                    <p className="mt-1.5 text-xs text-[#b42318]">
                                        {emailError}
                                    </p>
                                )}
                            </div>

                            {error && (
                                <div className="rounded-xl border border-[#fecdca] bg-[#fef3f2] px-4 py-3 text-sm text-[#b42318]">
                                    {error}
                                </div>
                            )}

                            <button
                                type="submit"
                                disabled={isLoading || !email}
                                className="w-full rounded-xl bg-[#161513] py-3 text-sm font-medium text-white transition-colors hover:bg-[#2a2825] disabled:cursor-not-allowed disabled:opacity-40"
                            >
                                {isLoading
                                    ? 'Sending PIN...'
                                    : 'Send verification PIN'}
                            </button>

                            <button
                                type="button"
                                onClick={() => {
                                    setStep('methods');
                                    setEmail('');
                                    setEmailError(null);
                                    setError(null);
                                }}
                                className="inline-flex w-full items-center justify-center gap-1.5 text-sm text-[#57534e] hover:text-[#161513]"
                            >
                                <ArrowLeft className="h-3.5 w-3.5" />
                                Back to verification methods
                            </button>
                        </form>
                    )}

                    {/* Step 3: PIN Entry */}
                    {step === 'pin' && (
                        <form onSubmit={handlePinSubmit} className="space-y-5">
                            <div className="rounded-xl border border-[#e7e4dd] bg-[#faf9f6] px-4 py-3 text-xs leading-relaxed text-[#57534e]">
                                <span className="font-semibold text-[#161513]">
                                    Don&apos;t see the email?
                                </span>{' '}
                                Check your spam folder or{' '}
                                <a
                                    href="https://security.microsoft.com/quarantine"
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="font-medium text-[#967028] underline underline-offset-2 hover:text-[#161513]"
                                >
                                    Vandy Microsoft Quarantine
                                </a>
                                .
                            </div>

                            <div className="flex justify-center gap-2.5">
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
                                        className="h-13 w-12 rounded-xl border border-[#d4cfc4] bg-white text-center font-display text-xl font-semibold text-[#161513] focus:border-[#967028] focus:outline-none focus:ring-2 focus:ring-[#cfae70]/25"
                                        disabled={isLoading}
                                    />
                                ))}
                            </div>

                            {error && (
                                <div className="rounded-xl border border-[#fecdca] bg-[#fef3f2] px-4 py-3 text-sm text-[#b42318]">
                                    {error}
                                </div>
                            )}

                            <button
                                type="submit"
                                disabled={
                                    isLoading || pin.join('').length !== 5
                                }
                                className="w-full rounded-xl bg-[#161513] py-3 text-sm font-medium text-white transition-colors hover:bg-[#2a2825] disabled:cursor-not-allowed disabled:opacity-40"
                            >
                                {isLoading ? 'Verifying...' : 'Confirm PIN'}
                            </button>

                            <div className="flex items-center justify-between text-xs text-[#57534e]">
                                <button
                                    type="button"
                                    onClick={() => {
                                        setStep('email');
                                        setPin(['', '', '', '', '']);
                                        setError(null);
                                    }}
                                    className="hover:text-[#161513]"
                                >
                                    Change email
                                </button>
                                {countdown > 0 ? (
                                    <span className="tabular-nums text-[#8a847c]">
                                        Resend in {countdown}s
                                    </span>
                                ) : (
                                    <button
                                        type="button"
                                        onClick={handleResend}
                                        disabled={!canResend || isLoading}
                                        className="font-medium text-[#967028] hover:text-[#161513] disabled:opacity-40"
                                    >
                                        Resend PIN
                                    </button>
                                )}
                            </div>
                        </form>
                    )}

                    {/* Footer utility actions */}
                    <div className="mt-7 flex items-center justify-between border-t border-[#e7e4dd] pt-4 text-xs text-[#8a847c]">
                        <button
                            type="button"
                            onClick={() => (window.location.href = '/')}
                            className="hover:text-[#161513]"
                        >
                            Already verified? Refresh
                        </button>
                        <button
                            type="button"
                            onClick={() => signOut()}
                            className="hover:text-[#161513]"
                        >
                            Sign out
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
}
