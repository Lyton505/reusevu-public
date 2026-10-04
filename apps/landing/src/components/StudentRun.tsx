import Image from 'next/image';
import { ArrowRight } from 'lucide-react';
import { appConfig } from '@/lib/config';
import { PLATFORM_LINKS } from '@/lib/constants';

/**
 * Community band: ReuseVU is built and maintained by Vanderbilt students.
 * Also carries the descriptive copy search engines use for the page.
 *
 * @returns {JSX.Element} The student run section.
 */
export function StudentRun() {
    return (
        <section className="px-4 py-20 sm:px-6 lg:px-8">
            <div className="relative mx-auto grid max-w-7xl overflow-hidden rounded-[32px] bg-ink text-white md:grid-cols-2">
                <div className="relative min-h-[16rem] md:min-h-full">
                    <Image
                        src="/landing/hero-friends.jpg"
                        alt="Group of friends sitting with their arms around each other"
                        fill
                        sizes="(min-width: 990px) 640px, 100vw"
                        className="object-cover"
                    />
                    <div
                        className="absolute inset-0 bg-linear-to-t from-ink/70 to-transparent md:bg-linear-to-r md:from-transparent md:to-ink"
                        aria-hidden="true"
                    />
                </div>

                <div className="relative px-6 py-12 sm:px-10 md:px-14 md:py-16">
                    <span className="font-hand text-3xl font-bold text-gold">
                        By students, for students
                    </span>
                    <h2 className="mt-2 font-display text-4xl font-extrabold leading-[1.05] tracking-tight sm:text-5xl">
                        Run by Vandy students to make campus life easier.
                    </h2>
                    <p className="mt-5 max-w-lg text-white/80">
                        ReuseVU, or Reuse Vandy, started as a better way to find
                        things people were selling in campus group chats. Now it
                        is a student-maintained one stop shop for Vanderbilt:
                        buy and sell textbooks, furniture, electronics, and
                        clothes, find off-campus housing and subleases, and give
                        pre-loved stuff a second life.
                    </p>
                    <div className="mt-8 flex flex-wrap gap-3">
                        <a
                            href={appConfig.discordInviteLink}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="group inline-flex items-center gap-2 rounded-full bg-gold px-6 py-3.5 font-semibold text-ink transition-transform hover:-translate-y-0.5"
                        >
                            Join the Discord
                            <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
                        </a>
                        <a
                            href={PLATFORM_LINKS.verify}
                            className="inline-flex items-center rounded-full px-6 py-3.5 font-semibold ring-2 ring-white/40 transition-colors hover:bg-white/10"
                        >
                            Get verified
                        </a>
                    </div>
                    <p className="mt-8 text-xs text-white/50">
                        Not affiliated with Vanderbilt University.
                    </p>
                </div>
            </div>
        </section>
    );
}
