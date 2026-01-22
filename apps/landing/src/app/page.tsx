import type { Metadata } from 'next';
import { Navbar } from '@/components/Navbar';
import { CategoryStrip } from '@/components/CategoryStrip';
import { HeroTriad } from '@/components/HeroTriad';
import { TrustSection } from '@/components/TrustSection';
import { CategoryGrid } from '@/components/CategoryGrid';
import { WhyReuseVU } from '@/components/WhyReuseVU';
import { RecentListings } from '@/components/RecentListings';
import { Footer } from '@/components/Footer';
import type { RecentListingsResponse } from '@/types/listing';

/**
 * SEO metadata for landing page
 */
export const metadata: Metadata = {
    title: 'ReuseVU - Student Marketplace at Vanderbilt University',
    description:
        'Buy and sell textbooks, electronics, furniture, clothing, and more with verified Vanderbilt students. The trusted student-to-student marketplace on campus.',
    keywords: [
        'Vanderbilt marketplace',
        'student marketplace',
        'buy textbooks',
        'sell furniture',
        'campus marketplace',
        'Vanderbilt University',
    ],
    openGraph: {
        title: 'ReuseVU - Student Marketplace at Vanderbilt',
        description: 'Buy and sell with verified Vanderbilt students',
        type: 'website',
    },
};

/**
 * Fetch recent listings from API
 * Server-side rendered for SEO and performance
 */
async function getRecentListings(): Promise<RecentListingsResponse> {
    try {
        const baseUrl =
            process.env.NEXT_PUBLIC_BASE_URL || 'http://localhost:4085';
        const response = await fetch(
            `${baseUrl}/api/public/home/recent?limit=25`,
            {
                cache: 'no-store', // Always fetch fresh data
            }
        );

        if (!response.ok) {
            throw new Error('Failed to fetch listings');
        }

        return response.json();
    } catch (error) {
        console.error('Error fetching recent listings:', error);
        return { listings: [], total: 0 };
    }
}

/**
 * ReuseVU Landing Page
 * Server-side rendered with fresh data on each request
 */
export default async function LandingPage() {
    const { listings } = await getRecentListings();

    return (
        <main className="min-h-screen bg-white">
            <Navbar />
            <CategoryStrip />
            <HeroTriad />
            <TrustSection />
            <RecentListings listings={listings} />
            <CategoryGrid />
            <WhyReuseVU />
            <Footer />
        </main>
    );
}
