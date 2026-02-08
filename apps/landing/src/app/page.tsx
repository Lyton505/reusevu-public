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
import { appConfig } from '@/lib/config';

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
    alternates: {
        canonical: 'https://reusevu.com/',
    },
    openGraph: {
        title: 'ReuseVU - Student Marketplace at Vanderbilt',
        description: 'Buy and sell with verified Vanderbilt students',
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
 * Fetch recent listings from API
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

        const response = await fetch(`${baseUrl}/public/publicItems`, {
            cache: 'no-store', // Always fetch fresh data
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
                            'Student marketplace for buying and selling pre-loved items at Vanderbilt University.',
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
            <main className="min-h-screen bg-white">
                <Navbar />
                <CategoryStrip />
                <HeroTriad />
                <TrustSection />
                <RecentListings listings={listings} />

                {/* SEO Content Section */}
                <section className="py-16 bg-gray-50">
                    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
                        <h1 className="text-3xl font-bold mb-3">
                            Student Marketplace for Buying and Selling Pre-Loved
                            Items at Vanderbilt
                        </h1>
                        <p className="text-gray-600 max-w-2xl mx-auto">
                            ReuseVU, or Reuse Vandy, is a student-to-student
                            marketplace where Vanderbilt students buy and sell
                            pre-loved items on campus. Find furniture, clothes,
                            electronics, and more.
                        </p>
                    </div>
                </section>

                <CategoryGrid />
                <WhyReuseVU />
                <Footer />
            </main>
        </>
    );
}
