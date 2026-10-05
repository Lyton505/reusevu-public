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

/**
 * Generates a platform search URL for a free-text query.
 *
 * @param {string} query - The text the visitor typed into the search bar.
 * @returns {string} The platform search results URL.
 */
export function getSearchUrl(query: string): string {
    return `${APP_BASE_URL}/search?q=${encodeURIComponent(query)}`;
}

/**
 * Destinations on the platform that the landing page links to
 */
export const PLATFORM_LINKS = {
    marketplace: APP_BASE_URL,
    housing: `${APP_BASE_URL}/?view=housing`,
    lostFound: `${APP_BASE_URL}/?view=lost-found`,
    sell: `${APP_BASE_URL}/add-listing`,
    verify: `${APP_BASE_URL}/verify`,
    terms: `${APP_BASE_URL}/terms`,
    privacy: `${APP_BASE_URL}/privacy`,
};

/**
 * Photo-led category card shown in the "Shop by category" section
 */
export interface CategoryFeature {
    slug: string;
    label: string;
    note: string; // Handwritten sticky note copy
    image: string;
    alt: string;
    tint: string; // Tailwind classes for the card and sticky note colors
    noteTint: string;
}

/**
 * Categories featured with photos on the landing page
 */
export const FEATURED_CATEGORIES: CategoryFeature[] = [
    {
        slug: 'furniture',
        label: 'Furniture',
        note: 'Make it yours',
        image: '/landing/cat-furniture.jpg',
        alt: 'Yellow armchair beside a floor lamp',
        tint: 'bg-[#f6d7b8]',
        noteTint: 'bg-[#ff8a4c] text-white',
    },
    {
        slug: 'clothing',
        label: 'Clothing',
        note: 'Closet refresh',
        image: '/landing/cat-clothing.jpg',
        alt: 'Rack of colorful t-shirts',
        tint: 'bg-[#f9d3e0]',
        noteTint: 'bg-white text-gray-900',
    },
    {
        slug: 'electronics',
        label: 'Electronics',
        note: 'Plug in for less',
        image: '/landing/cat-electronics.jpg',
        alt: 'Black headphones on a yellow background',
        tint: 'bg-[#ffe27a]',
        noteTint: 'bg-gray-900 text-[#ffe27a]',
    },
    {
        slug: 'textbooks',
        label: 'Textbooks',
        note: 'Ace it, spend less',
        image: '/landing/cat-textbooks.jpg',
        alt: 'Open book next to a latte and glasses',
        tint: 'bg-[#cfe8d5]',
        noteTint: 'bg-[#2f7d4f] text-white',
    },
    {
        slug: 'vehicles',
        label: 'Bikes',
        note: 'Beat the walk',
        image: '/landing/cat-bikes.jpg',
        alt: 'Road bike against a dark wall',
        tint: 'bg-[#cde3f7]',
        noteTint: 'bg-white text-gray-900',
    },
    {
        slug: 'games',
        label: 'Games',
        note: 'Game night',
        image: '/landing/cat-games.jpg',
        alt: 'Arcade cabinets glowing under neon lights',
        tint: 'bg-[#ddd3f7]',
        noteTint: 'bg-[#d9f75c] text-gray-900',
    },
];
