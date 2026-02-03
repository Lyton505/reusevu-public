import './globals.css';
import type { Metadata } from 'next';
import { Inter } from 'next/font/google';
import { ReactNode } from 'react';
import Script from 'next/script';
import { AuthProvider } from '@/context/AuthContext';
import { FavoritesProvider } from '@/context/FavoritesContext';
import { ConditionalNavbar } from '@/components/ConditionalNavbar';

const inter = Inter({
    variable: '--font-inter',
    subsets: ['latin'],
});

export const metadata: Metadata = {
    metadataBase: new URL('https://reusevu.com'),
    title: {
        default: 'ReuseVU - Pre-Loved Items',
        template: '%s',
    },
    description: 'Find and buy pre-loved items sold by students, for students.',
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
        title: 'ReuseVU - Pre-Loved Items',
        description:
            'Find and buy pre-loved items sold by students, for students.',
        images: [
            {
                url: '/og-image.png',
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
            <body className={` ${inter.variable} antialiased`}>
                <AuthProvider>
                    <FavoritesProvider>
                        {/* toDo: use actual reuse vandy items */}
                        <Script
                            src="https://www.googletagmanager.com/gtag/js?id=G-WM75HT8Y7D7"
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
                        gtag('config', 'G-WM75HT8Y7D7');
                        `}
                        </Script>
                        <div className="min-h-screen bg-[#fafafa]">
                            <ConditionalNavbar />
                            {children}
                        </div>
                    </FavoritesProvider>
                </AuthProvider>
            </body>
        </html>
    );
}
