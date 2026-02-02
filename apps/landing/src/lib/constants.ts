import {
    Smartphone,
    Armchair,
    Shirt,
    BookOpen,
    Microwave,
    Dumbbell,
    Music,
    Wrench,
    Baby,
    Gamepad2,
    Car,
    Package,
    type LucideIcon,
} from 'lucide-react';
import { appConfig } from './config';

/**
 * Category definition for the ReuseVU marketplace
 */
export interface Category {
    label: string;
    slug: string;
    icon: LucideIcon;
    description: string;
    tint: string; // Tailwind background color class
}

/**
 * All marketplace categories
 * Matches the productCategory enum from the backend
 */
export const CATEGORIES: Category[] = [
    {
        label: 'Electronics',
        slug: 'electronics',
        icon: Smartphone,
        description: 'Phones, laptops, tablets, and tech accessories',
        tint: 'bg-blue-50',
    },
    {
        label: 'Furniture',
        slug: 'furniture',
        icon: Armchair,
        description: 'Beds, desks, chairs, and dorm essentials',
        tint: 'bg-amber-50',
    },
    {
        label: 'Clothing',
        slug: 'clothing',
        icon: Shirt,
        description: 'Apparel, shoes, and fashion accessories',
        tint: 'bg-pink-50',
    },
    {
        label: 'Textbooks',
        slug: 'textbooks',
        icon: BookOpen,
        description: 'Course materials and academic books',
        tint: 'bg-green-50',
    },
    {
        label: 'Appliances',
        slug: 'appliances',
        icon: Microwave,
        description: 'Microwaves, mini fridges, and kitchen gear',
        tint: 'bg-gray-50',
    },
    {
        label: 'Sports Equipment',
        slug: 'sports-equipment',
        icon: Dumbbell,
        description: 'Fitness gear, bikes, and sporting goods',
        tint: 'bg-red-50',
    },
    {
        label: 'Musical Instruments',
        slug: 'musical-instruments',
        icon: Music,
        description: 'Guitars, keyboards, and audio equipment',
        tint: 'bg-purple-50',
    },
    {
        label: 'Tools',
        slug: 'tools',
        icon: Wrench,
        description: 'Hand tools, power tools, and hardware',
        tint: 'bg-orange-50',
    },
    {
        label: 'Toys',
        slug: 'toys',
        icon: Baby,
        description: 'Games, puzzles, and collectibles',
        tint: 'bg-yellow-50',
    },
    {
        label: 'Games',
        slug: 'games',
        icon: Gamepad2,
        description: 'Video games, consoles, and board games',
        tint: 'bg-indigo-50',
    },
    {
        label: 'Vehicles',
        slug: 'vehicles',
        icon: Car,
        description: 'Bikes, scooters, and transportation',
        tint: 'bg-cyan-50',
    },
    {
        label: 'Other',
        slug: 'other',
        icon: Package,
        description: 'Everything else you can imagine',
        tint: 'bg-slate-50',
    },
];

/**
 * Primary categories shown in the hero section
 */
export const PRIMARY_CATEGORIES = CATEGORIES.slice(0, 5);

/**
 * Secondary categories shown below the primary ones
 */
export const SECONDARY_CATEGORIES = CATEGORIES.slice(5);

/**
 * Base URL for the main app (listings feed)
 */
// export const APP_BASE_URL = 'https://app.reusevu.com';
export const APP_BASE_URL = appConfig.platformBaseUrl;

/**
 * Generate a category URL for the main app with query parameter
 */
export function getCategoryUrl(slug: string): string {
    return `${APP_BASE_URL}?category=${slug}`;
}
