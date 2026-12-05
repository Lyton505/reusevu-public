import Image from 'next/image';
import { ArrowRight, Home } from 'lucide-react';
import { PLATFORM_LINKS } from '@/lib/constants';

const HOUSING_POINTS = [
    {
        title: 'Measured to Rand',
        text: 'Every geocoded listing plots its real walking time and direction from campus.',
    },
    {
        title: 'Subleases & full leases',
        text: 'Filter by rent, distance, dates, and roommate preferences in seconds.',
    },
    {
        title: 'Verified Vanderbilt posters',
        text: 'Direct posts from students moving out or handing off their lease.',
    },
];

/**
 * Off-campus housing editorial feature card with a live-style Rand walking
 * radar preview mirroring the actual housing feed in app.reusevu.com.
 *
 * @returns {JSX.Element} The housing spotlight section.
 */
export function HousingSpotlight() {
    return (
        <section className="mx-auto max-w-7xl px-4 pt-16 sm:px-6 lg:px-8 lg:pt-24">
            <div className="overflow-hidden rounded-3xl border border-border bg-surface">
                <div className="grid items-center gap-10 p-6 sm:p-10 lg:grid-cols-12 lg:gap-12 lg:p-14">
                    {/* Left copy */}
                    <div className="lg:col-span-6">
                        <p className="text-xs font-semibold uppercase tracking-[0.12em] text-gold-deep">
                            Off-campus housing
                        </p>
                        <h2 className="mt-2 font-display text-3xl font-semibold leading-[1.1] tracking-[-0.025em] text-ink sm:text-4xl">
                            Find your place near campus without the group chat
                            chaos.
                        </h2>
                        <p className="mt-4 max-w-lg text-base leading-relaxed text-ink-muted">
                            Compare apartments, rooms, and summer subleases
                            posted by fellow students, organized with the facts
                            renters actually check first.
                        </p>

                        <ul className="mt-7 divide-y divide-border border-t border-border">
                            {HOUSING_POINTS.map((point) => (
                                <li key={point.title} className="py-3.5">
                                    <p className="text-sm font-semibold text-ink">
                                        {point.title}
                                    </p>
                                    <p className="mt-0.5 text-sm text-ink-muted">
                                        {point.text}
                                    </p>
                                </li>
                            ))}
                        </ul>

                        <div className="mt-8 flex flex-wrap items-center gap-3">
                            <a
                                href={PLATFORM_LINKS.housing}
                                className="group inline-flex items-center gap-2 rounded-full bg-ink px-6 py-3 text-sm font-medium text-white transition-colors hover:bg-ink/88"
                            >
                                Browse housing
                                <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
                            </a>
                            <a
                                href={`${PLATFORM_LINKS.housing}&kind=seeking`}
                                className="inline-flex items-center rounded-full border border-border-strong bg-surface px-5 py-3 text-sm font-medium text-ink transition-colors hover:bg-surface-subtle"
                            >
                                See roommates looking
                            </a>
                        </div>
                    </div>

                    {/* Right product-aligned visual preview */}
                    <div className="lg:col-span-6">
                        <div className="grid grid-cols-12 gap-3.5 sm:gap-4">
                            <div className="relative col-span-12 aspect-[16/9] overflow-hidden rounded-2xl border border-border bg-surface-subtle">
                                <Image
                                    src="/landing/housing-bedroom.jpg"
                                    alt="Furnished off-campus apartment bedroom near Vanderbilt"
                                    fill
                                    sizes="(min-width: 1024px) 540px, 95vw"
                                    className="object-cover"
                                />
                            </div>

                            <div className="col-span-12 overflow-hidden rounded-2xl border border-border bg-[#edf0ea] p-4 sm:col-span-7">
                                <div className="flex items-center justify-between text-xs font-medium text-ink-muted">
                                    <span className="inline-flex items-center gap-1.5 text-ink">
                                        <Home className="h-3.5 w-3.5 text-gold-deep" />
                                        Walking radar
                                    </span>
                                    <span className="tabular-nums text-gold-deep">
                                        7 min to Rand
                                    </span>
                                </div>
                                <svg
                                    viewBox="0 0 320 140"
                                    className="mt-2 h-28 w-full"
                                    role="img"
                                    aria-label="Illustration of walking distance rings measured from Rand Dining Hall"
                                >
                                    <circle
                                        cx="160"
                                        cy="72"
                                        r="24"
                                        fill="none"
                                        stroke="#cbd3c6"
                                        strokeWidth="1.25"
                                    />
                                    <circle
                                        cx="160"
                                        cy="72"
                                        r="48"
                                        fill="none"
                                        stroke="#cbd3c6"
                                        strokeWidth="1.25"
                                    />
                                    <circle
                                        cx="160"
                                        cy="72"
                                        r="72"
                                        fill="none"
                                        stroke="#cbd3c6"
                                        strokeWidth="1.25"
                                    />
                                    <line
                                        x1="160"
                                        y1="72"
                                        x2="196"
                                        y2="46"
                                        stroke="#161513"
                                        strokeWidth="1.5"
                                        strokeDasharray="2 4"
                                        strokeLinecap="round"
                                    />
                                    <circle
                                        cx="160"
                                        cy="72"
                                        r="5.5"
                                        fill="#b68c3d"
                                    />
                                    <text
                                        x="160"
                                        y="90"
                                        fontSize="10"
                                        fontWeight="600"
                                        fill="#967028"
                                        textAnchor="middle"
                                    >
                                        Rand
                                    </text>
                                    <circle
                                        cx="196"
                                        cy="46"
                                        r="6"
                                        fill="#161513"
                                        stroke="#edf0ea"
                                        strokeWidth="2.5"
                                    />
                                    <text
                                        x="206"
                                        y="36"
                                        fontSize="11"
                                        fontWeight="600"
                                        fill="#161513"
                                    >
                                        Midtown · 7 min
                                    </text>
                                </svg>
                            </div>

                            <div className="relative col-span-12 aspect-[16/9] overflow-hidden rounded-2xl border border-border bg-surface-subtle sm:col-span-5 sm:aspect-auto">
                                <Image
                                    src="/landing/housing-kitchen.jpg"
                                    alt="Modern apartment kitchen near campus"
                                    fill
                                    sizes="(min-width: 1024px) 220px, 95vw"
                                    className="object-cover"
                                />
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </section>
    );
}
