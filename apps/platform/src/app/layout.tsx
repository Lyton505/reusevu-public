import './globals.css';
import type { Metadata } from 'next';
import { Inter, Plus_Jakarta_Sans } from 'next/font/google';
import { ReactNode } from 'react';
import Script from 'next/script';
import { AuthProvider } from '@/context/AuthContext';
import { FavoritesProvider } from '@/context/FavoritesContext';
import { ConditionalNavbar } from '@/components/ConditionalNavbar';

const inter = Inter({
    variable: '--font-inter',
    subsets: ['latin'],
    weight: ['400', '500', '600', '700'],
});

const jakarta = Plus_Jakarta_Sans({
    variable: '--font-jakarta',
    subsets: ['latin'],
    weight: ['500', '600', '700'],
});

export const metadata: Metadata = {
    metadataBase: new URL('https://reusevu.com'),
    title: {
        default: 'ReuseVU | Vanderbilt Student Marketplace',
        template: '%s',
    },
    description:
        'Buy and sell pre-loved items, find off-campus housing, and check lost & found with verified Vanderbilt students.',
    keywords: [
        'marketplace',
        'reuse',
        'students',
        'buy and sell',
        'campus',
        'sustainability',
        'vanderbilt',
    ],
    authors: [{ name: 'ReuseVU' }],
    creator: 'ReuseVU',
    publisher: 'ReuseVU',
    icons: {
        icon: '/rv_section_logo_v2.png',
    },

    openGraph: {
        type: 'website',
        locale: 'en_US',
        url: 'https://reusevu.com',
        siteName: 'ReuseVU',
        title: 'ReuseVU | Vanderbilt Student Marketplace',
        description:
            'Find and buy pre-loved items, off-campus housing, and lost & found from verified Vanderbilt students.',
        images: [
            {
                url: '/og-image.png',
                width: 1200,
                height: 630,
                alt: 'ReuseVU - Vanderbilt Student Marketplace',
            },
        ],
    },

    robots: {
        index: true,
        follow: true,
        googleBot: {
            index: true,
            follow: true,
            'max-video-preview': -1,
            'max-image-preview': 'large',
            'max-snippet': -1,
        },
    },
};

/** Google Analytics measurement ID, inlined at build time. Analytics is skipped when unset. */
const GA_ID = process.env.NEXT_PUBLIC_GA_ID;

/**
 * Root layout for the platform app.
 *
 * @param {Readonly<{ children: ReactNode }>} props - The page content to render.
 * @returns {JSX.Element} The html shell, with analytics tags when NEXT_PUBLIC_GA_ID is set.
 */
export default function RootLayout({
    children,
}: Readonly<{
    children: ReactNode;
}>) {
    return (
        <html lang="en">
            <body
                className={`${inter.variable} ${jakarta.variable} bg-[#faf9f6] text-[#161513] antialiased selection:bg-[#cfae70]/30 selection:text-[#161513]`}
            >
                <AuthProvider>
                    <FavoritesProvider>
                        {GA_ID && (
                            <>
                                <Script
                                    src={`https://www.googletagmanager.com/gtag/js?id=${GA_ID}`}
                                    strategy="afterInteractive"
                                />
                                <Script
                                    id="google-analytics"
                                    strategy="afterInteractive"
                                >
                                    {`
                        window.dataLayer = window.dataLayer || [];
                        function gtag(){dataLayer.push(arguments);}
                        gtag('js', new Date());
                        gtag('config', '${GA_ID}');
                        `}
                                </Script>
                            </>
                        )}
                        <div className="min-h-screen bg-[#faf9f6]">
                            <ConditionalNavbar />
                            {children}
                        </div>
                    </FavoritesProvider>
                </AuthProvider>
            </body>
        </html>
    );
}
