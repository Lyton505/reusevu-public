'use client';

import { useEffect, useState } from 'react';
import { getRandomFunFact, type FunFact } from '@/lib/constants';
import { BrandLogo } from '@/components/BrandLogo';

/**
 * Calm branded loading screen with a Vanderbilt fun fact.
 */
export function LoadingWithFact() {
    const [funFact, setFunFact] = useState<FunFact | null>(null);

    useEffect(() => {
        setFunFact(getRandomFunFact());
    }, []);

    return (
        <div className="flex min-h-screen items-center justify-center bg-[#faf9f6] p-6">
            <div className="w-full max-w-md text-center">
                <div className="flex justify-center">
                    <BrandLogo size="md" />
                </div>

                <div className="mt-8 flex justify-center">
                    <div
                        className="h-8 w-8 animate-spin rounded-full border-2 border-[#e7e4dd] border-t-[#967028]"
                        role="status"
                        aria-label="Loading"
                    />
                </div>

                {funFact && (
                    <div className="mt-8 rounded-2xl border border-[#e7e4dd] bg-white px-5 py-4 text-left">
                        <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#967028]">
                            Campus note
                        </p>
                        <p className="mt-1.5 text-sm leading-relaxed text-[#57534e]">
                            {funFact.fact}
                        </p>
                        {funFact.source && (
                            <a
                                href={funFact.source}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="mt-2 inline-block text-xs text-[#8a847c] underline underline-offset-2 hover:text-[#161513]"
                            >
                                Source
                            </a>
                        )}
                    </div>
                )}
            </div>
        </div>
    );
}
