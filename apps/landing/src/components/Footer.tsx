import Image from 'next/image';
import { CATEGORIES, PLATFORM_LINKS, getCategoryUrl } from '@/lib/constants';
import { appConfig } from '@/lib/config';

const EXPLORE_LINKS = [
    { label: 'Marketplace', href: PLATFORM_LINKS.marketplace },
    { label: 'Off-campus housing', href: PLATFORM_LINKS.housing },
    { label: 'Lost & Found', href: PLATFORM_LINKS.lostFound },
    { label: 'Sell an item', href: PLATFORM_LINKS.sell },
    { label: 'Get verified', href: PLATFORM_LINKS.verify },
];

const INFO_LINKS = [
    { label: 'Terms of Service', href: PLATFORM_LINKS.terms },
    { label: 'Privacy Policy', href: PLATFORM_LINKS.privacy },
];

/**
 * Footer with brand, explore, category, and info links.
 *
 * @returns {JSX.Element} The site footer.
 */
export function Footer() {
    const linkClass = 'text-sm text-gray-400 transition-colors hover:text-gold';

    return (
        <footer className="bg-ink text-gray-300">
            <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
                <div className="grid grid-cols-2 gap-10 md:grid-cols-5">
                    <div className="col-span-2">
                        <div className="mb-4 flex items-center gap-2">
                            <Image
                                src="/rv_section_logo.png"
                                alt=""
                                width={36}
                                height={36}
                                className="h-9 w-9"
                            />
                            <span className="font-display text-2xl font-extrabold text-white">
                                Reuse<span className="text-gold">VU</span>
                            </span>
                        </div>
                        <p className="max-w-sm text-sm text-gray-400">
                            The student-run one stop shop for Vanderbilt. Buy,
                            sell, and find off-campus housing with verified
                            students. Not affiliated with Vanderbilt University.
                        </p>
                        <p className="mt-4 font-hand text-2xl font-bold text-gold">
                            By students, for students.
                        </p>
                    </div>

                    <div>
                        <h3 className="mb-4 font-semibold text-white">
                            Explore
                        </h3>
                        <ul className="space-y-2">
                            {EXPLORE_LINKS.map((link) => (
                                <li key={link.label}>
                                    <a href={link.href} className={linkClass}>
                                        {link.label}
                                    </a>
                                </li>
                            ))}
                        </ul>
                    </div>

                    <div>
                        <h3 className="mb-4 font-semibold text-white">
                            Browse
                        </h3>
                        <ul className="space-y-2">
                            {CATEGORIES.slice(0, 6).map((category) => (
                                <li key={category.slug}>
                                    <a
                                        href={getCategoryUrl(category.slug)}
                                        className={linkClass}
                                    >
                                        {category.label}
                                    </a>
                                </li>
                            ))}
                        </ul>
                    </div>

                    <div>
                        <h3 className="mb-4 font-semibold text-white">Info</h3>
                        <ul className="space-y-2">
                            <li>
                                <a
                                    href={appConfig.discordInviteLink}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className={linkClass}
                                >
                                    Contact us on Discord
                                </a>
                            </li>
                            {INFO_LINKS.map((link) => (
                                <li key={link.label}>
                                    <a href={link.href} className={linkClass}>
                                        {link.label}
                                    </a>
                                </li>
                            ))}
                        </ul>
                    </div>
                </div>

                <div className="mt-12 border-t border-white/10 pt-8 text-center text-sm text-gray-500">
                    <p>
                        &copy; {new Date().getFullYear()} ReuseVU. All rights
                        reserved.
                    </p>
                </div>
            </div>
        </footer>
    );
}
