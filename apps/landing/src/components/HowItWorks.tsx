import { Handshake, MailCheck, Search } from 'lucide-react';

const STEPS = [
    {
        icon: MailCheck,
        title: 'Verify with your Vandy email',
        description:
            'One quick check keeps ReuseVU students only, so you always know who you are dealing with.',
        tint: 'bg-[#ffd45c]',
    },
    {
        icon: Search,
        title: 'Browse or post in minutes',
        description:
            'Search everything students are selling or renting, or snap a photo and list your own.',
        tint: 'bg-[#9fd3ff]',
    },
    {
        icon: Handshake,
        title: 'Meet up on campus',
        description:
            'Message the seller, pick a spot like Rand or the library, and check the item before you pay.',
        tint: 'bg-lime',
    },
];

/**
 * Three numbered steps explaining how buying, selling, and renting works.
 *
 * @returns {JSX.Element} The how it works section.
 */
export function HowItWorks() {
    return (
        <section className="mx-auto max-w-7xl px-4 pt-20 sm:px-6 lg:px-8">
            <h2 className="mb-8 font-display text-3xl font-extrabold tracking-tight text-ink sm:text-4xl">
                How it works
            </h2>
            <ol className="grid gap-4 md:grid-cols-3">
                {STEPS.map((step, index) => {
                    const Icon = step.icon;
                    return (
                        <li
                            key={step.title}
                            className="relative overflow-hidden rounded-3xl border border-gray-200 bg-white p-6 transition-shadow hover:shadow-xl"
                        >
                            <span
                                className="absolute -right-2 -top-6 font-display text-[7rem] font-extrabold leading-none text-gray-100"
                                aria-hidden="true"
                            >
                                {index + 1}
                            </span>
                            <span
                                className={`relative flex h-12 w-12 items-center justify-center rounded-2xl ${step.tint}`}
                            >
                                <Icon className="h-6 w-6 text-ink" />
                            </span>
                            <h3 className="relative mt-5 font-display text-xl font-bold text-ink">
                                {step.title}
                            </h3>
                            <p className="relative mt-2 text-gray-600">
                                {step.description}
                            </p>
                        </li>
                    );
                })}
            </ol>
        </section>
    );
}
