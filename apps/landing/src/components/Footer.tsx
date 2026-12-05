import { CATEGORIES, PLATFORM_LINKS, getCategoryUrl } from '@/lib/constants';
import { appConfig } from '@/lib/config';
import { BrandLogo } from './BrandLogo';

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
 * Clean dark-ink site footer with BrandLogo and structured navigation columns.
 *
 * @returns {JSX.Element} The site footer.
 */
export function Footer() {
    const linkClass =
        'text-sm text-white/65 transition-colors hover:text-white';

    return (
        <footer className="border-t border-white/10 bg-ink text-white/80">
            <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
                <div className="grid grid-cols-2 gap-10 md:grid-cols-5">
                    <div className="col-span-2">
                        <BrandLogo tone="dark" size="md" />
                        <p className="mt-4 max-w-sm text-sm leading-relaxed text-white/60">
                            The student-run marketplace, off-campus housing
                            feed, and lost &amp; found for Vanderbilt University
                            students.
                        </p>
                    </div>

                    <div>
                        <h3 className="mb-3.5 text-xs font-semibold uppercase tracking-[0.12em] text-white/45">
                            Explore
                        </h3>
                        <ul className="space-y-2.5">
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
                        <h3 className="mb-3.5 text-xs font-semibold uppercase tracking-[0.12em] text-white/45">
                            Categories
                        </h3>
                        <ul className="space-y-2.5">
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
                        <h3 className="mb-3.5 text-xs font-semibold uppercase tracking-[0.12em] text-white/45">
                            Info
                        </h3>
                        <ul className="space-y-2.5">
                            <li>
                                <a
                                    href={appConfig.discordInviteLink}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className={linkClass}
                                >
                                    Community Discord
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

                <div className="mt-12 flex flex-col items-center justify-between gap-2 border-t border-white/10 pt-6 text-xs text-white/45 sm:flex-row">
                    <p>
                        &copy; {new Date().getFullYear()} ReuseVU. Built by
                        Vanderbilt students.
                    </p>
                    <p>Not affiliated with Vanderbilt University.</p>
                </div>
            </div>
        </footer>
    );
}
