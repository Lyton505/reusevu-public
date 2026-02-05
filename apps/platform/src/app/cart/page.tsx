'use client';

import { useState } from 'react';
import Image from 'next/image';
import { Heart, ChevronDown, ChevronUp, Trash2 } from 'lucide-react';
import { useFavorites } from '@/context/FavoritesContext';
import { useRouter } from 'next/navigation';
import type { Listing } from '@reusevu/shared-types';
import { getListingUrlId } from '@/lib/utils/listings';

/**
 * Group listings by seller
 * @param listings - Array of listings to group
 * @returns Map of seller ID to their listings
 */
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

/**
 * Get first 4 words from title for GroupMe search
 * @param title - Listing title
 * @returns First 4 words
 */
function getSearchPreview(title: string): string {
    const words = title.trim().split(/\s+/);
    return words.slice(0, 4).join(' ');
}

/**
 * Individual cart item component
 */
function CartItem({
    listing,
    onRemove,
}: {
    listing: Listing;
    onRemove: (id: string) => void;
}) {
    const router = useRouter();
    const [showGroupMeInstructions, setShowGroupMeInstructions] =
        useState(false);
    const [showContactInfo, setShowContactInfo] = useState(false);

    const handleCardClick = () => {
        const urlId = getListingUrlId(listing.source_id);
        router.push(`/listing/${urlId}`);
    };

    const searchPreview = getSearchPreview(listing.title);
    const sellerName = listing.user_name || 'Seller';

    // Check if this is a direct listing (has contact details or starts with 98)
    const isDirectListing =
        listing.contact_details ||
        listing.vanderbiltEmail ||
        listing.source_id?.startsWith('98');

    // Format created_at timestamp to readable date
    const postedDate = new Date(listing.created_at * 1000).toLocaleDateString(
        'en-US',
        {
            month: 'short',
            day: 'numeric',
            year: 'numeric',
        }
    );

    return (
        <div className="bg-white border border-gray-200 rounded-lg overflow-hidden">
            {/* Main Item Row */}
            <div
                className="flex gap-4 p-4 cursor-pointer hover:bg-gray-50 transition-colors"
                onClick={handleCardClick}
            >
                {/* Image */}
                <div className="relative w-24 h-24 shrink-0 bg-gray-100 rounded-lg overflow-hidden">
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
                        <div className="w-full h-full flex items-center justify-center text-gray-400">
                            No image
                        </div>
                    )}
                </div>

                {/* Details */}
                <div className="flex-1 min-w-0">
                    <h3 className="font-semibold text-gray-900 line-clamp-2 mb-1">
                        {listing.title}
                    </h3>

                    {listing.group_name && (
                        <p className="text-xs text-gray-500 mb-1">
                            📍 {listing.group_name}
                        </p>
                    )}

                    <p className="text-xs text-gray-500 mb-2">
                        Posted {postedDate}
                    </p>

                    {listing.condition && (
                        <p className="text-sm text-gray-500 capitalize mb-2">
                            Condition: {listing.condition}
                        </p>
                    )}

                    {/* Price */}
                    <div className="text-lg font-bold text-gray-900">
                        {listing.price === 0
                            ? 'Free'
                            : listing.price
                              ? `$${listing.price.toLocaleString()}`
                              : 'Best Offer'}
                    </div>
                </div>

                {/* Remove Button */}
                <button
                    onClick={(e) => {
                        e.stopPropagation();
                        onRemove(listing.id);
                    }}
                    className="shrink-0 self-start p-2 text-gray-400 hover:text-red-500 hover:bg-red-50 rounded-lg transition-colors"
                    aria-label="Remove from cart"
                >
                    <Trash2 className="w-5 h-5" />
                </button>
            </div>

            {/* Description */}
            {listing.description && (
                <div className="px-4 pb-2 border-t border-gray-100 pt-3">
                    <p className="text-sm text-gray-600 line-clamp-2">
                        {listing.description}
                    </p>
                </div>
            )}

            {/* Contact Info for Direct Listings */}
            {isDirectListing && (
                <div className="border-t border-gray-100">
                    <button
                        onClick={(e) => {
                            e.stopPropagation();
                            setShowContactInfo(!showContactInfo);
                        }}
                        className="w-full flex items-center justify-between px-4 py-3 text-sm font-medium text-gray-700 hover:bg-gray-50 transition-colors"
                    >
                        <span className="flex items-center gap-2">
                            <svg
                                className="w-4 h-4"
                                fill="none"
                                viewBox="0 0 24 24"
                                stroke="currentColor"
                            >
                                <path
                                    strokeLinecap="round"
                                    strokeLinejoin="round"
                                    strokeWidth={2}
                                    d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z"
                                />
                            </svg>
                            How to reach seller
                        </span>
                        {showContactInfo ? (
                            <ChevronUp className="w-4 h-4" />
                        ) : (
                            <ChevronDown className="w-4 h-4" />
                        )}
                    </button>

                    {showContactInfo && (
                        <div className="px-4 pb-4 bg-blue-50 border-t border-blue-100">
                            <div className="space-y-3 text-sm text-gray-700 mt-3">
                                {/* Only show Vanderbilt email - personal emails are masked by backend */}
                                {listing.vanderbiltEmail && (
                                    <div className="flex gap-2">
                                        <span className="font-semibold text-blue-600 shrink-0">
                                            Email:
                                        </span>
                                        <a
                                            href={`mailto:${listing.vanderbiltEmail}`}
                                            className="text-blue-600 hover:text-blue-700 underline"
                                            onClick={(e) => e.stopPropagation()}
                                        >
                                            {listing.vanderbiltEmail}
                                        </a>
                                    </div>
                                )}
                                {/* Contact details with personal emails masked as **redacted** */}
                                {listing.contact_details &&
                                    listing.contact_details.trim() !== '' &&
                                    listing.contact_details.trim() !==
                                        '**redacted**' && (
                                        <div className="flex gap-2">
                                            <span className="font-semibold text-blue-600 shrink-0">
                                                Contact:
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
                                        <p className="text-gray-600 italic">
                                            Seller has not provided contact
                                            information. Try searching for{' '}
                                            <span className="font-semibold">
                                                {listing.user_name}
                                            </span>{' '}
                                            in Outlook.
                                        </p>
                                    )}
                                <div className="mt-3 pt-3 border-t border-blue-200">
                                    <p className="text-xs text-blue-800">
                                        💡 This is a direct listing. Contact the
                                        seller to arrange pickup details.
                                    </p>
                                </div>
                            </div>
                        </div>
                    )}
                </div>
            )}

            {/* GroupMe Instructions Dropdown - Only for GroupMe listings */}
            {!isDirectListing && (
                <div className="border-t border-gray-100">
                    <button
                        onClick={(e) => {
                            e.stopPropagation();
                            setShowGroupMeInstructions(
                                !showGroupMeInstructions
                            );
                        }}
                        className="w-full flex items-center justify-between px-4 py-3 text-sm font-medium text-gray-700 hover:bg-gray-50 transition-colors"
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
                        {showGroupMeInstructions ? (
                            <ChevronUp className="w-4 h-4" />
                        ) : (
                            <ChevronDown className="w-4 h-4" />
                        )}
                    </button>

                    {showGroupMeInstructions && (
                        <div className="px-4 pb-4 bg-blue-50 border-t border-blue-100">
                            <ol className="space-y-2 text-sm text-gray-700 mt-3">
                                <li className="flex gap-2">
                                    <span className="font-semibold text-blue-600 shrink-0">
                                        1.
                                    </span>
                                    <span>
                                        {listing.group_share_url ? (
                                            <>
                                                Join or open the GroupMe group:{' '}
                                                <a
                                                    href={
                                                        listing.group_share_url
                                                    }
                                                    target="_blank"
                                                    rel="noopener noreferrer"
                                                    className="text-blue-600 hover:text-blue-700 underline font-medium"
                                                    onClick={(e) =>
                                                        e.stopPropagation()
                                                    }
                                                >
                                                    {listing.group_name ||
                                                        "Seller's Group"}
                                                </a>
                                            </>
                                        ) : (
                                            <>
                                                Go to{' '}
                                                <a
                                                    href="https://groupme.com"
                                                    target="_blank"
                                                    rel="noopener noreferrer"
                                                    className="text-blue-600 hover:text-blue-700 underline font-medium"
                                                    onClick={(e) =>
                                                        e.stopPropagation()
                                                    }
                                                >
                                                    GroupMe.com
                                                </a>
                                            </>
                                        )}
                                    </span>
                                </li>
                                {!listing.group_share_url && (
                                    <li className="flex gap-2">
                                        <span className="font-semibold text-blue-600 shrink-0">
                                            2.
                                        </span>
                                        <span>
                                            Choose the GroupMe called{' '}
                                            <span className="font-semibold">
                                                {listing.group_name ||
                                                    "the seller's group"}
                                            </span>
                                        </span>
                                    </li>
                                )}
                                <li className="flex gap-2">
                                    <span className="font-semibold text-blue-600 shrink-0">
                                        {listing.group_share_url ? '2' : '3'}.
                                    </span>
                                    <span>
                                        Search for "
                                        <span className="font-semibold">
                                            {searchPreview}
                                        </span>
                                        " by{' '}
                                        <span className="font-semibold">
                                            {sellerName}
                                        </span>
                                    </span>
                                </li>
                                <li className="flex gap-2">
                                    <span className="font-semibold text-blue-600 shrink-0">
                                        {listing.group_share_url ? '3' : '4'}.
                                    </span>
                                    <span>
                                        Reach out to the seller and arrange
                                        pickup
                                    </span>
                                </li>
                            </ol>
                        </div>
                    )}
                </div>
            )}
        </div>
    );
}

