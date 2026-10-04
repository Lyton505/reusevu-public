import { notFound } from 'next/navigation';
import { serverApiClient } from '@/lib/serverApiClient';
import { LostFoundDetailClient } from '@/components/LostFoundDetailClient';
import type { LostFoundItem } from '@reusevu/shared-types';

// Force dynamic rendering for this page
export const dynamic = 'force-dynamic';

/**
 * Server Component - Lost and found item detail page.
 * Fetches the item server-side; auth is handled by middleware.
 *
 * @param {{ params: Promise<{ id: string }> }} props - Route params with the
 *   GroupMe message ID of the post.
 * @returns {Promise<JSX.Element>} The detail page.
 */
export default async function LostFoundDetailPage({
    params,
}: {
    params: Promise<{ id: string }>;
}) {
    const { id } = await params;
    let item: LostFoundItem | null = null;

    try {
        const response = await serverApiClient(`/lost-found/${id}`);
        if (response.ok) {
            const data = await response.json();
            item = data.item;
        } else if (response.status !== 404) {
            console.error('Failed to fetch lost and found item', {
                status: response.status,
            });
        }
    } catch (error) {
        console.error('Error fetching lost and found item', error);
    }

    if (!item) {
        notFound();
    }

    return <LostFoundDetailClient item={item} />;
}
