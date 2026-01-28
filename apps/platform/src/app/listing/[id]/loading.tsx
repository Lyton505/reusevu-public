/**
 * Loading UI for listing detail page
 */
export default function Loading() {
    return (
        <div className="min-h-screen bg-gray-50">
            {/* Header Skeleton */}
            <div className="bg-white border-b border-gray-200 sticky top-0 z-40">
                <div className="max-w-7xl mx-auto px-4 py-4 flex items-center gap-4">
                    <div className="w-10 h-10 bg-gray-200 rounded-lg animate-pulse" />
                    <div className="h-6 w-48 bg-gray-200 rounded animate-pulse" />
                </div>
            </div>

            {/* Main Content Skeleton */}
            <div className="max-w-7xl mx-auto px-4 py-8">
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
                    {/* Image Skeleton */}
                    <div className="bg-white rounded-lg overflow-hidden">
                        <div className="aspect-square bg-gray-200 animate-pulse" />
                    </div>

                    {/* Details Skeleton */}
                    <div className="space-y-6">
                        {/* Price and Title */}
                        <div className="bg-white rounded-lg p-6">
                            <div className="h-10 w-32 bg-gray-200 rounded animate-pulse mb-4" />
                            <div className="h-8 w-full bg-gray-200 rounded animate-pulse" />
                        </div>

                        {/* Metadata */}
                        <div className="bg-white rounded-lg p-6 space-y-4">
                            <div className="h-6 w-40 bg-gray-200 rounded animate-pulse" />
                            <div className="h-6 w-32 bg-gray-200 rounded animate-pulse" />
                        </div>

                        {/* Description */}
                        <div className="bg-white rounded-lg p-6 space-y-3">
                            <div className="h-6 w-24 bg-gray-200 rounded animate-pulse" />
                            <div className="h-4 w-full bg-gray-200 rounded animate-pulse" />
                            <div className="h-4 w-full bg-gray-200 rounded animate-pulse" />
                            <div className="h-4 w-2/3 bg-gray-200 rounded animate-pulse" />
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
}
