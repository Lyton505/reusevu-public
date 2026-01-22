import { CATEGORIES } from '@/lib/constants';
import { CategoryCard } from './CategoryCard';

/**
 * Full category grid - all 12 categories with descriptions
 * Responsive grid layout
 */
export function CategoryGrid() {
    return (
        <section className="py-16 bg-gray-50">
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
                <div className="text-center mb-12">
                    <h2 className="text-3xl font-bold mb-3">
                        Browse categories
                    </h2>
                    <p className="text-gray-600">Find exactly what you need</p>
                </div>

                <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4 md:gap-6">
                    {CATEGORIES.map((category) => (
                        <CategoryCard key={category.slug} category={category} />
                    ))}
                </div>
            </div>
        </section>
    );
}
