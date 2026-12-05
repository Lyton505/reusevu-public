'use client';

import Link from 'next/link';
import Image from 'next/image';
import { BedDouble, CalendarDays, Footprints, MapPin } from 'lucide-react';
import type { HousingListing } from '@reusevu/shared-types';
import {
    formatDateRange,
    formatDistance,
    formatLayout,
    formatListingType,
    formatRent,
} from '@/lib/utils/housing';
import { formatRelativeTime } from '@/lib/utils/time';
import { HousingPlaceholder } from '@/components/HousingPlaceholder';

interface HousingCardProps {
    listing: HousingListing;
    priority?: boolean;
}

/**
 * Card for one housing post in the Housing feed.
 */
export function HousingCard({ listing, priority = false }: HousingCardProps) {
    const rent = formatRent(listing);
    const distance = formatDistance(listing);
    const dates = formatDateRange(listing);
    const typeLabel = formatListingType(listing.listing_type);
    const layout = formatLayout(listing);
    const coverImage = listing.image_urls[0];
    const genderBadge =
        listing.gender_preference === 'female'
            ? 'Women only'
            : listing.gender_preference === 'male'
              ? 'Men only'
              : null;

    return (
        <Link
            href={`/housing/${listing.id}`}
            className="group flex flex-col overflow-hidden rounded-xl border border-[#e7e4dd] bg-white transition-all duration-200 hover:border-[#d4cfc4] hover:shadow-[0_8px_24px_rgba(22,21,19,0.06)]"
        >
            <div className="relative aspect-[4/3] overflow-hidden bg-[#f3f1ec]">
                {coverImage ? (
                    <Image
                        src={coverImage}
                        alt={listing.title}
                        fill
                        className="object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                        sizes="(max-width: 768px) 100vw, 33vw"
                        priority={priority}
                        unoptimized
                    />
                ) : (
                    <HousingPlaceholder listing={listing} showCaption={false} />
                )}
                <div
                    className="pointer-events-none absolute inset-0 border-b border-black/[0.06]"
                    aria-hidden="true"
                />
                {genderBadge && (
                    <span className="absolute left-2.5 top-2.5 rounded-full bg-white/92 px-2.5 py-0.5 text-[11px] font-medium text-[#161513] shadow-xs backdrop-blur-sm">
                        {genderBadge}
                    </span>
                )}
            </div>

            <div className="flex flex-1 flex-col gap-2 p-4">
                <div className="flex items-baseline justify-between gap-2">
                    {rent ? (
                        <span className="font-display text-lg font-semibold tabular-nums text-[#161513]">
                            {rent}
                        </span>
                    ) : (
                        <span className="text-sm font-medium text-[#8a847c]">
                            Price not listed
                        </span>
                    )}
                    {listing.utilities_included && (
                        <span className="shrink-0 rounded-full bg-[#e6f2e8] px-2 py-0.5 text-[11px] font-medium text-[#265d34]">
                            Utilities incl.
                        </span>
                    )}
                </div>

                <h3 className="line-clamp-2 text-sm font-semibold leading-snug text-[#161513] transition-colors group-hover:text-[#967028]">
                    {listing.title}
                </h3>

                <ul className="mt-0.5 space-y-1.5 text-xs text-[#57534e]">
                    {distance && (
                        <li className="flex items-center gap-1.5">
                            <Footprints className="h-3.5 w-3.5 shrink-0 text-[#967028]" />
                            <span className="tabular-nums">{distance}</span>
                        </li>
                    )}
                    {listing.location_label && (
                        <li className="flex items-center gap-1.5">
                            <MapPin className="h-3.5 w-3.5 shrink-0 text-[#8a847c]" />
                            <span className="truncate">
                                {listing.location_label}
                            </span>
                        </li>
                    )}
                    {dates && (
                        <li className="flex items-center gap-1.5">
                            <CalendarDays className="h-3.5 w-3.5 shrink-0 text-[#8a847c]" />
                            <span>{dates}</span>
                        </li>
                    )}
                    {(typeLabel || layout) && (
                        <li className="flex items-center gap-1.5">
                            <BedDouble className="h-3.5 w-3.5 shrink-0 text-[#8a847c]" />
                            <span>
                                {[typeLabel, layout && `in ${layout}`]
                                    .filter(Boolean)
                                    .join(' ')}
                            </span>
                        </li>
                    )}
                </ul>

                <div className="mt-auto flex items-center justify-between border-t border-[#f3f1ec] pt-3 text-xs text-[#8a847c]">
                    <span className="truncate font-medium text-[#57534e]">
                        {listing.poster.name}
                    </span>
                    <span className="shrink-0">
                        {formatRelativeTime(listing.last_posted_at)}
                    </span>
                </div>
            </div>
        </Link>
    );
}
