import { notFound } from 'next/navigation';
import { serverApiClient } from '@/lib/serverApiClient';
import { SellerProfileClient } from '@/components/SellerProfileClient';
import type { Listing } from '@reusevu/shared-types';

/**
 * Response type for seller listings endpoint
 */
interface SellerListingsResponse {
    listings: Listing[];
    pagination: {
        page: number;
        limit: number;
        total: number;
        totalPages: number;
        hasMore: boolean;
    };
}

/**
 * Response type for user query endpoint
 */
interface UserResponse {
    firebaseUid: string;
    displayName: string;
    email: string;
    photoURL?: string;
    vanderbiltEmail: string;
}

/**
 * Server Component - Seller profile page
 * Displays seller information and their active listings
 * ISR enabled with 60-second revalidation for performance
 */
export const revalidate = 60;

export default async function SellerPage({
    params,
    searchParams,
}: {
    params: Promise<{ firebaseUid: string }>;
    searchParams: Promise<{ page?: string }>;
}) {
    // Await params and searchParams (Next.js 15+ requirement)
    const { firebaseUid } = await params;
    const { page: pageParam } = await searchParams;
    const currentPage = Number(pageParam) || 1;

    // Fetch seller's active listings first (more important than user profile)
    let listingsData: SellerListingsResponse = {
        listings: [],
        pagination: {
            page: 1,
            limit: 20,
            total: 0,
            totalPages: 1,
            hasMore: false,
        },
    };

    try {
        const queryParams = new URLSearchParams({
            page: currentPage.toString(),
            limit: '20',
        });

        const listingsResponse = await serverApiClient(
            `/listings/seller/${firebaseUid}?${queryParams.toString()}`
        );

        if (listingsResponse.ok) {
            listingsData = await listingsResponse.json();
        }
    } catch (error) {
        console.error('Error fetching seller listings:', error);
    }

    // Fetch seller information (optional - fallback to listing data if not found)
    let sellerInfo: UserResponse | null = null;
    try {
        const userResponse = await serverApiClient(`/users/${firebaseUid}`);
        if (userResponse.ok) {
            sellerInfo = await userResponse.json();
        }
        // Don't call notFound() here - user profile is optional
    } catch (error) {
        console.error('Error fetching seller info:', error);
        // Continue without seller info - we can use listing data as fallback
    }

    // If no seller info from users collection, create fallback from first listing
    if (!sellerInfo && listingsData.listings.length > 0) {
        const firstListing = listingsData.listings[0];
        sellerInfo = {
            firebaseUid: firebaseUid,
            displayName: firstListing.user_name || 'Unknown Seller',
            email: '',
            photoURL: firstListing.user_avatar_url || undefined,
            vanderbiltEmail: 'Not verified',
        };
    }

    // Only show 404 if we have neither user info nor listings
    if (!sellerInfo && listingsData.listings.length === 0) {
        notFound();
    }

    // At this point sellerInfo is guaranteed to be non-null
    return (
        <SellerProfileClient
            seller={sellerInfo!}
            listings={listingsData.listings}
            currentPage={currentPage}
            totalPages={listingsData.pagination.totalPages}
            total={listingsData.pagination.total}
        />
    );
}
