'use client';

import { useEffect, useCallback } from 'react';
import useEmblaCarousel from 'embla-carousel-react';
import Autoplay from 'embla-carousel-autoplay';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import type { Listing } from '@/types/listing';
import { ListingCard } from './ListingCard';

interface RecentListingsProps {
    listings: Listing[];
}

/**
 * Recent listings carousel with autoplay
 * Horizontal scroll with arrow buttons on desktop, swipe on mobile
 * Autoplay with 3 second delay, pauses on hover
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
                delay: 3000,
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
        <section className="py-16 bg-gray-50">
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
                <div className="flex items-center justify-between mb-8">
                    <div>
                        <h2 className="text-3xl font-bold mb-2">
                            Most recent listings
                        </h2>
                        <p className="text-gray-600">
                            Fresh deals from your fellow students
                        </p>
                    </div>

                    {/* Desktop arrow buttons */}
                    <div className="hidden md:flex gap-2">
                        <button
                            onClick={scrollPrev}
                            className="p-2 rounded-full border border-gray-300 hover:bg-gray-100 transition-colors"
                            aria-label="Previous slide"
                        >
                            <ChevronLeft className="h-6 w-6" />
                        </button>
                        <button
                            onClick={scrollNext}
                            className="p-2 rounded-full border border-gray-300 hover:bg-gray-100 transition-colors"
                            aria-label="Next slide"
                        >
                            <ChevronRight className="h-6 w-6" />
                        </button>
                    </div>
                </div>

                {/* Carousel */}
                <div className="overflow-hidden" ref={emblaRef}>
                    <div className="flex gap-4">
                        {listings.map((listing) => (
                            <div key={listing.id} className="flex-none w-64">
                                <ListingCard listing={listing} />
                            </div>
                        ))}
                    </div>
                </div>

                {/* Mobile navigation hint */}
                <div className="md:hidden text-center mt-6 text-sm text-gray-500">
                    Swipe to browse more →
                </div>
            </div>
        </section>
    );
}
