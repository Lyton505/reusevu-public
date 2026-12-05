import { ArrowUpRight } from 'lucide-react';
import { PLATFORM_LINKS } from '@/lib/constants';

interface Pillar {
    eyebrow: string;
    title: string;
    description: string;
    href: string;
    highlights: string[];
}

const PILLARS: Pillar[] = [
    {
        eyebrow: '01 · Marketplace',
        title: 'Student Marketplace',
        description:
            'Browse couches, textbooks, tech, bikes, and dorm gear from both direct student listings and campus GroupMe chats.',
        href: PLATFORM_LINKS.marketplace,
        highlights: ['Furniture & tech', 'No fees', 'Meet on campus'],
    },
    {
        eyebrow: '02 · Housing',
        title: 'Off-Campus Housing',
        description:
            'Compare apartments, rooms, and summer subleases near campus with rent filters and walking times measured to Rand.',
        href: PLATFORM_LINKS.housing,
        highlights: [
            'Subleases & leases',
            'Walk time to Rand',
            'Roommate posts',
        ],
    },
    {
        eyebrow: '03 · Lost & Found',
        title: 'Campus Lost & Found',
        description:
            'Search one organized feed of lost and found keys, AirPods, cards, and water bottles instead of scrolling weeks of messages.',
        href: PLATFORM_LINKS.lostFound,
        highlights: [
            'Searchable by item',
            'Building locations',
            'Updated daily',
        ],
    },
];

/**
 * Three-pillar editorial overview matching the three core sections of
 * app.reusevu.com, without boxed icon badges.
 *
 * @returns {JSX.Element} The product pillars section.
 */
export function OneStopShop() {
    return (
        <section className="mx-auto max-w-7xl px-4 pt-14 sm:px-6 lg:px-8 lg:pt-20">
            <div className="mb-8 flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
                <div>
                    <p className="text-xs font-semibold uppercase tracking-[0.12em] text-gold-deep">
                        Everything in one place
                    </p>
                    <h2 className="mt-2 font-display text-2xl font-semibold tracking-[-0.02em] text-ink sm:text-3xl">
                        Built for everyday life at Vanderbilt.
                    </h2>
                </div>
                <p className="max-w-sm text-sm leading-relaxed text-ink-muted">
                    One verified account gives you access to every marketplace,
                    housing, and lost &amp; found feed.
                </p>
            </div>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-3 lg:gap-5">
                {PILLARS.map((pillar) => (
                    <a
                        key={pillar.title}
                        href={pillar.href}
                        className="group flex flex-col justify-between rounded-2xl border border-border bg-surface p-6 transition-all duration-200 hover:border-border-strong hover:shadow-[0_10px_30px_rgba(22,21,19,0.06)] sm:p-7"
                    >
                        <div>
                            <div className="flex items-center justify-between gap-2">
                                <span className="text-[11px] font-semibold uppercase tracking-[0.12em] text-gold-deep">
                                    {pillar.eyebrow}
                                </span>
                                <ArrowUpRight className="h-4 w-4 text-ink-subtle transition-transform duration-200 group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-ink" />
                            </div>

                            <h3 className="mt-4 font-display text-xl font-semibold tracking-[-0.015em] text-ink">
                                {pillar.title}
                            </h3>
                            <p className="mt-2 text-sm leading-relaxed text-ink-muted">
                                {pillar.description}
                            </p>
                        </div>

                        <div className="mt-6 flex flex-wrap gap-1.5 border-t border-border pt-4">
                            {pillar.highlights.map((item) => (
                                <span
                                    key={item}
                                    className="rounded-full bg-surface-subtle px-2.5 py-1 text-xs font-medium text-ink-muted"
                                >
                                    {item}
                                </span>
                            ))}
                        </div>
                    </a>
                ))}
            </div>
        </section>
    );
}
