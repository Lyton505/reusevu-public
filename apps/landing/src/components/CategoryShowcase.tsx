import Image from 'next/image';
import { ArrowRight } from 'lucide-react';
import {
    FEATURED_CATEGORIES,
    PLATFORM_LINKS,
    getCategoryUrl,
} from '@/lib/constants';

/**
 * Clean photography-led category grid linking directly into filtered
 * marketplace feeds.
 *
 * @returns {JSX.Element} The category showcase section.
 */
export function CategoryShowcase() {
    return (
        <section className="mx-auto max-w-7xl px-4 pt-16 sm:px-6 lg:px-8 lg:pt-24">
            <div className="mb-8 flex items-end justify-between gap-4">
                <div>
                    <p className="text-xs font-semibold uppercase tracking-[0.12em] text-gold-deep">
                        Browse by category
                    </p>
                    <h2 className="mt-2 font-display text-2xl font-semibold tracking-[-0.02em] text-ink sm:text-3xl">
                        Popular across campus
                    </h2>
                </div>
                <a
                    href={PLATFORM_LINKS.marketplace}
                    className="group hidden items-center gap-1.5 text-sm font-medium text-ink transition-colors hover:text-gold-deep sm:inline-flex"
                >
                    View all categories
                    <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
                </a>
            </div>

            <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-3 lg:gap-5">
                {FEATURED_CATEGORIES.map((category) => (
                    <a
                        key={category.slug}
                        href={getCategoryUrl(category.slug)}
                        className="group relative block overflow-hidden rounded-2xl border border-border bg-surface-subtle"
                    >
                        <div className="relative aspect-[4/5] sm:aspect-[16/11]">
                            <Image
                                src={category.image}
                                alt={category.alt}
                                fill
                                sizes="(min-width: 1024px) 400px, 50vw"
                                className="object-cover transition-transform duration-500 group-hover:scale-[1.04]"
                            />
                            <div
                                className="absolute inset-0 bg-linear-to-t from-ink/75 via-ink/15 to-transparent"
                                aria-hidden="true"
                            />
                        </div>

                        <div className="absolute inset-x-3.5 bottom-3.5 flex items-end justify-between gap-2 text-white sm:inset-x-5 sm:bottom-4">
                            <div className="min-w-0">
                                <p className="font-display text-base font-semibold leading-tight sm:text-lg">
                                    {category.label}
                                </p>
                                <p className="mt-0.5 hidden truncate text-xs text-white/80 sm:block">
                                    {category.note}
                                </p>
                            </div>
                            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-white/90 text-ink transition-transform duration-200 group-hover:translate-x-0.5">
                                <ArrowRight className="h-3.5 w-3.5" />
                            </span>
                        </div>
                    </a>
                ))}
            </div>

            <div className="mt-5 sm:hidden">
                <a
                    href={PLATFORM_LINKS.marketplace}
                    className="inline-flex items-center gap-1.5 text-sm font-medium text-ink"
                >
                    View all categories
                    <ArrowRight className="h-4 w-4" />
                </a>
            </div>
        </section>
    );
}