/**
 * Seller group component showing all items from one seller
 */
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
        <div className="bg-gray-50 rounded-xl p-4 border border-gray-200">
            {/* Seller Header */}
            <div className="flex items-center gap-3 mb-4 pb-3 border-b border-gray-300">
                {seller.avatar_url && (
                    <div className="relative w-10 h-10 rounded-full overflow-hidden bg-gray-200 shrink-0">
                        <Image
                            src={seller.avatar_url}
                            alt={seller.name}
                            fill
                            className="object-cover"
                            sizes="40px"
                            unoptimized
                        />
                    </div>
                )}
                <div className="flex-1">
                    <h3 className="font-semibold text-gray-900">
                        {seller.name}
                    </h3>
                    <p className="text-sm text-gray-500">
                        {listings.length} item{listings.length !== 1 ? 's' : ''}
                    </p>
                </div>
                <div className="text-right">
                    <div className="text-sm text-gray-500">Subtotal</div>
                    <div className="text-lg font-bold text-gray-900">
                        ${subtotal.toLocaleString()}
                    </div>
                </div>
            </div>

            {/* Items */}
            <div className="space-y-3">
                {listings.map((listing) => (
                    <CartItem
                        key={listing.id}
                        listing={listing}
                        onRemove={onRemoveItem}
                    />
                ))}
            </div>
        </div>
    );
}

