import type { LucideIcon } from 'lucide-react';
import {
    LayoutGrid,
    Shirt,
    Armchair,
    Monitor,
    BookOpen,
    LampDesk,
    Volleyball,
    Music,
    Wrench,
    Baby,
    Gamepad2,
    Car,
    Ellipsis,
} from 'lucide-react';

/**
 * Product category type - must match backend category types
 */
export type ProductCategorySlug =
    | 'all'
    | 'electronics'
    | 'furniture'
    | 'clothing'
    | 'textbooks'
    | 'appliances'
    | 'sports-equipment'
    | 'musical-instruments'
    | 'tools'
    | 'toys'
    | 'games'
    | 'vehicles'
    | 'other';

/**
 * Category definition with display metadata
 */
export interface Category {
    label: string;
    slug: ProductCategorySlug;
    icon: LucideIcon;
    description: string;
    tint: string;
}

/**
 * All categories including "All" as the first option
 * Used for category selector and filtering
 */
export const ALL_CATEGORIES: Category[] = [
    {
        label: 'All',
        slug: 'all',
        icon: LayoutGrid,
        description: 'View all listings',
        tint: 'bg-gray-50',
    },
    {
        label: 'Electronics',
        slug: 'electronics',
        icon: Monitor,
        description: 'Phones, laptops, gadgets',
        tint: 'bg-blue-50',
    },
    {
        label: 'Furniture',
        slug: 'furniture',
        icon: Armchair,
        description: 'Desks, chairs, storage',
        tint: 'bg-amber-50',
    },
    {
        label: 'Clothing',
        slug: 'clothing',
        icon: Shirt,
        description: 'Clothes, shoes, accessories',
        tint: 'bg-pink-50',
    },
    {
        label: 'Textbooks',
        slug: 'textbooks',
        icon: BookOpen,
        description: 'Course books and materials',
        tint: 'bg-green-50',
    },
    {
        label: 'Appliances',
        slug: 'appliances',
        icon: LampDesk,
        description: 'Kitchen, cleaning, lighting',
        tint: 'bg-gray-50',
    },
    {
        label: 'Sports',
        slug: 'sports-equipment',
        icon: Volleyball,
        description: 'Gym, outdoor, team sports',
        tint: 'bg-red-50',
    },
    {
        label: 'Music',
        slug: 'musical-instruments',
        icon: Music,
        description: 'Instruments and audio gear',
        tint: 'bg-purple-50',
    },
    {
        label: 'Tools',
        slug: 'tools',
        icon: Wrench,
        description: 'Hardware and workshop tools',
        tint: 'bg-orange-50',
    },
    {
        label: 'Toys',
        slug: 'toys',
        icon: Baby,
        description: 'Games and toys for kids',
        tint: 'bg-yellow-50',
    },
    {
        label: 'Games',
        slug: 'games',
        icon: Gamepad2,
        description: 'Video games and consoles',
        tint: 'bg-indigo-50',
    },
    {
        label: 'Vehicles',
        slug: 'vehicles',
        icon: Car,
        description: 'Bikes, scooters, cars',
        tint: 'bg-cyan-50',
    },
    {
        label: 'Misc',
        slug: 'other',
        icon: Ellipsis,
        description: 'Miscellaneous items',
        tint: 'bg-slate-50',
    },
];

/**
 * Get category by slug
 * @param slug - Category slug to find
 * @returns Category object or undefined if not found
 */
export function getCategoryBySlug(
    slug: ProductCategorySlug
): Category | undefined {
    return ALL_CATEGORIES.find((cat) => cat.slug === slug);
}

/**
 * Get product categories (excluding "All")
 * @returns Array of product categories
 */
export function getProductCategories(): Category[] {
    return ALL_CATEGORIES.filter((cat) => cat.slug !== 'all');
}
