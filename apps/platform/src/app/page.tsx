'use client';

import { useAuth } from '@/context/AuthContext';
import { Navbar } from '@/components/Navbar';
import { ProtectedRoute } from '@/components/ProtectedRoute';
import { CategorySelector } from '@/components/CategorySelector';
import { SelectedFilters } from '@/components/SelectedFilters';
import { useSearchParams, useRouter } from 'next/navigation';
import { Suspense } from 'react';
import type { ProductCategorySlug } from '@/lib/constants/categories';

/**
 * Home page content with category filtering
 * Manages category state via URL search params
 */
function HomeContent() {
    const { user, signOut } = useAuth();
    const router = useRouter();
    const searchParams = useSearchParams();

    // Get category from URL or default to "all"
    const selectedCategory =
        (searchParams.get('category') as ProductCategorySlug) || 'all';

    /**
     * Handle category change and update URL
     * @param category - Selected category slug
     */
    const handleCategoryChange = (category: ProductCategorySlug) => {
        const params = new URLSearchParams(searchParams.toString());
        if (category === 'all') {
            params.delete('category');
        } else {
            params.set('category', category);
        }
        router.push(`?${params.toString()}`, { scroll: false });
    };

    /**
     * Remove category filter (reset to "all")
     */
    const handleRemoveCategory = () => {
        handleCategoryChange('all');
    };

    return (
        <ProtectedRoute>
            <div className="min-h-screen bg-[#fafafa]">
                <Navbar />
                <CategorySelector
                    selectedCategory={selectedCategory}
                    onCategoryChange={handleCategoryChange}
                />
                <SelectedFilters
                    selectedCategory={selectedCategory}
                    onRemoveCategory={handleRemoveCategory}
                />
                <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
                    <div className="bg-white rounded-lg shadow-md p-8">
                        <h1 className="text-3xl font-bold mb-4">
                            Welcome to ReuseVU!
                        </h1>
                        <p className="text-gray-600 mb-4">
                            You're signed in as:{' '}
                            <span className="font-semibold">{user?.email}</span>
                        </p>
                        <p className="text-sm text-gray-500 mb-4">
                            Selected category:{' '}
                            <span className="font-semibold">
                                {selectedCategory}
                            </span>
                        </p>
                        <button
                            onClick={signOut}
                            className="px-6 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 transition-colors"
                        >
                            Sign Out
                        </button>
                    </div>
                </main>
            </div>
        </ProtectedRoute>
    );
}

/**
 * Home page with Suspense boundary for search params
 */
export default function Home() {
    return (
        <Suspense fallback={<div>Loading...</div>}>
            <HomeContent />
        </Suspense>
    );
}
