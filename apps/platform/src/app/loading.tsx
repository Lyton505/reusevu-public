import { Navbar } from '@/components/Navbar';

/**
 * Loading UI for home page
 */
export default function Loading() {
    return (
        <div className="min-h-screen bg-[#fafafa]">
            <Navbar />

            {/* Category Selector Skeleton */}
            <div className="border-b border-gray-200 bg-white">
                <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
                    <div className="flex gap-4 overflow-x-auto py-4 scrollbar-hide">
                        {[...Array(8)].map((_, i) => (
                            <div
                                key={i}
                                className="h-10 w-24 bg-gray-200 rounded-full animate-pulse shrink-0"
                            />
                        ))}
                    </div>
                </div>
            </div>

            {/* Main Content */}
            <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
                {/* Header Skeleton */}
                <div className="flex items-center justify-between mb-6">
                    <div>
                        <div className="h-8 w-48 bg-gray-200 rounded animate-pulse mb-2" />
                        <div className="h-4 w-32 bg-gray-200 rounded animate-pulse" />
                    </div>
                    <div className="h-10 w-40 bg-gray-200 rounded animate-pulse" />
                </div>

                {/* Listings Grid Skeleton */}
                <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4 md:gap-6">
                    {[...Array(16)].map((_, i) => (
                        <div
                            key={i}
                            className="bg-white rounded-lg border border-gray-200 overflow-hidden"
                        >
                            {/* Image skeleton */}
                            <div className="aspect-square bg-gray-200 animate-pulse" />

                            {/* Content skeleton */}
                            <div className="p-3 space-y-2">
                                <div className="h-4 bg-gray-200 rounded animate-pulse" />
                                <div className="h-4 w-2/3 bg-gray-200 rounded animate-pulse" />
                                <div className="h-5 w-1/3 bg-gray-200 rounded animate-pulse mt-3" />
                            </div>
                        </div>
                    ))}
                </div>
            </main>
        </div>
    );
}
