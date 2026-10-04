import {
    ArrowUpRight,
    Home,
    MessageCircle,
    ShoppingBag,
    Tag,
    type LucideIcon,
} from 'lucide-react';
import { appConfig } from '@/lib/config';
import { PLATFORM_LINKS } from '@/lib/constants';

/**
 * One area of ReuseVU shown as a bold colored tile
 */
interface Pillar {
    title: string;
    description: string;
    href: string;
    icon: LucideIcon;
    tint: string;
    chips: string[];
    external?: boolean;
    badge?: string;
}

/**
 * The main areas of ReuseVU shown on the landing page
 */
const PILLARS: Pillar[] = [
    {
        title: 'Buy and sell',
        description: 'Everything students sell, from couches to calculators.',
        href: PLATFORM_LINKS.marketplace,
        icon: ShoppingBag,
        tint: 'bg-[#ffd45c]',
        chips: ['Furniture', 'Textbooks', 'Tech'],
    },
    {
        title: 'Off-campus housing',
        description: 'Apartments, houses, and subleases near campus.',
        href: PLATFORM_LINKS.housing,
        icon: Home,
        tint: 'bg-[#9fd3ff]',
        chips: ['Subleases', 'Houses', 'Apartments'],
        badge: 'New',
    },
    {
        title: 'Sell in a minute',
        description: 'Snap a photo, set a price, and meet up on campus.',
        href: PLATFORM_LINKS.sell,
        icon: Tag,
        tint: 'bg-lime',
        chips: ['Free to post', 'No fees'],
    },
    {
        title: 'Ask the community',
        description: 'Questions, feature ideas, and help from the team.',
        href: appConfig.discordInviteLink,
        icon: MessageCircle,
        tint: 'bg-[#e4d4ff]',
        chips: ['Discord', 'Feedback'],
        external: true,
    },
];

/**
 * "Everything Vandy, one place" section: four bold tiles for the main
 * areas of ReuseVU.
 *
 * @returns {JSX.Element} The one stop shop section.
 */
export function OneStopShop() {
    return (
        <section className="mx-auto max-w-7xl px-4 pt-20 sm:px-6 lg:px-8">
            <div className="mb-8 flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
                <h2 className="font-display text-3xl font-extrabold tracking-tight text-ink sm:text-4xl">
                    Everything Vandy, one place.
                </h2>
                <p className="max-w-sm text-gray-600">
                    Built so you can stop digging through group chats for a
                    couch, a sublease, or a mini fridge.
                </p>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                {PILLARS.map((pillar) => {
                    const Icon = pillar.icon;
                    return (
                        <a
                            key={pillar.title}
                            href={pillar.href}
                            target={pillar.external ? '_blank' : undefined}
                            rel={
                                pillar.external
                                    ? 'noopener noreferrer'
                                    : undefined
                            }
                            className={`group relative flex min-h-[15rem] flex-col justify-between overflow-hidden rounded-3xl p-6 text-ink transition-transform duration-300 hover:-translate-y-1.5 ${pillar.tint}`}
                        >
                            <div
                                className="absolute -right-10 -top-10 h-36 w-36 rounded-full bg-white/30 transition-transform duration-500 group-hover:scale-125"
                                aria-hidden="true"
                            />
                            <div className="relative flex items-start justify-between">
                                <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white shadow-sm">
                                    <Icon className="h-6 w-6" />
                                </span>
                                <span className="flex h-10 w-10 items-center justify-center rounded-full bg-ink text-white transition-transform duration-300 group-hover:rotate-45">
                                    <ArrowUpRight className="h-5 w-5" />
                                </span>
                            </div>
                            <div className="relative">
                                <h3 className="flex items-center gap-2 font-display text-2xl font-extrabold">
                                    {pillar.title}
                                    {pillar.badge && (
                                        <span className="rounded-full bg-ink px-2 py-0.5 font-sans text-[11px] font-bold uppercase text-lime">
                                            {pillar.badge}
                                        </span>
                                    )}
                                </h3>
                                <p className="mt-1 text-sm text-ink/75">
                                    {pillar.description}
                                </p>
                                <div className="mt-4 flex flex-wrap gap-1.5">
                                    {pillar.chips.map((chip) => (
                                        <span
                                            key={chip}
                                            className="rounded-full bg-white/60 px-2.5 py-1 text-xs font-semibold"
                                        >
                                            {chip}
                                        </span>
                                    ))}
                                </div>
                            </div>
                        </a>
                    );
                })}
            </div>
        </section>
    );
}
