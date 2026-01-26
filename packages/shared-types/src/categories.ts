/**
 * Valid category slugs for marketplace listings
 */
export type CategorySlug =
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
 * Category definition
 */
export interface Category {
    /** Category display label */
    label: string;

    /** URL-safe category identifier */
    slug: CategorySlug;

    /** Icon name (Lucide icons) */
    icon: string;

    /** Category description */
    description: string;

    /** Theme color for category */
    tint: string;
}
