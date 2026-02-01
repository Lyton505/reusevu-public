'use client';

import { usePathname } from 'next/navigation';
import { Navbar } from './Navbar';

/**
 * Conditionally renders the Navbar based on the current route
 * Hides navbar on authentication pages (/login, /verify)
 */
export function ConditionalNavbar() {
    const pathname = usePathname();

    // Don't show navbar on authentication pages
    const hideNavbar = pathname === '/login' || pathname === '/verify';

    if (hideNavbar) {
        return null;
    }

    return <Navbar />;
}
