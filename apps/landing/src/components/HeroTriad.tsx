import Image from 'next/image';
import Link from 'next/link';
import { getCategoryUrl } from '@/lib/constants';

/**
 * Hero section with three category features
 * Desktop: 3 side-by-side cards
 * Mobile: stacked cards
 * Uses Next/Image fill with object-fit
 *
 * TODO: Add actual hero images to /public/heroMobile.* and /public/heroDesktop.*
 */
export function HeroTriad() {
    const heroes = [
        {
            slug: 'clothing',
            title: 'Closet cleanout finds',
            subtitle: 'Refresh your wardrobe without breaking the bank',
            cta: 'Shop Clothing',
            imageMobile: '/heroMobile_360x450.png',
            imageDesktop: '/heroDesktop_448x252.png',
        },
        {
            slug: 'electronics',
            title: 'Electronics deals',
            subtitle: 'Find phones, laptops, and tech at student prices',
            cta: 'Shop Electronics',
            imageMobile: '/heroMobile_360x450.png',
            imageDesktop: '/heroDesktop_448x252.png',
        },
        {
            slug: 'furniture',
            title: 'Furnish your place',
            subtitle: 'Outfit your dorm or apartment with quality finds',
            cta: 'Shop Furniture',
            imageMobile: '/heroMobile_360x450.png',
            imageDesktop: '/heroDesktop_448x252.png',
        },
    ];

    return (
        <section className="bg-linear-to-b from-gray-50 to-white py-12">
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
                <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                    {heroes.map((hero) => (
                        <div
                            key={hero.slug}
                            className="group relative overflow-hidden rounded-2xl shadow-lg hover:shadow-2xl transition-shadow duration-300"
                        >
                            {/* Image */}
                            <div className="relative h-80 bg-gray-200">
                                {/* Mobile image */}
                                <Image
                                    src={hero.imageMobile}
                                    alt={hero.title}
                                    fill
                                    className="object-cover md:hidden"
                                    sizes="100vw"
                                    priority
                                />
                                {/* Desktop image */}
                                <Image
                                    src={hero.imageDesktop}
                                    alt={hero.title}
                                    fill
                                    className="object-cover hidden md:block"
                                    sizes="33vw"
                                    priority
                                />
                                {/* Overlay gradient */}
                                <div className="absolute inset-0 bg-linear-to-t from-black/70 via-black/30 to-transparent" />
                            </div>

                            {/* Content overlay */}
                            <div className="absolute inset-0 flex flex-col justify-end p-6 text-white">
                                <h2 className="text-2xl font-bold mb-2">
                                    {hero.title}
                                </h2>
                                <p className="text-sm mb-4 opacity-90">
                                    {hero.subtitle}
                                </p>
                                <Link
                                    href={getCategoryUrl(hero.slug)}
                                    className="inline-block bg-accent text-black font-semibold px-6 py-3 rounded-lg hover:bg-yellow-400 transition-colors w-fit"
                                >
                                    {hero.cta}
                                </Link>
                            </div>
                        </div>
                    ))}
                </div>
            </div>
        </section>
    );
}
