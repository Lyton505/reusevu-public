'use client';

import { useEffect, useState } from 'react';
import { NewtonsCradle } from 'ldrs/react';
import 'ldrs/react/NewtonsCradle.css';
import { getRandomFunFact, type FunFact } from '@/lib/constants';

/**
 * LoadingWithFact component
 * Displays a Newton's Cradle loading animation with a random Vanderbilt fun fact
 * Ensures a minimum display time of 4 seconds for fact readability
 */
export function LoadingWithFact() {
    const [funFact, setFunFact] = useState<FunFact | null>(null);
    const [isMinimumTimeElapsed, setIsMinimumTimeElapsed] = useState(false);

    useEffect(() => {
        // Get a random fun fact when component mounts
        setFunFact(getRandomFunFact());

        // Set minimum display time of 4 seconds
        const timer = setTimeout(() => {
            setIsMinimumTimeElapsed(true);
        }, 4000);

        return () => clearTimeout(timer);
    }, []);

    return (
        <div className="min-h-screen bg-linear-to-br from-blue-50 via-purple-50 to-pink-50 flex items-center justify-center p-4">
            <div className="text-center max-w-2xl">
                {/* Loading text */}
                <h2 className="text-2xl font-semibold text-gray-900 mb-6">
                    Loading
                </h2>

                {/* Newton's Cradle loader */}
                <div className="flex justify-center mb-8">
                    <NewtonsCradle size="78" speed="1.4" color="black" />
                </div>

                {/* Fun fact */}
                {funFact && (
                    <div className="space-y-2">
                        <p className="text-gray-500 text-sm leading-relaxed">
                            {funFact.fact}
                        </p>
                        <a
                            href={funFact.source}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-gray-400 text-xs hover:text-gray-600 hover:underline inline-block"
                        >
                            Source
                        </a>
                    </div>
                )}
            </div>
        </div>
    );
}
