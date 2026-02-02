'use client';

import Image from 'next/image';
import { appConfig } from '@/lib/config';

/**
 * Add Listing page - Coming Soon
 * Displays coming soon message with Discord link for feedback
 */
export default function AddListingPage() {
    return (
        <div className="min-h-screen bg-gradient-to-br from-blue-50 via-purple-50 to-pink-50 flex items-center justify-center p-4">
            <div className="bg-white rounded-2xl shadow-xl p-8 max-w-lg w-full">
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
                <h1 className="text-2xl font-bold text-center mb-4">
                    Add Listing
                </h1>

                {/* Coming Soon Message */}
                <div className="bg-blue-50 border border-blue-200 rounded-lg p-6 mb-6">
                    <p className="text-gray-700 text-center mb-4">
                        This feature will be added soon. If you want to provide
                        input on how it should work, suggest here on{' '}
                        <a
                            href={appConfig.discordInviteLink}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-blue-600 hover:text-blue-700 underline font-medium"
                        >
                            Discord (Reuse Web)
                        </a>
                    </p>
                </div>

                {/* Back to Home */}
                <a
                    href="/"
                    className="block w-full text-center bg-[#a07a2f] text-white py-3 rounded-lg font-medium hover:bg-[#8c6e28] transition-colors"
                >
                    Back to Home
                </a>
            </div>
        </div>
    );
}
