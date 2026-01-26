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
 * Displays active filters as removable chips
 * Shows selected category and any additional filters (price, condition, etc.)
 * Designed to expand with future filter types
 */
export function SelectedFilters({
    selectedCategory,
    onRemoveCategory,
    additionalFilters = [],
    onRemoveFilter,
}: SelectedFiltersProps) {
    const category = getCategoryBySlug(selectedCategory);

    if (!category) {
        return null;
    }

    const Icon = category.icon;
    const hasFilters = additionalFilters.length > 0;

    return (
        <div className="bg-gray-50 border-b border-gray-200">
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-3">
                <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-sm text-gray-600 font-medium">
                        Filters:
                    </span>

                    {/* Category filter chip */}
                    <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-md bg-[#CFAE70]/30 text-gray-900 border border-[#CFAE70]/50 text-sm">
                        <Icon className="h-4 w-4" />
                        <span className="font-medium">
                            Category: {category.label}
                        </span>
                        <button
                            onClick={onRemoveCategory}
                            className="ml-1 hover:bg-[#CFAE70]/50 rounded-full p-0.5 transition-colors"
                            aria-label={`Remove ${category.label} category filter`}
                        >
                            <X className="h-3.5 w-3.5" />
                        </button>
                    </div>

                    {/* Additional filters (future: price, condition, etc.) */}
                    {hasFilters &&
                        additionalFilters.map((filter, index) => (
                            <div
                                key={`${filter.type}-${filter.value}-${index}`}
                                className="inline-flex items-center gap-2 px-3 py-1.5 rounded-md bg-[#CFAE70]/30 text-gray-900 border border-[#CFAE70]/50 text-sm"
                            >
                                <span className="font-medium">
                                    {filter.label}
                                </span>
                                {onRemoveFilter && (
                                    <button
                                        onClick={() => onRemoveFilter(filter)}
                                        className="ml-1 hover:bg-[#CFAE70]/50 rounded-full p-0.5 transition-colors"
                                        aria-label={`Remove ${filter.label} filter`}
                                    >
                                        <X className="h-3.5 w-3.5" />
                                    </button>
                                )}
                            </div>
                        ))}
                </div>
            </div>
        </div>
    );
}