/**
 * Cart page showing favorited items grouped by seller
 */
export default function CartPage() {
    const { favorites, loading, removeFromFavorites } = useFavorites();

    // Group listings by seller
    const sellerGroups = groupBySeller(favorites);

    // Calculate total
    const total = favorites.reduce((sum, listing) => {
        return sum + (listing.price || 0);
    }, 0);

    if (loading) {
        return (
            <div className="min-h-screen bg-[#fafafa] flex items-center justify-center">
                <div className="text-center">
                    <div className="w-12 h-12 border-4 border-[#a07a2f] border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
                    <p className="text-gray-600">Loading your cart...</p>
                </div>
            </div>
        );
    }

    if (favorites.length === 0) {
        return (
            <div className="min-h-screen bg-[#fafafa] flex items-center justify-center p-4">
                <div className="bg-white rounded-2xl shadow-lg p-8 max-w-md w-full text-center">
                    <div className="w-20 h-20 bg-gray-100 rounded-full flex items-center justify-center mx-auto mb-4">
                        <Heart className="w-10 h-10 text-gray-400" />
                    </div>
                    <h1 className="text-2xl font-bold text-gray-900 mb-2">
                        Your Cart is Empty
                    </h1>
                    <p className="text-gray-600 mb-6">
                        Add items to your cart by clicking the heart icon on
                        listings you're interested in.
                    </p>
                    <a
                        href="/"
                        className="inline-block bg-[#a07a2f] text-white px-6 py-3 rounded-lg font-medium hover:bg-[#8c6e28] transition-colors"
                    >
                        Browse Listings
                    </a>
                </div>
            </div>
        );
    }

    return (
        <div className="min-h-screen bg-[#fafafa] py-8">
            <div className="max-w-4xl mx-auto px-4">
                {/* Header */}
                <div className="mb-8">
                    <h1 className="text-3xl font-bold text-gray-900 mb-2">
                        Your Cart
                    </h1>
                    <p className="text-gray-600">
                        Review your items and contact sellers for pick-up
                        details.
                    </p>
                    <div className="mt-4 bg-yellow-50 border border-yellow-200 rounded-lg p-4">
                        <p className="text-sm text-yellow-800">
                            <span className="font-semibold">
                                Campus Pickup Only
                            </span>{' '}
                            - All items must be picked up in person at
                            designated safe exchange zones on campus. Contact
                            sellers via GroupMe to arrange details.
                        </p>
                    </div>
                </div>

                {/* Cart Items Grouped by Seller */}
                <div className="space-y-6 mb-8">
                    {Array.from(sellerGroups.entries()).map(
                        ([sellerId, listings]) => {
                            const seller = {
                                name: listings[0].user_name || 'Unknown Seller',
                                user_id: listings[0].user_id || sellerId,
                                avatar_url: listings[0].user_avatar_url,
                            };

                            // console.log(
                            //     'Rendering seller group:',
                            //     seller,
                            //     listings
                            // );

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

                {/* Order Summary */}
                <div className="bg-white rounded-xl shadow-lg p-6 border border-gray-200">
                    <h2 className="text-xl font-bold text-gray-900 mb-4">
                        Order Summary
                    </h2>
                    <div className="space-y-2 mb-4">
                        <div className="flex justify-between text-gray-600">
                            <span>Subtotal</span>
                            <span>${total.toLocaleString()}</span>
                        </div>
                        <div className="flex justify-between text-gray-600">
                            <span>Items</span>
                            <span>{favorites.length}</span>
                        </div>
                    </div>
                    <div className="border-t border-gray-200 pt-4 mb-4">
                        <div className="flex justify-between items-center">
                            <span className="text-xl font-bold text-gray-900">
                                Total
                            </span>
                            <span className="text-2xl font-bold text-[#a07a2f]">
                                ${total.toLocaleString()}
                            </span>
                        </div>
                    </div>

                    {/* Exchange Method Info */}
                    <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
                        <div className="flex items-start gap-3">
                            <div className="w-6 h-6 bg-blue-100 rounded-full flex items-center justify-center shrink-0 mt-0.5">
                                <svg
                                    className="w-4 h-4 text-blue-600"
                                    fill="none"
                                    viewBox="0 0 24 24"
                                    stroke="currentColor"
                                >
                                    <path
                                        strokeLinecap="round"
                                        strokeLinejoin="round"
                                        strokeWidth={2}
                                        d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z"
                                    />
                                </svg>
                            </div>
                            <div>
                                <h3 className="font-semibold text-blue-900 mb-1">
                                    In-person Campus Meetup
                                </h3>
                                <p className="text-sm text-blue-800">
                                    <span className="font-semibold">
                                        Safe Student Trading
                                    </span>{' '}
                                    - Verified vanderbilt.edu accounts only.
                                    Meet at designated campus safety zones.
                                </p>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
}
