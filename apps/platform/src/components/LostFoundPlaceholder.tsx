import {
    Backpack,
    Gem,
    GlassWater,
    Glasses,
    Headphones,
    IdCard,
    KeyRound,
    Laptop,
    Package,
    Shirt,
    Smartphone,
    Wallet,
    type LucideIcon,
} from 'lucide-react';
import type { LostFoundCategory, LostFoundItem } from '@reusevu/shared-types';
import { formatWhere } from '@/lib/utils/lostFound';

/**
 * Icon drawn for each category on items without a photo.
 */
export const LOST_FOUND_CATEGORY_ICONS: Record<LostFoundCategory, LucideIcon> =
    {
        earbuds: Headphones,
        keys: KeyRound,
        id_card: IdCard,
        wallet: Wallet,
        phone: Smartphone,
        electronics: Laptop,
        water_bottle: GlassWater,
        jewelry: Gem,
        glasses: Glasses,
        bag: Backpack,
        clothing: Shirt,
        other: Package,
    };

/**
 * Faint tints of the Found and Lost badge colors, so a mixed feed can be
 * scanned for one or the other without reading every badge.
 */
const PAPER = { found: '#E6EFE3', lost: '#F4ECDC' } as const;

interface LostFoundPlaceholderProps {
    item: LostFoundItem;
    /** Show where it was found or lost under the icon. */
    showWhere?: boolean;
}

/**
 * Stand-in artwork for a lost or found item without a photo: the category
 * icon large, with where it was found or lost beneath it.
 *
 * Lost items rarely have photos, so this is what most of them show. The
 * icon answers "is this my thing?" at a glance; the place answers "where?".
 *
 * @param {LostFoundPlaceholderProps} props - Component props.
 * @returns {JSX.Element} The placeholder, filling its positioned parent.
 */
export function LostFoundPlaceholder({
    item,
    showWhere = true,
}: LostFoundPlaceholderProps) {
    const Icon = LOST_FOUND_CATEGORY_ICONS[item.category];
    const where = formatWhere(item);

    return (
        <div
            className="absolute inset-0 flex flex-col items-center justify-center gap-3 px-6 text-center"
            style={{ backgroundColor: PAPER[item.kind] }}
        >
            <div className="flex h-20 w-20 items-center justify-center rounded-full bg-white shadow-sm">
                <Icon
                    className="h-10 w-10 text-gray-800"
                    strokeWidth={1.5}
                    aria-hidden="true"
                />
            </div>
            {showWhere && where && (
                <p className="max-w-full text-sm font-medium leading-snug text-gray-700 line-clamp-2">
                    {where}
                </p>
            )}
        </div>
    );
}
