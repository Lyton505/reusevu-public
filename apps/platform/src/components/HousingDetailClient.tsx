'use client';

import { useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import {
    ArrowLeft,
    BedDouble,
    CalendarDays,
    Footprints,
    House,
    MapPin,
    Users,
} from 'lucide-react';
import type { HousingListing } from '@reusevu/shared-types';
import {
    formatDateRange,
    formatDistance,
    formatLayout,
    formatLeaseType,
    formatListingType,
    formatRent,
} from '@/lib/utils/housing';
import { formatRelativeTime } from '@/lib/utils/time';
import { HousingPlaceholder } from '@/components/HousingPlaceholder';
import {
    MARKETPLACE_GROUP_JOIN_URL,
    MARKETPLACE_GROUP_NAME,
} from '@/lib/constants/groupme';

interface HousingDetailClientProps {
    listing: HousingListing;
}

function getAmenities(listing: HousingListing): string[] {
    const amenities: Array<[boolean | null, string, string]> = [
        [listing.private_bathroom, 'Private bathroom', 'Shared bathroom'],
        [listing.furnished, 'Furnished', 'Unfurnished'],
        [listing.in_unit_laundry, 'In-unit laundry', 'No in-unit laundry'],
        [listing.parking, 'Parking', 'No parking'],
        [listing.pets_allowed, 'Pets allowed', 'No pets'],
        [listing.utilities_included, 'Utilities included', 'Utilities extra'],
    ];
    return amenities
        .filter(([value]) => value !== null)
        .map(([value, yes, no]) => (value ? yes : no));
}

/**
 * Cleans redundant price repetition from rent_note (e.g. "$1,965/month (Negotiable)" -> "Negotiable").
 */
function formatRentNote(
    rentNote: string | null,
    formattedRent: string | null
): string | null {
    if (!rentNote) return null;
    const trimmed = rentNote.trim();
    if (!trimmed) return null;
    if (formattedRent) {
        const rentDigits = formattedRent.replace(/[^0-9]/g, '');
        if (rentDigits && trimmed.replace(/[^0-9]/g, '') === rentDigits) {
            const parenMatch = trimmed.match(/\(([^)]+)\)/);
            return parenMatch ? parenMatch[1] : null;
        }
    }
    return trimmed;
}

/**
 * Detail page for one housing post.
 */
