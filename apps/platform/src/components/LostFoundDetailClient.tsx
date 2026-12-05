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

function formatDay(isoDate: string): string {
    return new Date(`${isoDate}T00:00:00Z`).toLocaleDateString('en-US', {
        weekday: 'short',
        month: 'short',
        day: 'numeric',
        timeZone: 'UTC',
    });
}

/**
 * Detail page for one lost or found item.
 */
export function LostFoundDetailClient({ item }: LostFoundDetailClientProps) {
    const [selectedImage, setSelectedImage] = useState(0);
    const where = formatWhere(item);
    const nowAt = formatNowAt(item);
    const searchTerm = item.item.split(/\s+/).slice(0, 3).join(' ');
    const identifying = [item.color, item.brand].filter(Boolean).join(', ');
    const showDescription =
        item.description &&
        item.description.trim().toLowerCase() !==
            (item.original_text ?? '').trim().toLowerCase();

    const linkClass =
        'font-medium text-[#967028] underline decoration-[#cfae70] underline-offset-2 transition-colors hover:text-[#161513]';

    return (
        <div className="mx-auto max-w-5xl px-4 py-6 sm:px-6 lg:px-8">
            <Link
                href="/?view=lost-found"
                className="mb-5 inline-flex items-center gap-1.5 text-sm font-medium text-[#57534e] transition-colors hover:text-[#161513]"
            >
                <ArrowLeft className="h-4 w-4" />
                Back to Lost &amp; Found
            </Link>

            <div className="grid gap-7 md:grid-cols-2 lg:gap-8">
                <div>
                    <div className="relative aspect-square overflow-hidden rounded-2xl border border-[#e7e4dd] bg-[#f3f1ec]">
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
                            <div className="absolute inset-0 flex items-center justify-center bg-[#161513]/50 backdrop-blur-[1px]">
                                <span className="rounded-full bg-[#161513] px-5 py-2 font-display text-sm font-semibold uppercase tracking-[0.14em] text-white">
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
                        <div className="flex items-center gap-2">
                            <LostFoundBadge kind={item.kind} />
                            <span className="text-xs font-medium text-[#8a847c]">
                                {LOST_FOUND_CATEGORY_LABELS[item.category]}
                            </span>
                        </div>
                        <h1 className="mt-2 font-display text-2xl font-semibold leading-snug tracking-[-0.02em] text-[#161513]">
                            {item.item}
                        </h1>
                        {identifying && (
                            <p className="mt-1 text-sm capitalize text-[#57534e]">
                                {identifying}
                            </p>
                        )}
                        <p className="mt-2 text-xs text-[#8a847c]">
                            Posted by{' '}
                            <span className="font-medium text-[#57534e]">
                                {item.poster.name}
                            </span>{' '}
                            &middot; {formatRelativeTime(item.last_posted_at)}
                        </p>
                    </div>

                    {(where || nowAt || item.happened_on) && (
                        <dl className="grid gap-3.5 rounded-2xl border border-[#e7e4dd] bg-white p-5">
                            {where && (
                                <div className="flex gap-3">
                                    <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[#967028]" />
                                    <div>
                                        <dt className="text-xs text-[#8a847c]">
                                            {item.kind === 'found'
                                                ? 'Found at'
                                                : 'Last seen'}
                                        </dt>
                                        <dd className="text-sm font-medium text-[#161513]">
                                            {item.location}
                                        </dd>
                                    </div>
                                </div>
                            )}
                            {nowAt && (
                                <div className="flex gap-3">
                                    <Package className="mt-0.5 h-4 w-4 shrink-0 text-[#265d34]" />
                                    <div>
                                        <dt className="text-xs text-[#8a847c]">
                                            Waiting at
                                        </dt>
                                        <dd className="text-sm font-medium text-[#161513]">
                                            {item.current_location}
                                        </dd>
                                    </div>
                                </div>
                            )}
                            {item.happened_on && (
                                <div className="flex gap-3">
                                    <CalendarDays className="mt-0.5 h-4 w-4 shrink-0 text-[#967028]" />
                                    <div>
                                        <dt className="text-xs text-[#8a847c]">
                                            {item.kind === 'found'
                                                ? 'Found on'
                                                : 'Lost on'}
                                        </dt>
                                        <dd className="text-sm font-medium text-[#161513]">
                                            {formatDay(item.happened_on)}
                                        </dd>
                                    </div>
                                </div>
                            )}
                        </dl>
                    )}

                    {showDescription && (
                        <p className="text-sm leading-relaxed text-[#57534e]">
                            {item.description}
                        </p>
                    )}

                    <div className="overflow-hidden rounded-2xl border border-[#e7e4dd] bg-white">
                        <div className="bg-[#161513] px-5 py-3.5">
                            <h2 className="font-display text-sm font-semibold text-white">
                                {item.kind === 'found'
                                    ? 'Is this yours? Message on GroupMe'
                                    : 'Found it? Message on GroupMe'}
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
                                    {item.group_share_url ? (
                                        <a
                                            href={item.group_share_url}
                                            target="_blank"
                                            rel="noopener noreferrer"
                                            className={linkClass}
                                        >
                                            {item.group_name ??
                                                'Lost and Found, Vandy!'}
                                        </a>
                                    ) : (
                                        <span className="font-semibold text-[#161513]">
                                            {item.group_name ??
                                                'Lost and Found, Vandy!'}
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
                                        {item.poster.name}
                                    </span>{' '}
                                    directly
                                </span>
                            </li>
                        </ol>
                    </div>
                </div>
            </div>

            {item.original_text && (
                <section className="mt-8">
                    <h2 className="mb-2.5 text-xs font-semibold uppercase tracking-[0.1em] text-[#8a847c]">
                        Original GroupMe post
                    </h2>
                    <p className="whitespace-pre-wrap rounded-2xl border border-[#e7e4dd] bg-white p-5 text-sm leading-relaxed text-[#57534e]">
                        {item.original_text}
                    </p>
                </section>
            )}
        </div>
    );
}
