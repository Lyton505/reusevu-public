'use client';

import { useCallback } from 'react';
import useEmblaCarousel from 'embla-carousel-react';
import Autoplay from 'embla-carousel-autoplay';
import { ArrowRight, ChevronLeft, ChevronRight } from 'lucide-react';
import type { Listing } from '@/types/listing';
import { PLATFORM_LINKS } from '@/lib/constants';
import { ListingCard } from './ListingCard';

interface RecentListingsProps {
    listings: Listing[];
}

/**
 * Horizontal carousel of live campus listings fetched from the backend.
 *
 * @param {RecentListingsProps} props - Component props.
 * @returns {JSX.Element | null} The live listings carousel section.
 */
export function RecentListings({ listings }: RecentListingsProps) {
    const [emblaRef, emblaApi] = useEmblaCarousel(
        {
            loop: true,
            align: 'start',
            slidesToScroll: 1,
            skipSnaps: false,
        },
        [
            Autoplay({
                delay: 4000,
                stopOnInteraction: false,
                stopOnMouseEnter: true,
            }),
        ]
    );

    const scrollPrev = useCallback(() => {
        if (emblaApi) emblaApi.scrollPrev();
    }, [emblaApi]);

    const scrollNext = useCallback(() => {
        if (emblaApi) emblaApi.scrollNext();
    }, [emblaApi]);

    if (!listings || listings.length === 0) {
        return null;
    }

    return (
        <section className="pt-16 lg:pt-24">
            <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
                <div className="mb-8 flex items-end justify-between gap-4">
                    <div>
                        <span className="inline-flex items-center gap-1.5 rounded-full bg-[#e6f2e8] px-2.5 py-0.5 text-xs font-semibold text-[#265d34]">
                            <span className="live-dot h-1.5 w-1.5 rounded-full bg-[#265d34]" />
                            Live on campus
                        </span>
                        <h2 className="mt-2.5 font-display text-2xl font-semibold tracking-[-0.02em] text-ink sm:text-3xl">
                            Recently listed by Vanderbilt students
                        </h2>
                    </div>

                    <div className="flex items-center gap-2">
                        <a
                            href={PLATFORM_LINKS.marketplace}
                            className="mr-2 hidden items-center gap-1 text-sm font-medium text-ink transition-colors hover:text-gold-deep sm:inline-flex"
                        >
                            See all
                            <ArrowRight className="h-4 w-4" />
                        </a>
                        <button
                            type="button"
                            onClick={scrollPrev}
                            className="hidden h-9 w-9 items-center justify-center rounded-full border border-border bg-surface text-ink transition-colors hover:border-border-strong hover:bg-surface-subtle md:flex"
                            aria-label="Previous listing"
                        >
                            <ChevronLeft className="h-4 w-4" />
                        </button>
                        <button
                            type="button"
                            onClick={scrollNext}
                            className="hidden h-9 w-9 items-center justify-center rounded-full border border-border bg-surface text-ink transition-colors hover:border-border-strong hover:bg-surface-subtle md:flex"
                            aria-label="Next listing"
                        >
                            <ChevronRight className="h-4 w-4" />
                        </button>
                    </div>
                </div>

                <div className="overflow-hidden" ref={emblaRef}>
                    <div className="flex gap-4">
                        {listings.map((listing) => (
                            <div
                                key={listing.id}
                                className="w-[240px] flex-none sm:w-[260px]"
                            >
                                <ListingCard listing={listing} />
                            </div>
                        ))}
                    </div>
                </div>
            </div>
        </section>
    );
}