export function HousingDetailClient({ listing }: HousingDetailClientProps) {
    const [selectedImage, setSelectedImage] = useState(0);
    const rent = formatRent(listing);
    const rentNote = formatRentNote(listing.rent_note, rent);
    const distance = formatDistance(listing);
    const dates = formatDateRange(listing);
    const typeLabel = formatListingType(listing.listing_type);
    const leaseLabel = formatLeaseType(listing.lease_type);
    const layout = formatLayout(listing);
    const amenities = getAmenities(listing);
    const backHref =
        listing.kind === 'seeking'
            ? '/?view=housing&kind=seeking'
            : '/?view=housing';
    const searchTerm = listing.title.split(/\s+/).slice(0, 4).join(' ');

    const facts: Array<{ icon: typeof House; label: string; value: string }> =
        [];
    if (distance)
        facts.push({ icon: Footprints, label: 'Distance', value: distance });
    if (listing.location_label) {
        facts.push({
            icon: MapPin,
            label: 'Location',
            value: listing.location_label,
        });
    }
    if (dates) {
        facts.push({
            icon: CalendarDays,
            label: listing.kind === 'seeking' ? 'Needed' : 'Available',
            value: dates,
        });
    }
    if (typeLabel || layout || leaseLabel) {
        facts.push({
            icon: BedDouble,
            label: 'Place',
            value: [
                typeLabel,
                layout && `in ${layout}`,
                leaseLabel && `(${leaseLabel.toLowerCase()})`,
            ]
                .filter(Boolean)
                .join(' '),
        });
    }
    if (listing.gender_preference) {
        facts.push({
            icon: Users,
            label: 'Open to',
            value:
                listing.gender_preference === 'female'
                    ? 'Women only'
                    : 'Men only',
        });
    }

    const linkClass =
        'font-medium text-[#967028] underline decoration-[#cfae70] underline-offset-2 transition-colors hover:text-[#161513]';

    return (
        <div className="mx-auto max-w-5xl px-4 py-6 sm:px-6 lg:px-8">
            <Link
                href={backHref}
                className="mb-5 inline-flex items-center gap-1.5 text-sm font-medium text-[#57534e] transition-colors hover:text-[#161513]"
            >
                <ArrowLeft className="h-4 w-4" />
                Back to housing
            </Link>

            <div className="grid gap-7 md:grid-cols-2 lg:gap-8">
                <div>
                    <div className="relative aspect-[4/3] overflow-hidden rounded-2xl border border-[#e7e4dd] bg-[#f3f1ec]">
                        {listing.image_urls.length > 0 ? (
                            <Image
                                src={listing.image_urls[selectedImage]}
                                alt={listing.title}
                                fill
                                className="object-cover"
                                sizes="(max-width: 768px) 100vw, 50vw"
                                priority
                                unoptimized
                            />
                        ) : (
                            <HousingPlaceholder listing={listing} />
                        )}
                        {listing.status === 'filled' && (
                            <div className="absolute inset-0 flex items-center justify-center bg-[#161513]/50 backdrop-blur-[1px]">
                                <span className="rounded-full bg-[#161513] px-5 py-2 font-display text-sm font-semibold uppercase tracking-[0.14em] text-white">
                                    Filled
                                </span>
                            </div>
                        )}
                    </div>
                    {listing.image_urls.length > 1 && (
                        <div className="mt-3 flex gap-2 overflow-x-auto">
                            {listing.image_urls.map((url, index) => (
                                <button
                                    key={url}
                                    type="button"
                                    onClick={() => setSelectedImage(index)}
                                    className={`relative h-16 w-16 shrink-0 overflow-hidden rounded-lg border-2 ${
                                        index === selectedImage
                                            ? 'border-[#161513]'
                                            : 'border-transparent opacity-75 hover:opacity-100'
                                    }`}
                                    aria-label={`Show photo ${index + 1}`}
                                >
                                    <Image
                                        src={url}
                                        alt=""
                                        fill
                                        className="object-cover"
                                        sizes="64px"
                                        unoptimized
                                    />
                                </button>
                            ))}
                        </div>
                    )}
                </div>

                <div className="flex flex-col gap-5">
                    <div>
                        <p className="text-xs font-semibold uppercase tracking-[0.12em] text-[#967028]">
                            {listing.kind === 'seeking'
                                ? 'Looking for a place'
                                : 'Place available'}
                        </p>
                        <h1 className="mt-1.5 font-display text-2xl font-semibold leading-snug tracking-[-0.02em] text-[#161513]">
                            {listing.title}
                        </h1>
                        <div className="mt-2.5 flex flex-wrap items-baseline gap-2">
                            <span className="font-display text-2xl font-semibold tabular-nums text-[#161513]">
                                {rent ?? 'Price not listed'}
                            </span>
                            {rentNote && (
                                <span className="rounded-full border border-[#e7e4dd] bg-white px-2.5 py-0.5 text-xs font-medium text-[#57534e]">
                                    {rentNote}
                                </span>
                            )}
                        </div>
                        <p className="mt-2 text-xs text-[#8a847c]">
                            Posted by{' '}
                            <span className="font-medium text-[#57534e]">
                                {listing.poster.name}
                            </span>{' '}
                            &middot;{' '}
                            {formatRelativeTime(listing.last_posted_at)}
                        </p>
                    </div>

                    {facts.length > 0 && (
                        <dl className="grid gap-3.5 rounded-2xl border border-[#e7e4dd] bg-white p-5">
                            {facts.map(({ icon: Icon, label, value }) => (
                                <div key={label} className="flex gap-3">
                                    <Icon className="mt-0.5 h-4 w-4 shrink-0 text-[#967028]" />
                                    <div>
                                        <dt className="text-xs text-[#8a847c]">
                                            {label}
                                        </dt>
                                        <dd className="text-sm font-medium text-[#161513]">
                                            {value}
                                        </dd>
                                    </div>
                                </div>
                            ))}
                        </dl>
                    )}

                    {amenities.length > 0 && (
                        <div className="flex flex-wrap gap-1.5">
                            {amenities.map((amenity) => (
                                <span
                                    key={amenity}
                                    className="rounded-full border border-[#e7e4dd] bg-white px-3 py-1 text-xs font-medium text-[#57534e]"
                                >
                                    {amenity}
                                </span>
                            ))}
                        </div>
                    )}

                    <div className="overflow-hidden rounded-2xl border border-[#e7e4dd] bg-white">
                        <div className="bg-[#161513] px-5 py-3.5">
                            <h2 className="font-display text-sm font-semibold text-white">
                                Message on GroupMe
                            </h2>
                        </div>
                        <ol className="space-y-2.5 p-5 text-sm text-[#57534e]">
                            <li className="flex items-start gap-2.5">
                                <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#161513] text-[11px] font-semibold text-white">
                                    1
                                </span>
                                <span>
                                    Join{' '}
                                    <a
                                        href={MARKETPLACE_GROUP_JOIN_URL}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className={linkClass}
                                    >
                                        {MARKETPLACE_GROUP_NAME}
                                    </a>
                                </span>
                            </li>
                            <li className="flex items-start gap-2.5">
                                <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#161513] text-[11px] font-semibold text-white">
                                    2
                                </span>
                                <span>
                                    Open{' '}
                                    {listing.group_share_url ? (
                                        <a
                                            href={listing.group_share_url}
                                            target="_blank"
                                            rel="noopener noreferrer"
                                            className={linkClass}
                                        >
                                            {listing.group_name ??
                                                'Vandy Housing'}
                                        </a>
                                    ) : (
                                        <span className="font-semibold text-[#161513]">
                                            {listing.group_name ??
                                                'Vandy Housing'}
                                        </span>
                                    )}
                                </span>
                            </li>
                            <li className="flex items-start gap-2.5">
                                <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#161513] text-[11px] font-semibold text-white">
                                    3
                                </span>
                                <span>
                                    Search for &quot;
                                    <span className="font-semibold text-[#161513]">
                                        {searchTerm}
                                    </span>
                                    &quot; or message{' '}
                                    <span className="font-semibold text-[#161513]">
                                        {listing.poster.name}
                                    </span>{' '}
                                    directly
                                </span>
                            </li>
                        </ol>
                    </div>
                </div>
            </div>

            {listing.original_text && (
                <section className="mt-8">
                    <h2 className="mb-2.5 text-xs font-semibold uppercase tracking-[0.1em] text-[#8a847c]">
                        Original GroupMe post
                    </h2>
                    <p className="whitespace-pre-wrap rounded-2xl border border-[#e7e4dd] bg-white p-5 text-sm leading-relaxed text-[#57534e]">
                        {listing.original_text}
                    </p>
                </section>
            )}
        </div>
    );
}
