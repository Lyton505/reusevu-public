'use client';

import Link from 'next/link';
import Image from 'next/image';
import {
    BedDouble,
    CalendarDays,
    Footprints,
    MapPin,
    House,
} from 'lucide-react';
import type { HousingListing } from '@reusevu/shared-types';
import {
    formatDateRange,
    formatDistance,
    formatLayout,
    formatListingType,
    formatRent,
} from '@/lib/utils/housing';
import { formatRelativeTime } from '@/lib/utils/time';

interface HousingCardProps {
    listing: HousingListing;
    priority?: boolean;
}

/**
 * Card for one housing post in the Housing feed.
 *
 * Leads with what renters weigh first: price and walking time to Rand.
 *
 * @param {HousingCardProps} props - Component props.
 * @returns {JSX.Element} The card, linking to the listing's detail page.
 */
export function HousingCard({ listing, priority = false }: HousingCardProps) {
    const rent = formatRent(listing);
    const distance = formatDistance(listing);
    const dates = formatDateRange(listing);
    const typeLabel = formatListingType(listing.listing_type);
    const layout = formatLayout(listing);
    const coverImage = listing.image_urls[0];

    return (
        <Link
            href={`/housing/${listing.id}`}
            className="group flex flex-col bg-white rounded-xl overflow-hidden border border-gray-200 shadow-sm hover:shadow-md transition-shadow duration-200"
        >
            <div className="relative aspect-[4/3] bg-[#f6f6f6]">
                {coverImage ? (
                    <Image
                        src={coverImage}
                        alt={listing.title}
                        fill
                        className="object-cover"
                        sizes="(max-width: 768px) 100vw, 33vw"
                        priority={priority}
                        unoptimized
                    />
                ) : (
                    <div className="absolute inset-0 flex items-center justify-center bg-gray-100">
                        <House className="w-12 h-12 text-gray-300" />
                    </div>
                )}
                {listing.gender_preference && (
                    <span className="absolute top-2 left-2 px-2 py-0.5 rounded-full bg-white/90 text-xs font-medium text-gray-700 shadow-sm capitalize">
                        {listing.gender_preference} only
                    </span>
                )}
            </div>

            <div className="flex flex-col gap-2 p-4 flex-1">
                <div className="flex items-baseline justify-between gap-2">
                    {rent ? (
                        <span className="text-lg font-bold text-gray-900">
                            {rent}
                        </span>
                    ) : (
                        <span className="text-base font-medium text-gray-500 italic">
                            Price not listed
                        </span>
                    )}
                    {listing.utilities_included && (
                        <span className="text-xs text-gray-500 shrink-0">
                            utilities incl.
                        </span>
                    )}
                </div>

                <h3 className="font-semibold text-gray-900 line-clamp-2 group-hover:text-gray-700 transition-colors">
                    {listing.title}
                </h3>

                <ul className="space-y-1 text-sm text-gray-600">
                    {distance && (
                        <li className="flex items-center gap-1.5">
                            <Footprints className="w-4 h-4 text-[#b68c3d] shrink-0" />
                            <span>{distance}</span>
                        </li>
                    )}
                    {listing.location_label && (
                        <li className="flex items-center gap-1.5">
                            <MapPin className="w-4 h-4 text-gray-400 shrink-0" />
                            <span className="truncate">
                                {listing.location_label}
                            </span>
                        </li>
                    )}
                    {dates && (
                        <li className="flex items-center gap-1.5">
                            <CalendarDays className="w-4 h-4 text-gray-400 shrink-0" />
                            <span>{dates}</span>
                        </li>
                    )}
                    {(typeLabel || layout) && (
                        <li className="flex items-center gap-1.5">
                            <BedDouble className="w-4 h-4 text-gray-400 shrink-0" />
                            <span>
                                {[typeLabel, layout && `in ${layout}`]
                                    .filter(Boolean)
                                    .join(' ')}
                            </span>
                        </li>
                    )}
                </ul>

                <div className="mt-auto pt-2 flex items-center justify-between text-xs text-gray-500">
                    <span className="truncate">{listing.poster.name}</span>
                    <span className="shrink-0">
                        {formatRelativeTime(listing.last_posted_at)}
                    </span>
                </div>
            </div>
        </Link>
    );
}
