import { notFound } from 'next/navigation';
import { serverApiClient } from '@/lib/serverApiClient';
import { HousingDetailClient } from '@/components/HousingDetailClient';
import type { HousingListing } from '@reusevu/shared-types';

// Force dynamic rendering for this page
export const dynamic = 'force-dynamic';

/**
 * Server Component - Housing listing detail page.
 * Fetches the listing server-side; auth is handled by middleware.
 *
 * @param {{ params: Promise<{ id: string }> }} props - Route params with the
 *   GroupMe message ID of the post.
 * @returns {Promise<JSX.Element>} The detail page.
 */
export default async function HousingDetailPage({
    params,
}: {
    params: Promise<{ id: string }>;
}) {
    const { id } = await params;
    let listing: HousingListing | null = null;

    try {
        const response = await serverApiClient(`/housing/${id}`);
        if (response.ok) {
            const data = await response.json();
            listing = data.listing;
        } else if (response.status !== 404) {
            console.error('Failed to fetch housing listing', {
                status: response.status,
            });
        }
    } catch (error) {
        console.error('Error fetching housing listing', error);
    }

    if (!listing) {
        notFound();
    }

    return <HousingDetailClient listing={listing} />;
}
