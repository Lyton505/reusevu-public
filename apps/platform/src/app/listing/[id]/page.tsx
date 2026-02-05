import { notFound } from 'next/navigation';
import { serverApiClient } from '@/lib/serverApiClient';
import { ListingDetailClient } from '@/components/ListingDetailClient';
import type { Listing } from '@reusevu/shared-types';

// Force dynamic rendering for this page
export const dynamic = 'force-dynamic';

/**
 * Server Component - Listing detail page
 * Fetches listing data server-side and passes to client component
 * Auth check handled by middleware
 */
export default async function ListingDetailPage({
    params,
}: {
    params: Promise<{ id: string }>;
}) {
    const { id } = await params;

    // Fetch listing server-side
    let listing: Listing | null = null;

    try {
        const response = await serverApiClient(`/listings/${id}`);

        if (response.ok) {
            const data = await response.json();
            listing = data.listing;
        } else if (response.status === 404) {
            notFound();
        } else {
            // console.error('Failed to fetch listing:', response.status);
        }
    } catch (error) {
        // console.error('Error fetching listing:', error);
    }

    // If listing not found after error, show not found page
    if (!listing) {
        notFound();
    }

    return <ListingDetailClient listing={listing} />;
}
