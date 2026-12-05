import Image from 'next/image';
import { ArrowRight } from 'lucide-react';
import { appConfig } from '@/lib/config';
import { PLATFORM_LINKS } from '@/lib/constants';

/**
 * Student-run community band with descriptive context and Discord / verification
 * actions.
 *
 * @returns {JSX.Element} The community section.
 */
export function StudentRun() {
    return (
        <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8 lg:py-24">
            <div className="grid overflow-hidden rounded-3xl bg-ink text-white md:grid-cols-12">
                <div className="relative min-h-[15rem] md:col-span-5 md:min-h-full">
                    <Image
                        src="/landing/hero-friends.jpg"
                        alt="Vanderbilt students hanging out together"
                        fill
                        sizes="(min-width: 990px) 520px, 100vw"
                        className="object-cover"
                    />
                    <div
                        className="absolute inset-0 bg-linear-to-t from-ink/80 via-ink/20 to-transparent md:bg-linear-to-r md:from-transparent md:via-ink/20 md:to-ink"
                        aria-hidden="true"
                    />
                </div>

                <div className="px-6 py-10 sm:px-10 md:col-span-7 md:px-12 md:py-14 lg:px-14">
                    <p className="text-xs font-semibold uppercase tracking-[0.14em] text-gold">
                        Student-built &amp; maintained
                    </p>
                    <h2 className="mt-3 font-display text-3xl font-semibold leading-[1.1] tracking-[-0.025em] text-white sm:text-4xl">
                        Built by Vandy students to make campus life simpler.
                    </h2>
                    <p className="mt-4 max-w-xl text-sm leading-relaxed text-white/75 sm:text-base">
                        ReuseVU started as a cleaner way to search campus buy
                        and sell chats from a laptop. Today it brings together
                        pre-loved items, off-campus housing and subleases, and
                        campus lost &amp; found in one verified home for
                        Vanderbilt students.
                    </p>

                    <div className="mt-8 flex flex-wrap items-center gap-3">
                        <a
                            href={PLATFORM_LINKS.verify}
                            className="group inline-flex items-center gap-2 rounded-full bg-gold px-6 py-3 text-sm font-semibold text-ink transition-colors hover:bg-[#d9bc82]"
                        >
                            Get verified
                            <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
                        </a>
                        <a
                            href={appConfig.discordInviteLink}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center rounded-full border border-white/25 px-5 py-3 text-sm font-medium text-white transition-colors hover:bg-white/10"
                        >
                            Join the Discord
                        </a>
                    </div>

                    <p className="mt-8 text-xs text-white/45">
                        Independent student project. Not affiliated with
                        Vanderbilt University.
                    </p>
                </div>
            </div>
        </section>
    );
}
