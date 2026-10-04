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
import {
    MARKETPLACE_GROUP_JOIN_URL,
    MARKETPLACE_GROUP_NAME,
} from '@/lib/constants/groupme';

interface HousingDetailClientProps {
    listing: HousingListing;
}

/**
 * Lists the amenities a post states, in renter priority order.
 *
 * @param {HousingListing} listing - The listing.
 * @returns {string[]} Labels such as "Private bathroom" or "No pets".
 */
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
 * Detail page for one housing post: photos, the facts that matter, the full
 * post, and how to message the poster on GroupMe.
 *
 * @param {HousingDetailClientProps} props - Component props.
 * @returns {JSX.Element} The detail view.
 */
export function HousingDetailClient({ listing }: HousingDetailClientProps) {
    const [selectedImage, setSelectedImage] = useState(0);
    const rent = formatRent(listing);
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

    return (
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
            <Link
                href={backHref}
                className="inline-flex items-center gap-1.5 text-sm text-gray-600 hover:text-gray-900 mb-4"
            >
                <ArrowLeft className="w-4 h-4" />
                Back to housing
            </Link>

            <div className="grid gap-6 md:grid-cols-2">
                <div>
                    <div className="relative aspect-[4/3] bg-[#f6f6f6] rounded-xl overflow-hidden">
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
                            <div className="absolute inset-0 flex items-center justify-center bg-gray-100">
                                <House className="w-16 h-16 text-gray-300" />
                            </div>
                        )}
                        {listing.status === 'filled' && (
                            <div className="absolute inset-0 bg-black/50 flex items-center justify-center">
                                <span className="bg-gray-900 text-white px-5 py-2 rounded-lg text-xl font-bold">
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
                                    onClick={() => setSelectedImage(index)}
                                    className={`relative w-16 h-16 shrink-0 rounded-lg overflow-hidden border-2 ${
                                        index === selectedImage
                                            ? 'border-[#b68c3d]'
                                            : 'border-transparent'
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
                        <p className="text-xs font-semibold uppercase tracking-wide text-[#a07a2f]">
                            {listing.kind === 'seeking'
                                ? 'Looking for a place'
                                : 'Place available'}
                        </p>
                        <h1 className="mt-1 text-2xl font-bold text-gray-900">
                            {listing.title}
                        </h1>
                        <div className="mt-2 flex items-baseline gap-2">
                            <span className="text-2xl font-bold text-gray-900">
                                {rent ?? 'Price not listed'}
                            </span>
                            {listing.rent_note && (
                                <span className="text-sm text-gray-500">
                                    ({listing.rent_note})
                                </span>
                            )}
                        </div>
                        <p className="mt-1 text-sm text-gray-500">
                            Posted by {listing.poster.name},{' '}
                            {formatRelativeTime(listing.last_posted_at)}
                        </p>
                    </div>

                    {facts.length > 0 && (
                        <dl className="grid gap-3 rounded-xl border border-gray-200 bg-white p-4">
                            {facts.map(({ icon: Icon, label, value }) => (
                                <div key={label} className="flex gap-3">
                                    <Icon className="w-5 h-5 text-[#b68c3d] shrink-0 mt-0.5" />
                                    <div>
                                        <dt className="text-xs text-gray-500">
                                            {label}
                                        </dt>
                                        <dd className="text-sm font-medium text-gray-900">
                                            {value}
                                        </dd>
                                    </div>
                                </div>
                            ))}
                        </dl>
                    )}

                    {amenities.length > 0 && (
                        <div className="flex flex-wrap gap-2">
                            {amenities.map((amenity) => (
                                <span
                                    key={amenity}
                                    className="px-2.5 py-1 bg-gray-100 text-gray-700 text-xs rounded-full"
                                >
                                    {amenity}
                                </span>
                            ))}
                        </div>
                    )}

                    <div className="rounded-xl border border-gray-200 bg-white overflow-hidden">
                        <div className="bg-[#a07a2f]/70 px-5 py-3">
                            <h2 className="text-base font-semibold text-white">
                                Message on GroupMe
                            </h2>
                        </div>
                        <ol className="space-y-2 px-5 py-4 text-sm text-gray-700">
                            <li>
                                1. Join{' '}
                                <a
                                    href={MARKETPLACE_GROUP_JOIN_URL}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="text-blue-600 hover:text-blue-700 underline font-medium"
                                >
                                    {MARKETPLACE_GROUP_NAME}
                                </a>
                            </li>
                            <li>
                                2. Then join{' '}
                                {listing.group_share_url ? (
                                    <a
                                        href={listing.group_share_url}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="text-blue-600 hover:text-blue-700 underline font-medium"
                                    >
                                        {listing.group_name ?? 'Vandy Housing'}
                                    </a>
                                ) : (
                                    <span className="font-semibold">
                                        {listing.group_name ?? 'Vandy Housing'}
                                    </span>
                                )}
                            </li>
                            <li>
                                3. Search for &quot;
                                <span className="font-semibold">
                                    {searchTerm}
                                </span>
                                &quot; or message{' '}
                                <span className="font-semibold">
                                    {listing.poster.name}
                                </span>{' '}
                                directly
                            </li>
                        </ol>
                    </div>
                </div>
            </div>

            {listing.original_text && (
                <section className="mt-8">
                    <h2 className="text-lg font-semibold text-gray-900 mb-2">
                        Original post
                    </h2>
                    <p className="whitespace-pre-wrap text-sm leading-relaxed text-gray-700 rounded-xl border border-gray-200 bg-white p-4">
                        {listing.original_text}
                    </p>
                </section>
            )}
        </div>
    );
}
