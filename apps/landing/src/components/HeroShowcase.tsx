import Image from 'next/image';
import Link from 'next/link';
import { ArrowRight, Footprints, ShieldCheck } from 'lucide-react';
import { PLATFORM_LINKS, getCategoryUrl } from '@/lib/constants';

/**
 * Editorial split hero for reusevu.com: clear value proposition and actions
 * on the left, calm photography mosaic showcasing Marketplace, Housing,
 * and Lost & Found on the right.
 *
 * @returns {JSX.Element} The hero section.
 */
export function HeroShowcase() {
    return (
        <section className="mx-auto max-w-7xl px-4 pb-8 pt-10 sm:px-6 sm:pt-14 lg:px-8 lg:pb-12 lg:pt-16">
            <div className="grid items-center gap-10 lg:grid-cols-12 lg:gap-12">
                {/* Left: Editorial copy & CTAs */}
                <div className="lg:col-span-6">
                    <h1 className="font-display text-4xl font-semibold leading-[1.08] tracking-[-0.03em] text-ink sm:text-5xl lg:text-[3.4rem]">
                        The campus marketplace built for Vanderbilt.
                    </h1>

                    <p className="mt-5 max-w-lg text-base leading-relaxed text-ink-muted sm:text-lg">
                        Buy and sell furniture, textbooks, and tech, browse
                        off-campus housing measured to Rand, and check campus
                        lost &amp; found, all without digging through group
                        chats.
                    </p>

                    <div className="mt-8 flex flex-wrap items-center gap-3">
                        <Link
                            href={PLATFORM_LINKS.marketplace}
                            className="group inline-flex items-center gap-2 rounded-full bg-ink px-6 py-3 text-sm font-medium text-white shadow-[0_1px_2px_rgba(22,21,19,0.2)] transition-colors hover:bg-ink/88 sm:text-base"
                        >
                            Explore marketplace
                            <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
                        </Link>
                        <Link
                            href={PLATFORM_LINKS.sell}
                            className="inline-flex items-center rounded-full border border-border-strong bg-surface px-6 py-3 text-sm font-medium text-ink transition-colors hover:bg-surface-subtle sm:text-base"
                        >
                            Post an item
                        </Link>
                    </div>

                    <dl className="mt-10 grid grid-cols-3 gap-4 border-t border-border pt-6 sm:max-w-md">
                        <div>
                            <dt className="text-xs text-ink-subtle">
                                Active catalog
                            </dt>
                            <dd className="mt-1 font-display text-lg font-semibold tabular-nums text-ink">
                                1,000+
                            </dd>
                        </div>
                        <div>
                            <dt className="text-xs text-ink-subtle">
                                Platform fees
                            </dt>
                            <dd className="mt-1 font-display text-lg font-semibold tabular-nums text-ink">
                                $0
                            </dd>
                        </div>
                        <div>
                            <dt className="text-xs text-ink-subtle">Access</dt>
                            <dd className="mt-1 inline-flex items-center gap-1 whitespace-nowrap font-display text-base font-semibold text-ink sm:text-lg">
                                <ShieldCheck className="h-4 w-4 shrink-0 text-gold-deep" />
                                Vandy only
                            </dd>
                        </div>
                    </dl>
                </div>

                {/* Right: Clean editorial photo mosaic */}
                <div className="lg:col-span-6">
                    <div className="grid grid-cols-12 gap-3 sm:gap-4">
                        {/* Primary card: Move-in furniture */}
                        <a
                            href={getCategoryUrl('furniture')}
                            className="group relative col-span-12 overflow-hidden rounded-2xl border border-border bg-surface-subtle sm:col-span-7"
                        >
                            <div className="relative aspect-[4/3] sm:aspect-[4/5]">
                                <Image
                                    src="/landing/hero-sofa.jpg"
                                    alt="Green velvet sofa listed for move-in"
                                    fill
                                    priority
                                    sizes="(min-width: 1024px) 360px, 95vw"
                                    className="object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                                />
                                <div
                                    className="absolute inset-0 bg-linear-to-t from-ink/70 via-ink/15 to-transparent"
                                    aria-hidden="true"
                                />
                                <div className="absolute inset-x-4 bottom-4 flex items-end justify-between gap-2 text-white">
                                    <div>
                                        <p className="text-[11px] font-medium uppercase tracking-wider text-white/80">
                                            Marketplace
                                        </p>
                                        <p className="mt-0.5 font-display text-lg font-semibold leading-snug">
                                            Dorm &amp; apartment furniture
                                        </p>
                                    </div>
                                    <span className="shrink-0 rounded-full bg-white/95 px-2.5 py-1 text-xs font-semibold tabular-nums text-ink shadow-sm">
                                        From $20
                                    </span>
                                </div>
                            </div>
                        </a>

                        {/* Stacked right column: Housing + Lost & Found */}
                        <div className="col-span-12 grid grid-cols-2 gap-3 sm:col-span-5 sm:flex sm:flex-col sm:gap-4">
                            <a
                                href={PLATFORM_LINKS.housing}
                                className="group relative flex flex-1 overflow-hidden rounded-2xl border border-border bg-surface-subtle"
                            >
                                <div className="relative aspect-[4/3] w-full sm:aspect-auto sm:min-h-[205px] sm:flex-1">
                                    <Image
                                        src="/landing/housing-living.jpg"
                                        alt="Off-campus apartment living room near Vanderbilt"
                                        fill
                                        priority
                                        sizes="(min-width: 1024px) 260px, 48vw"
                                        className="object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                                    />
                                    <div
                                        className="absolute inset-0 bg-linear-to-t from-ink/70 via-ink/10 to-transparent"
                                        aria-hidden="true"
                                    />
                                    <div className="absolute inset-x-3.5 bottom-3.5 text-white">
                                        <span className="inline-flex items-center gap-1 rounded-full bg-white/92 px-2 py-0.5 text-[11px] font-medium text-ink">
                                            <Footprints className="h-3 w-3 text-gold-deep" />
                                            7 min to Rand
                                        </span>
                                        <p className="mt-1.5 font-display text-sm font-semibold sm:text-base">
                                            Off-campus housing
                                        </p>
                                    </div>
                                </div>
                            </a>

                            <a
                                href={PLATFORM_LINKS.lostFound}
                                className="group flex flex-col justify-between rounded-2xl border border-border bg-surface p-4 transition-all hover:border-border-strong hover:shadow-[0_6px_24px_rgba(22,21,19,0.06)] sm:p-5"
                            >
                                <div className="flex items-center justify-between gap-2">
                                    <span className="inline-flex items-center gap-1.5 rounded-full bg-[#e6f2e8] px-2.5 py-0.5 text-[11px] font-semibold text-[#265d34]">
                                        <span className="live-dot h-1.5 w-1.5 rounded-full bg-[#265d34]" />
                                        Live feed
                                    </span>
                                    <ArrowRight className="h-4 w-4 text-ink-subtle transition-transform group-hover:translate-x-0.5 group-hover:text-ink" />
                                </div>
                                <div className="mt-4">
                                    <p className="font-display text-sm font-semibold text-ink sm:text-base">
                                        Campus Lost &amp; Found
                                    </p>
                                    <p className="mt-1 text-xs leading-relaxed text-ink-muted">
                                        Search lost keys, AirPods, wallets, and
                                        items turned in at Sarratt or Rand.
                                    </p>
                                </div>
                            </a>
                        </div>
                    </div>
                </div>
            </div>
        </section>
    );
}
