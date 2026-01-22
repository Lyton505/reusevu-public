import { PRIMARY_CATEGORIES } from '@/lib/constants';
import { CategoryCard } from './CategoryCard';

/**
 * Category strip - quick category navigation below navbar
 * Shows primary categories in a horizontal scrollable row
 */
export function CategoryStrip() {
    return (
        <section className="hidden sm:block border-b border-gray-200 bg-white">
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
                <div className="flex gap-4 overflow-x-auto scrollbar-hide justify-center">
                    {PRIMARY_CATEGORIES.map((category) => (
                        <div key={category.slug} className="shrink-0 w-32">
                            <CategoryCard category={category} compact />
                        </div>
                    ))}
                </div>
            </div>
        </section>
    );
}
