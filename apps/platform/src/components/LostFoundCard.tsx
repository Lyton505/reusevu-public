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
 *
 * @param {LostFoundCardProps} props - Component props.
 * @returns {JSX.Element} The card, linking to the item's detail page.
 */
export function LostFoundCard({ item, priority = false }: LostFoundCardProps) {
    const where = formatWhere(item);
    const nowAt = formatNowAt(item);
    const photo = item.image_urls[0];

    return (
        <Link
            href={`/lost-found/${item.id}`}
            className="group flex flex-col bg-white rounded-xl overflow-hidden border border-gray-200 shadow-sm hover:shadow-md transition-shadow duration-200"
        >
            <div className="relative aspect-square bg-[#f6f6f6]">
                {photo ? (
                    <Image
                        src={photo}
                        alt={item.item}
                        fill
                        className="object-cover"
                        sizes="(max-width: 768px) 50vw, 25vw"
                        priority={priority}
                        unoptimized
                    />
                ) : (
                    <LostFoundPlaceholder item={item} showWhere={false} />
                )}
                <span className="absolute top-2 left-2">
                    <LostFoundBadge kind={item.kind} />
                </span>
            </div>

            <div className="flex flex-col gap-1.5 p-3 md:p-4 flex-1">
                <h3 className="font-semibold text-gray-900 line-clamp-2 group-hover:text-gray-700 transition-colors">
                    {item.item}
                </h3>
                {where && (
                    <p className="flex items-start gap-1.5 text-sm text-gray-600">
                        <MapPin className="w-4 h-4 mt-0.5 text-gray-400 shrink-0" />
                        <span className="line-clamp-2">{where}</span>
                    </p>
                )}
                {nowAt && (
                    <p className="flex items-start gap-1.5 text-sm font-medium text-[#2F6B3A]">
                        <Package className="w-4 h-4 mt-0.5 shrink-0" />
                        <span className="line-clamp-2">{nowAt}</span>
                    </p>
                )}
                <p className="mt-auto pt-1 text-xs text-gray-500">
                    {formatRelativeTime(item.last_posted_at)}
                </p>
            </div>
        </Link>
    );
}
