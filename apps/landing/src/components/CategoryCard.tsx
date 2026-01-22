import Link from 'next/link';
import type { Category } from '@/lib/constants';
import { getCategoryUrl } from '@/lib/constants';

interface CategoryCardProps {
    category: Category;
    compact?: boolean;
}

/**
 * Category card component
 * Used in both the category strip and full category grid
 */
export function CategoryCard({ category, compact = false }: CategoryCardProps) {
    const Icon = category.icon;

    return (
        <Link
            href={getCategoryUrl(category.slug)}
            className={`
        block rounded-xl border border-gray-200 overflow-hidden
        transition-all duration-200
        hover:shadow-lg hover:border-gray-900 hover:ring-2 hover:ring-accent hover:bg-accent/5
        ${compact ? 'p-2 sm:p-4' : 'p-6'}
        ${category.tint}
      `}
        >
            <div className="flex flex-col items-center text-center gap-2 sm:gap-3">
                <div
                    className={`${compact ? 'hidden sm:block p-2' : 'p-3'} bg-white rounded-full`}
                >
                    <Icon
                        className={compact ? 'h-6 w-6' : 'h-8 w-8'}
                        strokeWidth={1.5}
                    />
                </div>
                <div>
                    <h3
                        className={`font-semibold ${compact ? 'text-xs sm:text-sm hidden sm:block' : 'text-base'}`}
                    >
                        {category.label}
                    </h3>
                    {!compact && (
                        <p className="text-xs text-gray-600 mt-1 line-clamp-2">
                            {category.description}
                        </p>
                    )}
                </div>
            </div>
        </Link>
    );
}
