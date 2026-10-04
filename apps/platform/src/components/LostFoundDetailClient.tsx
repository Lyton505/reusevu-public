'use client';

import { useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { ArrowLeft, CalendarDays, MapPin, Package } from 'lucide-react';
import type { LostFoundItem } from '@reusevu/shared-types';
import {
    LOST_FOUND_CATEGORY_LABELS,
    formatNowAt,
    formatWhere,
} from '@/lib/utils/lostFound';
import { formatRelativeTime } from '@/lib/utils/time';
import {
    MARKETPLACE_GROUP_JOIN_URL,
    MARKETPLACE_GROUP_NAME,
} from '@/lib/constants/groupme';
import { LostFoundBadge } from '@/components/LostFoundBadge';
import { LostFoundPlaceholder } from '@/components/LostFoundPlaceholder';

interface LostFoundDetailClientProps {
    item: LostFoundItem;
}

/**
 * Formats an ISO date as a short weekday, month, and day.
 *
 * @param {string} isoDate - YYYY-MM-DD date.
 * @returns {string} e.g. "Mon, Sep 8".
 */
function formatDay(isoDate: string): string {
    return new Date(`${isoDate}T00:00:00Z`).toLocaleDateString('en-US', {
        weekday: 'short',
        month: 'short',
        day: 'numeric',
        timeZone: 'UTC',
    });
}

/**
 * Detail page for one lost or found item: photos, where it was and where it
 * is now, the original post, and how to message the poster on GroupMe.
 *
 * @param {LostFoundDetailClientProps} props - Component props.
 * @returns {JSX.Element} The detail view.
 */
export function LostFoundDetailClient({ item }: LostFoundDetailClientProps) {
    const [selectedImage, setSelectedImage] = useState(0);
    const where = formatWhere(item);
    const nowAt = formatNowAt(item);
    const searchTerm = item.item.split(/\s+/).slice(0, 3).join(' ');
    const identifying = [item.color, item.brand].filter(Boolean).join(', ');

    return (
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
            <Link
                href="/?view=lost-found"
                className="inline-flex items-center gap-1.5 text-sm text-gray-600 hover:text-gray-900 mb-4"
            >
                <ArrowLeft className="w-4 h-4" />
                Back to Lost & Found
            </Link>

            <div className="grid gap-6 md:grid-cols-2">
                <div>
                    <div className="relative aspect-square bg-[#f6f6f6] rounded-xl overflow-hidden">
                        {item.image_urls.length > 0 ? (
                            <Image
                                src={item.image_urls[selectedImage]}
                                alt={item.item}
                                fill
                                className="object-cover"
                                sizes="(max-width: 768px) 100vw, 50vw"
                                priority
                                unoptimized
                            />
                        ) : (
                            <LostFoundPlaceholder item={item} />
                        )}
                        {item.status === 'resolved' && (
                            <div className="absolute inset-0 bg-black/50 flex items-center justify-center">
                                <span className="bg-gray-900 text-white px-5 py-2 rounded-lg text-xl font-bold">
                                    {item.kind === 'found'
                                        ? 'Returned'
                                        : 'Found'}
                                </span>
                            </div>
                        )}
                    </div>
                    {item.image_urls.length > 1 && (
                        <div className="mt-3 flex gap-2 overflow-x-auto">
                            {item.image_urls.map((url, index) => (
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
                        <div className="flex items-center gap-2">
                            <LostFoundBadge kind={item.kind} />
                            <span className="text-sm text-gray-500">
                                {LOST_FOUND_CATEGORY_LABELS[item.category]}
                            </span>
                        </div>
                        <h1 className="mt-2 text-2xl font-bold text-gray-900">
                            {item.item}
                        </h1>
                        {identifying && (
                            <p className="mt-1 text-sm text-gray-600 capitalize">
                                {identifying}
                            </p>
                        )}
                        <p className="mt-2 text-sm text-gray-500">
                            Posted by {item.poster.name},{' '}
                            {formatRelativeTime(item.last_posted_at)}
                        </p>
                    </div>

                    {(where || nowAt || item.happened_on) && (
                        <dl className="grid gap-3 rounded-xl border border-gray-200 bg-white p-4">
                            {where && (
                                <div className="flex gap-3">
                                    <MapPin className="w-5 h-5 text-[#b68c3d] shrink-0 mt-0.5" />
                                    <div>
                                        <dt className="text-xs text-gray-500">
                                            {item.kind === 'found'
                                                ? 'Found at'
                                                : 'Last seen'}
                                        </dt>
                                        <dd className="text-sm font-medium text-gray-900">
                                            {item.location}
                                        </dd>
                                    </div>
                                </div>
                            )}
                            {nowAt && (
                                <div className="flex gap-3">
                                    <Package className="w-5 h-5 text-[#2F6B3A] shrink-0 mt-0.5" />
                                    <div>
                                        <dt className="text-xs text-gray-500">
                                            Waiting at
                                        </dt>
                                        <dd className="text-sm font-medium text-gray-900">
                                            {item.current_location}
                                        </dd>
                                    </div>
                                </div>
                            )}
                            {item.happened_on && (
                                <div className="flex gap-3">
                                    <CalendarDays className="w-5 h-5 text-[#b68c3d] shrink-0 mt-0.5" />
                                    <div>
                                        <dt className="text-xs text-gray-500">
                                            {item.kind === 'found'
                                                ? 'Found on'
                                                : 'Lost on'}
                                        </dt>
                                        <dd className="text-sm font-medium text-gray-900">
                                            {formatDay(item.happened_on)}
                                        </dd>
                                    </div>
                                </div>
                            )}
                        </dl>
                    )}

                    {item.description && (
                        <p className="text-sm leading-relaxed text-gray-700">
                            {item.description}
                        </p>
                    )}

                    <div className="rounded-xl border border-gray-200 bg-white overflow-hidden">
                        <div className="bg-[#a07a2f]/70 px-5 py-3">
                            <h2 className="text-base font-semibold text-white">
                                {item.kind === 'found'
                                    ? 'Is this yours? Message on GroupMe'
                                    : 'Found it? Message on GroupMe'}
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
                                {item.group_share_url ? (
                                    <a
                                        href={item.group_share_url}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="text-blue-600 hover:text-blue-700 underline font-medium"
                                    >
                                        {item.group_name ??
                                            'Lost and Found, Vandy!'}
                                    </a>
                                ) : (
                                    <span className="font-semibold">
                                        {item.group_name ??
                                            'Lost and Found, Vandy!'}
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
                                    {item.poster.name}
                                </span>{' '}
                                directly
                            </li>
                        </ol>
                    </div>
                </div>
            </div>

            {item.original_text && (
                <section className="mt-8">
                    <h2 className="text-lg font-semibold text-gray-900 mb-2">
                        Original post
                    </h2>
                    <p className="whitespace-pre-wrap text-sm leading-relaxed text-gray-700 rounded-xl border border-gray-200 bg-white p-4">
                        {item.original_text}
                    </p>
                </section>
            )}
        </div>
    );
}
