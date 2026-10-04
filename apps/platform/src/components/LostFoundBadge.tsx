import type { LostFoundKind } from '@reusevu/shared-types';

interface LostFoundBadgeProps {
    kind: LostFoundKind;
}

/**
 * Lost or Found tag. Lost and found items share one feed, so every card
 * says which it is: green for found (someone has it), amber for lost
 * (someone is looking).
 *
 * @param {LostFoundBadgeProps} props - Component props.
 * @returns {JSX.Element} The badge.
 */
export function LostFoundBadge({ kind }: LostFoundBadgeProps) {
    return (
        <span
            className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                kind === 'found'
                    ? 'bg-[#DDEBDC] text-[#2F6B3A]'
                    : 'bg-[#F6E7C8] text-[#8A5A00]'
            }`}
        >
            {kind === 'found' ? 'Found' : 'Lost'}
        </span>
    );
}
