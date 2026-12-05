'use client';

import { X } from 'lucide-react';
import {
    getCategoryBySlug,
    type ProductCategorySlug,
} from '@/lib/constants/categories';

export interface Filter {
    type: 'category' | 'price' | 'condition';
    value: string;
    label: string;
}

interface SelectedFiltersProps {
    selectedCategory: ProductCategorySlug;
    onRemoveCategory: () => void;
    additionalFilters?: Filter[];
    onRemoveFilter?: (filter: Filter) => void;
}

/**
 * Displays active filters as removable pills.
 * Returns null when no non-default filter is active so vertical space is never wasted.
 */
export function SelectedFilters({
    selectedCategory,
    onRemoveCategory,
    additionalFilters = [],
    onRemoveFilter,
}: SelectedFiltersProps) {
    const hasCategoryFilter = selectedCategory !== 'all';
    const hasAdditionalFilters = additionalFilters.length > 0;

    if (!hasCategoryFilter && !hasAdditionalFilters) {
        return null;
    }

    const category = hasCategoryFilter
        ? getCategoryBySlug(selectedCategory)
        : null;
    const Icon = category?.icon;

    return (
        <div className="border-b border-[#e7e4dd] bg-[#faf9f6]">
            <div className="mx-auto max-w-7xl px-4 py-2.5 sm:px-6 lg:px-8">
                <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs font-medium text-[#8a847c]">
                        Active filters:
                    </span>

                    {category && Icon && (
                        <span className="inline-flex items-center gap-1.5 rounded-full border border-[#e8d7b4] bg-[#fbf6ea] px-3 py-1 text-xs font-medium text-[#161513]">
                            <Icon className="h-3.5 w-3.5 text-[#967028]" />
                            {category.label}
                            <button
                                type="button"
                                onClick={onRemoveCategory}
                                className="ml-0.5 rounded-full p-0.5 text-[#57534e] transition-colors hover:bg-[#e8d7b4]/60 hover:text-[#161513]"
                                aria-label={`Remove ${category.label} category filter`}
                            >
                                <X className="h-3 w-3" />
                            </button>
                        </span>
                    )}

                    {hasAdditionalFilters &&
                        additionalFilters.map((filter, index) => (
                            <span
                                key={`${filter.type}-${filter.value}-${index}`}
                                className="inline-flex items-center gap-1.5 rounded-full border border-[#e8d7b4] bg-[#fbf6ea] px-3 py-1 text-xs font-medium text-[#161513]"
                            >
                                {filter.label}
                                {onRemoveFilter && (
                                    <button
                                        type="button"
                                        onClick={() => onRemoveFilter(filter)}
                                        className="ml-0.5 rounded-full p-0.5 text-[#57534e] transition-colors hover:bg-[#e8d7b4]/60 hover:text-[#161513]"
                                        aria-label={`Remove ${filter.label} filter`}
                                    >
                                        <X className="h-3 w-3" />
                                    </button>
                                )}
                            </span>
                        ))}
                </div>
            </div>
        </div>
    );
}
