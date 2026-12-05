'use client';

import { useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import {
    Bookmark,
    ChevronDown,
    ChevronUp,
    Mail,
    MapPin,
    ShieldCheck,
    Trash2,
} from 'lucide-react';
import { useFavorites } from '@/context/FavoritesContext';
import { useRouter } from 'next/navigation';
import type { Listing } from '@reusevu/shared-types';
import { getListingUrlId } from '@/lib/utils/listings';
import { GroupMeInstructions } from '@/components/GroupMeInstructions';
import { UserAvatar } from '@/components/UserAvatar';

function groupBySeller(listings: Listing[]): Map<string, Listing[]> {
    const grouped = new Map<string, Listing[]>();

    listings.forEach((listing) => {
        const sellerId = listing.user_id || 'unknown';
        if (!grouped.has(sellerId)) {
            grouped.set(sellerId, []);
        }
        grouped.get(sellerId)!.push(listing);
    });

    return grouped;
}

function getSearchPreview(title: string): string {
    return title.trim().split(/\s+/).slice(0, 4).join(' ');
}

function SavedItemCard({
    listing,
    onRemove,
}: {
    listing: Listing;
    onRemove: (id: string) => void;
}) {
    const router = useRouter();
    const [showContactInfo, setShowContactInfo] = useState(false);

    const handleCardClick = () => {
        const urlId = getListingUrlId(listing.source_id);
        router.push(`/listing/${urlId}`);
    };

    const searchPreview = getSearchPreview(listing.title);
    const sellerName = listing.user_name || 'Seller';
    const isDirectListing =
        listing.contact_details ||
        listing.vanderbiltEmail ||
        listing.source_id?.startsWith('98');

    const postedDate = new Date(listing.created_at * 1000).toLocaleDateString(
        'en-US',
        { month: 'short', day: 'numeric', year: 'numeric' }
    );

    return (
        <div className="overflow-hidden rounded-xl border border-[#e7e4dd] bg-white">
            <div
                className="flex cursor-pointer gap-4 p-4 transition-colors hover:bg-[#faf9f6]"
                onClick={handleCardClick}
            >
                <div className="relative h-20 w-20 shrink-0 overflow-hidden rounded-lg bg-[#f3f1ec] sm:h-24 sm:w-24">
                    {listing.image_urls && listing.image_urls.length > 0 ? (
                        <Image
                            src={listing.image_urls[0]}
                            alt={listing.title}
                            fill
                            className="object-cover"
                            sizes="96px"
                            unoptimized
                        />
                    ) : (
                        <div className="flex h-full w-full items-center justify-center text-xs text-[#8a847c]">
                            No photo
                        </div>
                    )}
                </div>

                <div className="min-w-0 flex-1">
                    <div className="flex items-start justify-between gap-2">
                        <h3 className="line-clamp-2 text-sm font-semibold text-[#161513] sm:text-base">
                            {listing.title}
                        </h3>
                        <button
                            type="button"
                            onClick={(e) => {
                                e.stopPropagation();
                                onRemove(listing.id);
                            }}
                            className="shrink-0 rounded-full p-1.5 text-[#8a847c] transition-colors hover:bg-[#fef3f2] hover:text-[#b42318]"
                            aria-label="Remove from saved items"
                        >
                            <Trash2 className="h-4 w-4" />
                        </button>
                    </div>

                    <div className="mt-1 font-display text-base font-semibold tabular-nums text-[#161513]">
                        {listing.price === 0
                            ? 'Free'
                            : listing.price
                              ? `$${listing.price.toLocaleString()}`
                              : 'Best Offer'}
                    </div>

                    <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#8a847c]">
                        {listing.group_name && (
                            <span className="inline-flex items-center gap-1">
                                <MapPin className="h-3 w-3" />
                                {listing.group_name}
                            </span>
                        )}
                        <span>Posted {postedDate}</span>
                        {listing.condition && (
                            <span className="capitalize">
                                {listing.condition.replace(/-/g, ' ')}
                            </span>
                        )}
                    </div>
                </div>
            </div>

            {isDirectListing && (
                <div className="border-t border-[#e7e4dd]">
                    <button
                        type="button"
                        onClick={(e) => {
                            e.stopPropagation();
                            setShowContactInfo(!showContactInfo);
                        }}
                        className="flex w-full items-center justify-between px-4 py-3 text-sm font-medium text-[#161513] transition-colors hover:bg-[#faf9f6]"
                    >
                        <span className="flex items-center gap-2">
                            <Mail className="h-4 w-4 text-[#967028]" />
                            Contact seller
                        </span>
                        {showContactInfo ? (
                            <ChevronUp className="h-4 w-4 text-[#8a847c]" />
                        ) : (
                            <ChevronDown className="h-4 w-4 text-[#8a847c]" />
                        )}
                    </button>

                    {showContactInfo && (
                        <div className="space-y-2.5 border-t border-[#e7e4dd] bg-[#faf9f6] px-4 py-3.5 text-sm text-[#57534e]">
                            {listing.vanderbiltEmail && (
                                <div className="flex items-center gap-2">
                                    <span className="font-medium text-[#161513]">
                                        Email:
                                    </span>
                                    <a
                                        href={`mailto:${listing.vanderbiltEmail}`}
                                        className="font-medium text-[#967028] underline underline-offset-2 hover:text-[#161513]"
                                        onClick={(e) => e.stopPropagation()}
                                    >
                                        {listing.vanderbiltEmail}
                                    </a>
                                </div>
                            )}
                            {listing.contact_details &&
                                listing.contact_details.trim() !== '' &&
                                listing.contact_details.trim() !==
                                    '**redacted**' && (
                                    <div className="flex gap-2">
                                        <span className="font-medium text-[#161513]">
                                            Note:
                                        </span>
                                        <span className="whitespace-pre-wrap">
                                            {listing.contact_details}
                                        </span>
                                    </div>
                                )}
                            {!listing.vanderbiltEmail &&
                                (!listing.contact_details ||
                                    listing.contact_details.trim() === '' ||
                                    listing.contact_details.trim() ===
                                        '**redacted**') && (
                                    <p className="text-xs text-[#57534e]">
                                        Search for{' '}
                                        <span className="font-semibold text-[#161513]">
                                            {listing.user_name}
                                        </span>{' '}
                                        in Vanderbilt Outlook to arrange pickup.
                                    </p>
                                )}
                        </div>
                    )}
                </div>
            )}

            {!isDirectListing && (
                <div className="border-t border-[#e7e4dd]">
                    <GroupMeInstructions
                        listing={listing}
                        sellerName={sellerName}
                        searchPreview={searchPreview}
                        compact
                        stopPropagation
                    />
                </div>
            )}
        </div>
    );
}

function SellerGroup({
    seller,
    listings,
    onRemoveItem,
}: {
    seller: { name: string; user_id: string; avatar_url?: string };
    listings: Listing[];
    onRemoveItem: (id: string) => void;
}) {
    const subtotal = listings.reduce((sum, listing) => {
        return sum + (listing.price || 0);
    }, 0);

    return (
        <section className="rounded-2xl border border-[#e7e4dd] bg-white p-4 sm:p-5">
            <div className="mb-4 flex items-center justify-between gap-3 border-b border-[#e7e4dd] pb-3.5">
                <div className="flex items-center gap-3 min-w-0">
                    <UserAvatar
                        name={seller.name}
                        imageUrl={seller.avatar_url}
                        size="sm"
                    />
                    <div className="min-w-0">
                        <h2 className="truncate text-sm font-semibold text-[#161513]">
                            {seller.name}
                        </h2>
                        <p className="text-xs text-[#8a847c]">
                            {listings.length}{' '}
                            {listings.length === 1 ? 'item' : 'items'}
                        </p>
                    </div>
                </div>
                {subtotal > 0 && (
                    <div className="text-right">
                        <p className="text-[11px] text-[#8a847c]">Subtotal</p>
                        <p className="font-display text-sm font-semibold tabular-nums text-[#161513]">
                            ${subtotal.toLocaleString()}
                        </p>
                    </div>
                )}
            </div>

            <div className="space-y-3">
                {listings.map((listing) => (
                    <SavedItemCard
                        key={listing.id}
                        listing={listing}
                        onRemove={onRemoveItem}
                    />
                ))}
            </div>
        </section>
    );
}

/**
 * Saved items page (mounted at /cart for URL backwards-compatibility),
 * grouped by seller with campus meetup guidance.
 */
export default function CartPage() {
    const { favorites, loading, removeFromFavorites } = useFavorites();
    const sellerGroups = groupBySeller(favorites);
    const total = favorites.reduce((sum, listing) => {
        return sum + (listing.price || 0);
    }, 0);

    if (loading) {
        return (
            <div className="flex min-h-[60vh] items-center justify-center">
                <div className="h-8 w-8 animate-spin rounded-full border-2 border-[#e7e4dd] border-t-[#967028]" />
            </div>
        );
    }

    if (favorites.length === 0) {
        return (
            <div className="mx-auto flex min-h-[65vh] max-w-md items-center justify-center px-4 py-12">
                <div className="w-full rounded-2xl border border-[#e7e4dd] bg-white p-8 text-center">
                    <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full border border-[#e7e4dd] bg-[#faf9f6] text-[#967028]">
                        <Bookmark className="h-5 w-5" />
                    </div>
                    <h1 className="font-display text-xl font-semibold text-[#161513]">
                        No saved items yet
                    </h1>
                    <p className="mt-2 text-sm text-[#57534e]">
                        Tap the heart icon on any listing to keep track of it
                        here and contact sellers when you&apos;re ready.
                    </p>
                    <Link
                        href="/"
                        className="mt-6 inline-flex items-center rounded-full bg-[#161513] px-6 py-2.5 text-sm font-medium text-white transition-colors hover:bg-[#2a2825]"
                    >
                        Browse marketplace
                    </Link>
                </div>
            </div>
        );
    }

    return (
        <div className="mx-auto max-w-4xl px-4 py-6 sm:px-6 sm:py-8">
            <div className="mb-6 flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
                <div>
                    <h1 className="font-display text-2xl font-semibold tracking-[-0.02em] text-[#161513]">
                        Saved items
                    </h1>
                    <p className="mt-1 text-sm text-[#57534e]">
                        {favorites.length}{' '}
                        {favorites.length === 1 ? 'listing' : 'listings'} saved
                        &middot; Grouped by seller for easy campus pickup.
                    </p>
                </div>
                {total > 0 && (
                    <div className="text-left sm:text-right">
                        <p className="text-xs text-[#8a847c]">
                            Estimated total
                        </p>
                        <p className="font-display text-xl font-semibold tabular-nums text-[#161513]">
                            ${total.toLocaleString()}
                        </p>
                    </div>
                )}
            </div>

            <div className="space-y-5">
                {Array.from(sellerGroups.entries()).map(
                    ([sellerId, listings]) => {
                        const seller = {
                            name: listings[0].user_name || 'Seller',
                            user_id: listings[0].user_id || sellerId,
                            avatar_url: listings[0].user_avatar_url,
                        };
                        return (
                            <SellerGroup
                                key={sellerId}
                                seller={seller}
                                listings={listings}
                                onRemoveItem={removeFromFavorites}
                            />
                        );
                    }
                )}
            </div>

            <div className="mt-6 flex items-start gap-3 rounded-2xl border border-[#e8d7b4] bg-[#fbf6ea] p-4 text-xs leading-relaxed text-[#57534e]">
                <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#967028]" />
                <p>
                    <span className="font-semibold text-[#161513]">
                        In-person campus pickup:
                    </span>{' '}
                    ReuseVU does not process payments. Meet in a public spot
                    such as Rand, Commons, or Stevenson and check the item
                    before paying.
                </p>
            </div>
        </div>
    );
}
