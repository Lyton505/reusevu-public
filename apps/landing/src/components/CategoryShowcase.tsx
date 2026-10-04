import type { CSSProperties } from 'react';
import Image from 'next/image';
import { ArrowRight } from 'lucide-react';
import {
    FEATURED_CATEGORIES,
    PLATFORM_LINKS,
    getCategoryUrl,
} from '@/lib/constants';

const NOTE_ROTATIONS = ['-5deg', '3deg', '-3deg', '4deg', '-4deg', '2deg'];

/**
 * "Shop by category" section: big photo cards with handwritten sticky
 * notes, in the spirit of a pinboard.
 *
 * @returns {JSX.Element} The category showcase section.
 */
export function CategoryShowcase() {
    return (
        <section className="mx-auto max-w-7xl px-4 pt-20 sm:px-6 lg:px-8">
            <div className="mb-8 flex items-end justify-between gap-4">
                <h2 className="font-display text-3xl font-extrabold tracking-tight text-ink sm:text-4xl">
                    Shop by category
                </h2>
                <a
                    href={PLATFORM_LINKS.marketplace}
                    className="group hidden items-center gap-1 font-semibold text-ink sm:flex"
                >
                    See everything
                    <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
                </a>
            </div>

            <div className="grid grid-cols-2 gap-3 sm:gap-5 lg:grid-cols-3">
                {FEATURED_CATEGORIES.map((category, index) => (
                    <a
                        key={category.slug}
                        href={getCategoryUrl(category.slug)}
                        className={`group relative block overflow-hidden rounded-3xl ${category.tint}`}
                    >
                        <div className="relative aspect-[4/5] sm:aspect-[9/7]">
                            <Image
                                src={category.image}
                                alt={category.alt}
                                fill
                                sizes="(min-width: 1024px) 400px, 50vw"
                                className="object-cover transition-transform duration-700 group-hover:scale-105"
                            />
                            <div
                                className="absolute inset-0 bg-linear-to-t from-black/45 via-transparent to-transparent"
                                aria-hidden="true"
                            />
                        </div>

                        <span
                            className={`sticky-note absolute left-3 top-3 px-3 py-1 font-hand text-xl font-bold shadow-md sm:left-5 sm:top-5 sm:px-4 sm:py-1.5 sm:text-3xl ${category.noteTint}`}
                            style={
                                {
                                    '--note-rotate':
                                        NOTE_ROTATIONS[
                                            index % NOTE_ROTATIONS.length
                                        ],
                                } as CSSProperties
                            }
                        >
                            {category.note}
                        </span>

                        <span className="absolute bottom-3 left-3 right-3 flex items-center justify-between gap-2 rounded-full bg-white/95 px-3 py-2 text-[13px] font-semibold text-ink shadow-sm backdrop-blur sm:bottom-5 sm:left-5 sm:right-auto sm:gap-3 sm:text-base">
                            {category.label}
                            <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
                        </span>
                    </a>
                ))}
            </div>
        </section>
    );
}
