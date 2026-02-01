'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { SearchX, Home, ArrowLeft } from 'lucide-react';

export default function NotFound() {
    const router = useRouter();

    return (
        <div className="min-h-screen bg-[#fafafa] pt-16">
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
                <div className="flex flex-col items-center justify-center text-center">
                    <div className="w-24 h-24 bg-gray-100 rounded-full flex items-center justify-center mb-8">
                        <SearchX className="w-12 h-12 text-gray-400" />
                    </div>

                    <h1 className="text-3xl md:text-4xl font-bold text-gray-900 mb-4">
                        No Listings Found
                    </h1>

                    <p className="text-gray-600 mb-8 max-w-md">
                        We couldn&apos;t find what you&apos;re looking for. The
                        listing may have been removed or the URL might be
                        incorrect.
                    </p>

                    <div className="flex flex-col sm:flex-row gap-4">
                        <button
                            onClick={() => router.back()}
                            className="inline-flex items-center justify-center gap-2 px-6 py-3 bg-white border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 transition-colors"
                        >
                            <ArrowLeft className="w-5 h-5" />
                            Go Back
                        </button>

                        <Link
                            href="/"
                            className="inline-flex items-center justify-center gap-2 px-6 py-3 bg-[#b68c3d] text-white rounded-lg hover:bg-[#a07a2f] transition-colors"
                        >
                            <Home className="w-5 h-5" />
                            Browse Listings
                        </Link>
                    </div>
                </div>
            </div>
        </div>
    );
}
