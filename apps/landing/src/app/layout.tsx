import './globals.css';
import type { Metadata } from 'next';
import { Caveat, Inter, Plus_Jakarta_Sans } from 'next/font/google';
import { ReactNode } from 'react';
import Script from 'next/script';

const inter = Inter({
    variable: '--font-inter',
    subsets: ['latin'],
});

const jakarta = Plus_Jakarta_Sans({
    variable: '--font-jakarta',
    subsets: ['latin'],
    weight: ['600', '700', '800'],
});

const caveat = Caveat({
    variable: '--font-caveat',
    subsets: ['latin'],
    weight: ['600', '700'],
});

export const metadata: Metadata = {
    metadataBase: new URL('https://reusevu.com'),
    title: {
        default: 'ReuseVU - Pre-Loved Items',
        template: '%s',
    },
    description:
        'The student-run one stop shop for Vanderbilt: buy, sell, and find off-campus housing.',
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
    alternates: {
        canonical: 'https://reusevu.com/',
    },

    openGraph: {
        type: 'website',
        locale: 'en_US',
        url: 'https://reusevu.com',
        siteName: 'ReuseVU',
        title: 'ReuseVU - Pre-Loved Items',
        description:
            'Find and buy pre-loved items sold by students, for students.',
        images: [
            {
                url: 'https://reusevu.com/og-image.png',
                width: 1200,
                height: 630,
                alt: 'ReuseVU - Pre-Loved Items',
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

export default function RootLayout({
    children,
}: Readonly<{
    children: ReactNode;
}>) {
    return (
        <html lang="en">
            <body
                className={`${inter.variable} ${jakarta.variable} ${caveat.variable} antialiased`}
            >
                {children}
                {/* toDo: use actual reuse vandy items */}
                <Script
                    src="https://www.googletagmanager.com/gtag/js?id=G-WM75HT8Y7D7"
                    strategy="afterInteractive"
                />
                <Script id="google-analytics" strategy="afterInteractive">
                    {`
                        window.dataLayer = window.dataLayer || [];
                        function gtag(){dataLayer.push(arguments);}
                        gtag('js', new Date());
                        gtag('config', 'G-WM75HT8Y7D7');
                    `}
                </Script>
            </body>
        </html>
    );
}
