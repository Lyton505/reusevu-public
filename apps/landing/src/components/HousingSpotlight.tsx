import Image from 'next/image';
import {
    ArrowRight,
    BadgeCheck,
    CalendarDays,
    Home,
    MapPin,
} from 'lucide-react';
import { PLATFORM_LINKS } from '@/lib/constants';

const HOUSING_POINTS = [
    {
        icon: Home,
        text: 'Apartments and houses a short walk or ride from campus',
    },
    {
        icon: CalendarDays,
        text: 'Summer and semester subleases when plans change',
    },
    {
        icon: BadgeCheck,
        text: 'Posted by verified Vanderbilt students, not random landlords',
    },
];

/**
 * Off-campus housing feature band: copy and a photo collage with
 * floating labels.
 *
 * @returns {JSX.Element} The housing spotlight section.
 */
export function HousingSpotlight() {
    return (
        <section className="px-4 pt-20 sm:px-6 lg:px-8">
            <div className="relative mx-auto max-w-7xl overflow-hidden rounded-[32px] bg-linear-to-br from-[#dff0ff] via-[#eef6ff] to-[#fff4dc]">
                <div className="grid items-center gap-12 px-6 py-12 sm:px-10 md:grid-cols-2 md:px-14 md:py-16">
                    <div>
                        <span className="inline-flex items-center gap-2 rounded-full bg-ink px-3 py-1 text-xs font-bold uppercase tracking-wide text-lime">
                            New on ReuseVU
                        </span>
                        <h2 className="mt-4 font-display text-4xl font-extrabold leading-[1.05] tracking-tight text-ink sm:text-5xl">
                            Off-campus housing, minus the group chat chaos.
                        </h2>
                        <p className="mt-4 max-w-md text-lg text-gray-700">
                            Find a place for next year or hand off your lease to
                            someone you can actually trust.
                        </p>
                        <ul className="mt-6 space-y-3">
                            {HOUSING_POINTS.map((point) => {
                                const Icon = point.icon;
                                return (
                                    <li
                                        key={point.text}
                                        className="flex items-start gap-3 text-gray-800"
                                    >
                                        <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-white shadow-sm">
                                            <Icon className="h-4 w-4 text-[#1d4ed8]" />
                                        </span>
                                        {point.text}
                                    </li>
                                );
                            })}
                        </ul>
                        <a
                            href={PLATFORM_LINKS.housing}
                            className="group mt-8 inline-flex items-center gap-2 rounded-full bg-[#1d4ed8] px-6 py-3.5 font-semibold text-white shadow-lg transition-transform hover:-translate-y-0.5"
                        >
                            Browse housing
                            <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
                        </a>
                    </div>

                    <div className="relative mx-auto h-[19rem] w-full max-w-lg sm:h-[26rem]">
                        <div className="absolute left-0 top-0 h-[70%] w-[72%] overflow-hidden rounded-3xl border-[6px] border-white shadow-xl">
                            <Image
                                src="/landing/housing-living.jpg"
                                alt="Bright apartment living room with a sofa and plants"
                                fill
                                sizes="(min-width: 990px) 360px, 70vw"
                                className="object-cover"
                            />
                        </div>
                        <div className="absolute bottom-0 right-0 h-[52%] w-[52%] rotate-3 overflow-hidden rounded-3xl border-[6px] border-white shadow-xl">
                            <Image
                                src="/landing/housing-bedroom.jpg"
                                alt="Bedroom with a made bed and bedside lamps"
                                fill
                                sizes="(min-width: 990px) 260px, 50vw"
                                className="object-cover"
                            />
                        </div>
                        <div className="absolute bottom-6 left-4 h-[30%] w-[34%] -rotate-6 overflow-hidden rounded-2xl border-[5px] border-white shadow-lg">
                            <Image
                                src="/landing/housing-kitchen.jpg"
                                alt="Modern kitchen with white cabinets"
                                fill
                                sizes="180px"
                                className="object-cover"
                            />
                        </div>

                        <span className="float-soft absolute right-2 top-6 flex items-center gap-1.5 rounded-full bg-white px-3 py-1.5 text-sm font-semibold text-ink shadow-lg">
                            <MapPin className="h-4 w-4 text-[#e8590c]" />
                            Near campus
                        </span>
                        <span
                            className="float-soft absolute left-[44%] top-[58%] rounded-full bg-lime px-3 py-1.5 text-sm font-bold text-ink shadow-lg"
                            style={{ animationDelay: '1.2s' }}
                        >
                            Summer sublease
                        </span>
                    </div>
                </div>
            </div>
        </section>
    );
}
