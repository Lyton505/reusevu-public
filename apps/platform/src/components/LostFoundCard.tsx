'use client';

import Link from 'next/link';
import Image from 'next/image';
import { MapPin, Package } from 'lucide-react';
import type { LostFoundItem } from '@reusevu/shared-types';
import { formatNowAt, formatWhere } from '@/lib/utils/lostFound';
import { formatRelativeTime } from '@/lib/utils/time';
import { LostFoundBadge } from '@/components/LostFoundBadge';
import { LostFoundPlaceholder } from '@/components/LostFoundPlaceholder';

interface LostFoundCardProps {
    item: LostFoundItem;
    priority?: boolean;
}

/**
 * Card for one item in the Lost & Found feed.
 */
export function LostFoundCard({ item, priority = false }: LostFoundCardProps) {
    const where = formatWhere(item);
    const nowAt = formatNowAt(item);
    const photo = item.image_urls[0];

    return (
        <Link
            href={`/lost-found/${item.id}`}
            className="group flex flex-col overflow-hidden rounded-xl border border-[#e7e4dd] bg-white transition-all duration-200 hover:border-[#d4cfc4] hover:shadow-[0_8px_24px_rgba(22,21,19,0.06)]"
        >
            <div className="relative aspect-square overflow-hidden bg-[#f3f1ec]">
                {photo ? (
                    <Image
                        src={photo}
                        alt={item.item}
                        fill
                        className="object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                        sizes="(max-width: 768px) 50vw, 25vw"
                        priority={priority}
                        unoptimized
                    />
                ) : (
                    <LostFoundPlaceholder item={item} showWhere={false} />
                )}
                <div
                    className="pointer-events-none absolute inset-0 border-b border-black/[0.06]"
                    aria-hidden="true"
                />
                <span className="absolute left-2.5 top-2.5">
                    <LostFoundBadge kind={item.kind} />
                </span>
            </div>

            <div className="flex flex-1 flex-col gap-1.5 p-3 sm:p-3.5">
                <h3 className="line-clamp-2 text-sm font-semibold leading-snug text-[#161513] transition-colors group-hover:text-[#967028]">
                    {item.item}
                </h3>
                {where && (
                    <p className="flex items-start gap-1.5 text-xs leading-relaxed text-[#57534e]">
                        <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#8a847c]" />
                        <span className="line-clamp-2">{where}</span>
                    </p>
                )}
                {nowAt && (
                    <p className="flex items-start gap-1.5 text-xs font-medium leading-relaxed text-[#265d34]">
                        <Package className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                        <span className="line-clamp-2">{nowAt}</span>
                    </p>
                )}
                <p className="mt-auto pt-2 text-[11px] text-[#8a847c]">
                    {formatRelativeTime(item.last_posted_at)}
                </p>
            </div>
        </Link>
    );
}
