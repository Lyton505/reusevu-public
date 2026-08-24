'use client';

import { useState, type ReactNode, type MouseEvent } from 'react';
import { ChevronDown, ChevronUp } from 'lucide-react';
import type { Listing } from '@reusevu/shared-types';
import {
    MARKETPLACE_GROUP_JOIN_URL,
    MARKETPLACE_GROUP_NAME,
} from '@/lib/constants/groupme';

interface GroupMeInstructionsProps {
    /** The listing the buyer wants to ask about. */
    listing: Listing;
    /** Display name of the seller, already resolved by the caller. */
    sellerName: string;
    /** Shortened listing title used as the GroupMe search term. */
    searchPreview: string;
    /**
     * Tighten the padding. Used by the cart, where the block sits inside a
     * narrower card than on the listing detail page.
     */
    compact?: boolean;
    /**
     * Stop click events bubbling to an enclosing clickable element. The cart
     * renders this inside a card that navigates on click.
     */
    stopPropagation?: boolean;
}

/**
 * Collapsible "How to reach seller on GroupMe" instructions.
 *
 * Listings are ingested from more than one GroupMe group, so the second step
 * links to whichever group actually holds the item, using the share URL the
 * API resolves per listing. The first step always points at the ReUseVU
 * Marketplace group, which is the group we want buyers to end up in.
 *
 * @param {GroupMeInstructionsProps} props - Component props.
 * @returns {JSX.Element} The collapsible instructions block.
 */
export function GroupMeInstructions({
    listing,
    sellerName,
    searchPreview,
    compact = false,
    stopPropagation = false,
}: GroupMeInstructionsProps) {
    const [isExpanded, setIsExpanded] = useState(false);

    /**
     * Swallow the click when this block is nested inside a clickable card.
     *
     * @param {MouseEvent} event - The originating click event.
     * @returns {void}
     */
    const handleNestedClick = (event: MouseEvent): void => {
        if (stopPropagation) {
            event.stopPropagation();
        }
    };

    const linkClassName =
        'text-blue-600 hover:text-blue-700 underline font-medium';

    // Built as a list so the step numbers stay correct no matter which
    // branches apply, rather than being hand-computed per item.
    const steps: ReactNode[] = [
        <>
            First join this group:{' '}
            <a
                href={MARKETPLACE_GROUP_JOIN_URL}
                target="_blank"
                rel="noopener noreferrer"
                className={linkClassName}
                onClick={handleNestedClick}
            >
                {MARKETPLACE_GROUP_NAME}
            </a>
        </>,
    ];

    if (listing.group_share_url) {
        steps.push(
            <>
                Then join the group with the item:{' '}
                <a
                    href={listing.group_share_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={linkClassName}
                    onClick={handleNestedClick}
                >
                    {listing.group_name || "Seller's Group"}
                </a>
            </>
        );
    } else {
        steps.push(
            <>
                Then go to{' '}
                <a
                    href="https://groupme.com"
                    target="_blank"
                    rel="noopener noreferrer"
                    className={linkClassName}
                    onClick={handleNestedClick}
                >
                    GroupMe.com
                </a>
            </>,
            <>
                Choose the GroupMe called{' '}
                <span className="font-semibold">
                    {listing.group_name || "the seller's group"}
                </span>
            </>
        );
    }

    steps.push(
        <>
            Search for "
            <span className="font-semibold">{searchPreview}</span>" by{' '}
            <span className="font-semibold">{sellerName}</span>
        </>,
        <>Reach out to the seller and arrange pickup</>
    );

    return (
        <>
            <button
                onClick={(event) => {
                    handleNestedClick(event);
                    setIsExpanded(!isExpanded);
                }}
                className={`w-full flex items-center justify-between ${
                    compact ? 'px-4 py-3' : 'px-6 py-4'
                } text-sm font-medium text-gray-700 hover:bg-gray-50 transition-colors`}
            >
                <span className="flex items-center gap-2">
                    <svg
                        className="w-4 h-4"
                        viewBox="0 0 24 24"
                        fill="currentColor"
                    >
                        <path d="M12 0C5.373 0 0 5.373 0 12s5.373 12 12 12 12-5.373 12-12S18.627 0 12 0zm6 16h-5v5h-2v-5H6v-2h5V9h2v5h5v2z" />
                    </svg>
                    How to reach seller on GroupMe
                </span>
                {isExpanded ? (
                    <ChevronUp className="w-4 h-4" />
                ) : (
                    <ChevronDown className="w-4 h-4" />
                )}
            </button>

            {isExpanded && (
                <div
                    className={`${
                        compact ? 'px-4 pb-4' : 'px-6 pb-6'
                    } bg-blue-50 border-t border-blue-100`}
                >
                    <ol className="space-y-2 text-sm text-gray-700 mt-3">
                        {steps.map((step, index) => (
                            <li key={index} className="flex gap-2">
                                <span className="font-semibold text-blue-600 shrink-0">
                                    {index + 1}.
                                </span>
                                <span>{step}</span>
                            </li>
                        ))}
                    </ol>
                </div>
            )}
        </>
    );
}
