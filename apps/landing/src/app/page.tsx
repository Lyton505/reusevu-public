import type { Metadata } from 'next';
import { Navbar } from '@/components/Navbar';
import { SectionTabs } from '@/components/SectionTabs';
import { HeroShowcase } from '@/components/HeroShowcase';
import { OneStopShop } from '@/components/OneStopShop';
import { CategoryShowcase } from '@/components/CategoryShowcase';
import { RecentListings } from '@/components/RecentListings';
import { HousingSpotlight } from '@/components/HousingSpotlight';
import { HowItWorks } from '@/components/HowItWorks';
import { StudentRun } from '@/components/StudentRun';
import { Footer } from '@/components/Footer';
import type { RecentListingsResponse } from '@/types/listing';
import { appConfig } from '@/lib/config';

/**
 * SEO metadata for landing page
 */
export const metadata: Metadata = {
    title: 'ReuseVU - The One Stop Shop for Vanderbilt Students',
    description:
        'Buy and sell textbooks, electronics, furniture, and clothing, and find off-campus housing and subleases with verified Vanderbilt students. Student-run and built for Vandy.',
    keywords: [
        'Vanderbilt marketplace',
        'Vanderbilt off-campus housing',
        'Vanderbilt sublease',
        'student marketplace',
        'buy textbooks',
        'sell furniture',
        'campus marketplace',
        'Vanderbilt University',
    ],
    alternates: {
        canonical: 'https://reusevu.com/',
    },
    openGraph: {
        title: 'ReuseVU - The One Stop Shop for Vanderbilt Students',
        description:
            'Buy, sell, and find off-campus housing with verified Vanderbilt students',
        locale: 'en_US',
        type: 'website',
        images: [
            {
                url: 'https://reusevu.com/og-image.png',
                width: 1200,
                height: 630,
                alt: 'ReuseVU - Pre-Loved Items',
            },
        ],
    },
};

/**
 * Render on every request so the daily fresh drops rotation is never baked
 * into a build-time snapshot.
 */
export const dynamic = 'force-dynamic';

/**
 * Fetch today's fresh drops from the API: listings 5 to 30 days old in a
 * daily order that is the same for every visitor.
 * Server-side rendered for SEO and performance
 */
async function getRecentListings(): Promise<RecentListingsResponse> {
    try {
        let baseUrl = '';

        if (appConfig.NODE_ENV === 'development') {
            baseUrl = appConfig.backendBaseUrl;
            // console.log(
            //     '[Landing API] getRecentListings: development mode detected'
            // );
            // console.log(`[Landing API] Using backend base URL: ${baseUrl}`);
        } else {
            baseUrl = appConfig.dockerBackendBaseUrl;
            // console.log(
            //     '[Landing API] getRecentListings: production mode detected'
            // );
            // console.log(
            //     `[Landing API] Using docker backend base URL: ${baseUrl}`
            // );
        }

        if (!baseUrl) {
            // console.warn(
            //     '[Landing API] getRecentListings: no baseUrl configured — returning empty list',
            //     baseUrl
            // );
            return { listings: [], total: 0 };
        }

        // console.log(`[Landing API] GET ${baseUrl}/public/publicItems`);
        // const startTime = Date.now();

        const response = await fetch(`${baseUrl}/public/freshDrops`, {
            cache: 'no-store', // The backend decides the daily picks
        });

        // const duration = Date.now() - startTime;
        // console.log(
        //     `[Landing API] ${response.status} GET /public/publicItems (${duration}ms)`
        // );

        if (!response.ok) {
            // console.error(
            //     `[Landing API] Failed to fetch recent listings: ${response.status} ${response.statusText}`
            // );
            throw new Error('Failed to fetch listings');
        }

        const data = await response.json();
        // console.log(
        //     `[Landing API] Fetched ${data.items?.length || 0} recent listings successfully`
        // );

        // Backend returns { items: [] }, map to { listings: [], total: 0 }
        return {
            listings: data.items || [],
            total: data.items?.length || 0,
        };
    } catch (error) {
        // console.error('[Landing API] Error fetching recent listings:', error);
        // console.log('[Landing API] return nothing');

        return {
            listings: [],
            total: 0,
        };
    }
}

/**
 * ReuseVU Landing Page
 * Server-side rendered with fresh data on each request
 */
export default async function LandingPage() {
    const { listings } = await getRecentListings();

    return (
        <>
            <script
                type="application/ld+json"
                dangerouslySetInnerHTML={{
                    __html: JSON.stringify({
                        '@context': 'https://schema.org',
                        '@type': 'WebSite',
                        name: 'ReuseVU',
                        url: 'https://reusevu.com',
                        description:
                            'Student-run one stop shop for Vanderbilt: buy and sell pre-loved items and find off-campus housing.',
                        keywords: [
                            'student marketplace',
                            'Vanderbilt marketplace',
                            'buy and sell campus',
                            'pre-loved items',
                            'college resale',
                            'student sustainability',
                            'reuse and recycle',
                            'ReuseVU',
                            'Vanderbilt University',
                            'Reuse Vandy',
                            'campus buy and sell',
                        ],
                        publisher: {
                            '@type': 'Organization',
                            name: 'ReuseVU',
                            url: 'https://reusevu.com',
                        },
                    }),
                }}
            />
            <main className="min-h-screen bg-canvas">
                <Navbar />
                <SectionTabs />
                <HeroShowcase />
                <RecentListings listings={listings} />
                <OneStopShop />
                <CategoryShowcase />
                <HousingSpotlight />
                <HowItWorks />
                <StudentRun />
                <Footer />
            </main>
        </>
    );
}
