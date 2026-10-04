'use client';

import { useEffect, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { ArrowRight, BadgeCheck } from 'lucide-react';
import { PLATFORM_LINKS, getCategoryUrl } from '@/lib/constants';

/**
 * Ellipse in hero frame coordinates. The frame is 3:2, so the SVG viewBox
 * is 150 x 100 and all values are in those units.
 */
interface SceneOutline {
    cx: number;
    cy: number;
    rx: number;
    ry: number;
}

/**
 * One rotating hero scene: copy on the left, framed photo on the right with
 * an outline drawn around the featured item and a price tag hanging off it.
 */
interface HeroScene {
    id: string;
    tabLabel: string;
    title: string;
    subtitle: string;
    cta: { label: string; href: string };
    image: string;
    alt: string;
    gradient: string;
    outline: SceneOutline;
    tag: { label: string; x: number; y: number }; // x, y in percent of frame
    tone: 'lime' | 'ink'; // ink keeps the outline readable on bright photos
}

const TONE_STYLES = {
    lime: { stroke: 'var(--color-lime)', tag: 'bg-lime text-ink' },
    ink: { stroke: 'var(--color-ink)', tag: 'bg-ink text-lime' },
};

const SCENE_DURATION_MS = 6500;

const HERO_SCENES: HeroScene[] = [
    {
        id: 'move-in',
        tabLabel: 'Move-in',
        title: 'Furnish your place for less.',
        subtitle:
            'Couches, desks, lamps, and mini fridges from students moving out down the hall.',
        cta: { label: 'Shop furniture', href: getCategoryUrl('furniture') },
        image: '/landing/hero-sofa.jpg',
        alt: 'Green velvet sofa against a white wall',
        gradient: 'from-[#063b37] via-[#0f766e] to-[#7fd8c4]',
        outline: { cx: 76.5, cy: 60, rx: 66, ry: 26 },
        tag: { label: '$120', x: 74, y: 16 },
        tone: 'lime',
    },
    {
        id: 'housing',
        tabLabel: 'Housing',
        title: 'Your off-campus place starts here, Vandy.',
        subtitle:
            'Apartments, houses, and subleases near campus, posted by students who have lived there.',
        cta: { label: 'Find housing', href: PLATFORM_LINKS.housing },
        image: '/landing/hero-house.jpg',
        alt: 'White house with a wraparound porch and green lawn',
        gradient: 'from-[#0b2a5b] via-[#1d4ed8] to-[#8ec5ff]',
        outline: { cx: 75, cy: 51, rx: 57, ry: 33 },
        tag: { label: '$950/mo', x: 66, y: 10 },
        tone: 'lime',
    },
    {
        id: 'gameday',
        tabLabel: 'Gameday',
        title: 'Gameday gear, sorted. Anchor down.',
        subtitle:
            'Jerseys, tailgate chairs, coolers, and black-and-gold everything from fellow Dores.',
        cta: {
            label: 'Shop gameday finds',
            href: getCategoryUrl('sports-equipment'),
        },
        image: '/landing/hero-football.jpg',
        alt: 'Football resting on the turf of a field',
        gradient: 'from-[#0d0c0a] via-[#3d321c] to-[#cfae70]',
        outline: { cx: 74, cy: 33, rx: 31, ry: 20 },
        tag: { label: '$25', x: 76, y: 62 },
        tone: 'lime',
    },
    {
        id: 'tech',
        tabLabel: 'Tech',
        title: 'Upgrade your setup without the markup.',
        subtitle:
            'Laptops, monitors, headphones, and calculators at student prices.',
        cta: { label: 'Shop electronics', href: getCategoryUrl('electronics') },
        image: '/landing/hero-headphones.jpg',
        alt: 'Black over-ear headphones on a yellow background',
        gradient: 'from-[#6b2109] via-[#e8590c] to-[#ffd166]',
        outline: { cx: 98, cy: 51, rx: 38, ry: 39 },
        tag: { label: '$40', x: 12, y: 20 },
        tone: 'ink',
    },
];

/**
 * Builds a hand-drawn looking loop around an ellipse. The stroke runs a bit
 * more than one full turn with a slight wobble, like a marker circle.
 *
 * @param {SceneOutline} outline - The ellipse to trace, in viewBox units.
 * @returns {string} An SVG path `d` attribute.
 */
function buildScribblePath(outline: SceneOutline): string {
    const steps = 72;
    const turns = 1.12;
    const startAngle = -Math.PI * 0.6;
    const points: Array<[number, number]> = [];

    for (let i = 0; i <= steps; i += 1) {
        const progress = i / steps;
        const angle = startAngle + progress * turns * Math.PI * 2;
        const wobble = 1 + 0.035 * Math.sin(angle * 3) + 0.05 * progress;
        points.push([
            outline.cx + outline.rx * wobble * Math.cos(angle),
            outline.cy + outline.ry * wobble * Math.sin(angle),
        ]);
    }

    let path = `M ${points[0][0].toFixed(2)} ${points[0][1].toFixed(2)}`;
    for (let i = 1; i < points.length - 1; i += 1) {
        const [x, y] = points[i];
        const midX = (x + points[i + 1][0]) / 2;
        const midY = (y + points[i + 1][1]) / 2;
        path += ` Q ${x.toFixed(2)} ${y.toFixed(2)} ${midX.toFixed(2)} ${midY.toFixed(2)}`;
    }
    return path;
}

/**
 * Builds the sagging string that connects the outline to the price tag.
 *
 * @param {HeroScene} scene - The scene whose outline and tag to connect.
 * @returns {string} An SVG path `d` attribute.
 */
function buildStringPath(scene: HeroScene): string {
    const { cx, cy, rx, ry } = scene.outline;
    const tagX = scene.tag.x * 1.5;
    const tagY = scene.tag.y;
    const angle = Math.atan2((tagY - cy) / ry, (tagX - cx) / rx);
    const anchorX = cx + rx * 1.03 * Math.cos(angle);
    const anchorY = cy + ry * 1.03 * Math.sin(angle);
    const sagX = (anchorX + tagX) / 2;
    const sagY = Math.max(anchorY, tagY) + 4;
    return `M ${anchorX.toFixed(2)} ${anchorY.toFixed(2)} Q ${sagX.toFixed(2)} ${sagY.toFixed(2)} ${tagX.toFixed(2)} ${tagY.toFixed(2)}`;
}

/**
 * Framed photo for the active scene with the outline, string, price tag,
 * and spark animations layered on top.
 *
 * @param {object} props - Component props.
 * @param {number} props.activeIndex - Index of the scene currently shown.
 * @returns {JSX.Element} The framed hero photo.
 */
function HeroFrame({ activeIndex }: { activeIndex: number }) {
    const scene = HERO_SCENES[activeIndex];
    const tone = TONE_STYLES[scene.tone];

    return (
        <div className="relative mx-auto w-full max-w-xl float-soft">
            <div className="relative rounded-[28px] bg-white p-2 shadow-[0_30px_60px_-20px_rgba(0,0,0,0.5)] sm:p-3">
                <div className="relative aspect-[3/2] overflow-hidden rounded-[20px] bg-gray-200">
                    {HERO_SCENES.map((item, index) => (
                        <div
                            key={item.id}
                            className={`absolute inset-0 transition-opacity duration-700 ${
                                index === activeIndex
                                    ? 'opacity-100 hero-photo'
                                    : 'opacity-0'
                            }`}
                            aria-hidden={index !== activeIndex}
                        >
                            <Image
                                src={item.image}
                                alt={item.alt}
                                fill
                                priority={index === 0}
                                sizes="(min-width: 990px) 560px, 92vw"
                                className="object-cover"
                            />
                        </div>
                    ))}
                </div>

                {/* Overlay sits outside the clipped photo so the tag can hang over the frame */}
                <div
                    key={scene.id}
                    className="pointer-events-none absolute inset-2 sm:inset-3"
                    aria-hidden="true"
                >
                    <svg
                        viewBox="0 0 150 100"
                        preserveAspectRatio="none"
                        className="absolute inset-0 h-full w-full overflow-visible"
                    >
                        <path
                            d={buildScribblePath(scene.outline)}
                            pathLength={1}
                            fill="none"
                            stroke={tone.stroke}
                            strokeWidth={1.1}
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            className="hero-outline"
                            style={{
                                filter: 'drop-shadow(0 1px 1.5px rgb(0 0 0 / 0.35))',
                            }}
                        />
                        <path
                            d={buildStringPath(scene)}
                            pathLength={1}
                            fill="none"
                            stroke={tone.stroke}
                            strokeWidth={0.6}
                            strokeLinecap="round"
                            className="hero-string"
                        />
                    </svg>

                    <div
                        className="absolute"
                        style={{
                            left: `${scene.tag.x}%`,
                            top: `${scene.tag.y}%`,
                        }}
                    >
                        <div className="absolute -left-2 top-0 -translate-y-1/2">
                            <div
                                className={`hero-tag relative flex items-center rounded-r-xl py-1.5 pl-6 pr-3 font-display text-base font-extrabold shadow-lg sm:py-2 sm:pl-7 sm:pr-4 sm:text-2xl ${tone.tag}`}
                                style={{
                                    clipPath:
                                        'polygon(14px 0, 100% 0, 100% 100%, 14px 100%, 0 50%)',
                                }}
                            >
                                <span className="absolute left-3 top-1/2 h-2 w-2 -translate-y-1/2 rounded-full bg-white ring-2 ring-ink/70" />
                                {scene.tag.label}
                            </div>
                        </div>
                        {[-38, 0, 38].map((rotation, index) => (
                            <span
                                key={rotation}
                                className="absolute -top-9 left-10 block h-2 w-2 sm:left-14"
                                style={{
                                    transform: `rotate(${rotation}deg)`,
                                    transformOrigin: '50% 260%',
                                }}
                            >
                                <span
                                    className="hero-spark block h-4 w-[3px] rounded-full bg-white"
                                    style={{
                                        animationDelay: `${2.1 + index * 0.08}s`,
                                    }}
                                />
                            </span>
                        ))}
                    </div>
                </div>
            </div>

            <div className="absolute -bottom-5 -left-3 flex items-center gap-2 rounded-full bg-white px-4 py-2 text-sm font-semibold text-ink shadow-xl sm:-left-6">
                <BadgeCheck className="h-5 w-5 text-[#2f7d4f]" />
                Verified Vandy students
            </div>
        </div>
    );
}

/**
 * Landing hero: a rounded gradient banner that rotates through campus
 * scenes (housing, move-in, gameday, tech). Advances when the active
 * progress bar finishes, pauses on hover or focus, and stays put for
 * visitors who prefer reduced motion.
 *
 * @returns {JSX.Element} The hero section.
 */
export function HeroShowcase() {
    const [activeIndex, setActiveIndex] = useState(0);
    const [isPaused, setIsPaused] = useState(false);
    const [prefersReducedMotion, setPrefersReducedMotion] = useState(false);
    const scene = HERO_SCENES[activeIndex];

    useEffect(() => {
        const query = window.matchMedia('(prefers-reduced-motion: reduce)');
        setPrefersReducedMotion(query.matches);

        /**
         * Keeps the reduced motion flag in sync with the OS setting.
         *
         * @param {MediaQueryListEvent} event - The media query change event.
         */
        const handleChange = (event: MediaQueryListEvent) => {
            setPrefersReducedMotion(event.matches);
        };
        query.addEventListener('change', handleChange);
        return () => query.removeEventListener('change', handleChange);
    }, []);

    /**
     * Moves to the next scene once the active progress bar fills.
     */
    const advanceScene = () => {
        setActiveIndex((index) => (index + 1) % HERO_SCENES.length);
    };

    const isHalted = isPaused || prefersReducedMotion;

    return (
        <section className="px-4 pt-4 sm:px-6 sm:pt-6 lg:px-8">
            <div
                className="relative mx-auto max-w-7xl overflow-hidden rounded-[32px]"
                onMouseEnter={() => setIsPaused(true)}
                onMouseLeave={() => setIsPaused(false)}
                onFocus={() => setIsPaused(true)}
                onBlur={() => setIsPaused(false)}
            >
                {HERO_SCENES.map((item, index) => (
                    <div
                        key={item.id}
                        className={`absolute inset-0 bg-linear-to-br ${item.gradient} transition-opacity duration-1000 ${
                            index === activeIndex ? 'opacity-100' : 'opacity-0'
                        }`}
                        aria-hidden="true"
                    />
                ))}
                <div
                    className="pointer-events-none absolute -right-24 -top-24 h-96 w-96 rounded-full bg-white/15 blur-3xl"
                    aria-hidden="true"
                />
                <div
                    className="pointer-events-none absolute -bottom-32 left-1/3 h-80 w-80 rounded-full bg-lime/20 blur-3xl"
                    aria-hidden="true"
                />

                <div className="relative grid items-center gap-10 px-5 pb-6 pt-6 sm:gap-12 sm:px-10 sm:pb-8 sm:pt-8 md:px-14 lg:grid-cols-[1.05fr_1fr] lg:gap-10 lg:pb-10 lg:pt-14">
                    <div className="text-white">
                        <h1 className="mb-4 inline-flex rounded-full bg-white/15 px-3 py-1 text-xs font-semibold backdrop-blur-sm sm:mb-6 sm:px-4 sm:py-1.5 sm:text-sm">
                            The one stop shop for Vanderbilt students
                        </h1>

                        <div
                            key={scene.id}
                            className="hero-copy min-h-[13.5rem] sm:min-h-[14rem] lg:min-h-[19rem]"
                            aria-live="polite"
                        >
                            <h2 className="font-display text-[2.1rem] font-extrabold leading-[1.08] tracking-tight sm:text-5xl lg:text-6xl">
                                {scene.title}
                            </h2>
                            <p className="mt-3 max-w-md text-[15px] text-white/90 sm:mt-4 sm:text-lg">
                                {scene.subtitle}
                            </p>
                            <div className="mt-6 flex flex-wrap items-center gap-2 sm:mt-7 sm:gap-3">
                                <Link
                                    href={scene.cta.href}
                                    className="group inline-flex items-center gap-2 rounded-full bg-white px-5 py-3 text-sm font-semibold text-ink shadow-lg transition-transform hover:-translate-y-0.5 sm:px-6 sm:py-3.5 sm:text-base"
                                >
                                    {scene.cta.label}
                                    <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
                                </Link>
                                <Link
                                    href={PLATFORM_LINKS.sell}
                                    className="inline-flex items-center rounded-full px-4 py-3 text-sm font-semibold text-white ring-2 ring-white/60 transition-colors hover:bg-white/10 sm:px-5 sm:py-3.5 sm:text-base"
                                >
                                    Sell something
                                </Link>
                            </div>
                        </div>
                    </div>

                    <HeroFrame activeIndex={activeIndex} />
                </div>

                <div className="relative flex gap-2 px-5 pb-6 sm:px-10 sm:pb-7 md:px-14">
                    {HERO_SCENES.map((item, index) => (
                        <button
                            key={item.id}
                            type="button"
                            onClick={() => setActiveIndex(index)}
                            className={`group flex min-w-0 flex-1 flex-col gap-2 text-left text-xs font-semibold sm:max-w-[9rem] sm:text-sm ${
                                index === activeIndex
                                    ? 'text-white'
                                    : 'text-white/60 hover:text-white'
                            }`}
                            aria-label={`Show ${item.tabLabel}`}
                            aria-current={index === activeIndex}
                        >
                            <span className="relative h-1 w-full overflow-hidden rounded-full bg-white/25">
                                {index === activeIndex && (
                                    <span
                                        key={`${item.id}-progress`}
                                        className="hero-progress absolute inset-0 rounded-full bg-white"
                                        data-paused={isHalted}
                                        style={{
                                            animationDuration: `${SCENE_DURATION_MS}ms`,
                                        }}
                                        onAnimationEnd={advanceScene}
                                    />
                                )}
                                {index < activeIndex && (
                                    <span className="absolute inset-0 rounded-full bg-white/70" />
                                )}
                            </span>
                            <span className="truncate">{item.tabLabel}</span>
                        </button>
                    ))}
                </div>
            </div>
        </section>
    );
}
