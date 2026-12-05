'use client';

import { useState, type ReactNode, type MouseEvent } from 'react';
import { ChevronDown, ChevronUp, MessageSquare } from 'lucide-react';
import type { Listing } from '@reusevu/shared-types';
import {
    MARKETPLACE_GROUP_JOIN_URL,
    MARKETPLACE_GROUP_NAME,
} from '@/lib/constants/groupme';

interface GroupMeInstructionsProps {
    listing: Listing;
    sellerName: string;
    searchPreview: string;
    compact?: boolean;
    stopPropagation?: boolean;
    defaultExpanded?: boolean;
}

/**
 * Collapsible "How to reach seller on GroupMe" instructions styled cleanly
 * with the unified ReuseVU design tokens.
 */
export function GroupMeInstructions({
    listing,
    sellerName,
    searchPreview,
    compact = false,
    stopPropagation = false,
    defaultExpanded = false,
}: GroupMeInstructionsProps) {
    const [isExpanded, setIsExpanded] = useState(defaultExpanded);

    const handleNestedClick = (event: MouseEvent): void => {
        if (stopPropagation) {
            event.stopPropagation();
        }
    };

    const linkClassName =
        'font-medium text-[#967028] underline decoration-[#cfae70] underline-offset-2 transition-colors hover:text-[#161513]';

    const steps: ReactNode[] = [
        <>
            Join{' '}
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
                Open the source group:{' '}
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
                Open{' '}
                <a
                    href="https://groupme.com"
                    target="_blank"
                    rel="noopener noreferrer"
                    className={linkClassName}
                    onClick={handleNestedClick}
                >
                    GroupMe.com
                </a>{' '}
                and select{' '}
                <span className="font-semibold text-[#161513]">
                    {listing.group_name || "the seller's group"}
                </span>
            </>
        );
    }

    steps.push(
        <>
            Search for &quot;
            <span className="font-semibold text-[#161513]">
                {searchPreview}
            </span>
            &quot; or message{' '}
            <span className="font-semibold text-[#161513]">{sellerName}</span>{' '}
            directly to arrange campus pickup
        </>
    );

    return (
        <>
            <button
                type="button"
                onClick={(event) => {
                    handleNestedClick(event);
                    setIsExpanded(!isExpanded);
                }}
                className={`flex w-full items-center justify-between ${
                    compact ? 'px-4 py-3' : 'px-5 py-3.5'
                } text-sm font-medium text-[#161513] transition-colors hover:bg-[#faf9f6]`}
            >
                <span className="flex items-center gap-2">
                    <MessageSquare className="h-4 w-4 text-[#967028]" />
                    How to reach seller on GroupMe
                </span>
                {isExpanded ? (
                    <ChevronUp className="h-4 w-4 text-[#8a847c]" />
                ) : (
                    <ChevronDown className="h-4 w-4 text-[#8a847c]" />
                )}
            </button>

            {isExpanded && (
                <div
                    className={`${
                        compact ? 'px-4 pb-4' : 'px-5 pb-5'
                    } border-t border-[#e7e4dd] bg-[#faf9f6] pt-4`}
                >
                    <ol className="space-y-2.5 text-sm text-[#57534e]">
                        {steps.map((step, index) => (
                            <li
                                key={index}
                                className="flex items-start gap-2.5"
                            >
                                <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#161513] text-[11px] font-semibold tabular-nums text-white">
                                    {index + 1}
                                </span>
                                <span className="leading-relaxed">{step}</span>
                            </li>
                        ))}
                    </ol>
                </div>
            )}
        </>
    );
}
