import Link from 'next/link';
import { Tag } from 'lucide-react';

/**
 * Not found page for listing detail
 * Shown when listing doesn't exist or was deleted
 */
export default function NotFound() {
    return (
        <div className="min-h-screen bg-gray-50 flex items-center justify-center px-4">
            <div className="text-center max-w-md">
                <div className="w-16 h-16 mx-auto mb-4 rounded-full bg-red-100 flex items-center justify-center">
                    <Tag className="w-8 h-8 text-red-600" />
                </div>
                <h1 className="text-2xl font-bold text-gray-900 mb-2">
                    Listing not found
                </h1>
                <p className="text-gray-600 mb-6">
                    The listing you're looking for doesn't exist or has been
                    removed.
                </p>
                <Link
                    href="/"
                    className="inline-block px-6 py-3 bg-gray-900 text-white rounded-lg hover:bg-gray-800 transition-colors font-medium"
                >
                    View All Listings
                </Link>
            </div>
        </div>
    );
}
