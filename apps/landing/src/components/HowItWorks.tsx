const STEPS = [
    {
        number: '01',
        title: 'Verify with your Vandy email',
        description:
            'Sign in with Google and confirm your @vanderbilt.edu address in seconds via Microsoft or email PIN so every buyer and seller is a real student.',
    },
    {
        number: '02',
        title: 'Browse, search, or list an item',
        description:
            'Search indexed campus listings and direct posts across Marketplace, Housing, and Lost & Found, or post your own photos in under a minute.',
    },
    {
        number: '03',
        title: 'Meet up safely on campus',
        description:
            'Reach out directly to the student, pick a public spot like Rand, Commons, or Stevenson, and inspect the item before you pay.',
    },
];

/**
 * Clean three-step overview explaining how ReuseVU works.
 *
 * @returns {JSX.Element} The how it works section.
 */
export function HowItWorks() {
    return (
        <section className="mx-auto max-w-7xl px-4 pt-16 sm:px-6 lg:px-8 lg:pt-24">
            <div className="mb-10 max-w-xl">
                <p className="text-xs font-semibold uppercase tracking-[0.12em] text-gold-deep">
                    How it works
                </p>
                <h2 className="mt-2 font-display text-2xl font-semibold tracking-[-0.02em] text-ink sm:text-3xl">
                    Simple, verified, and zero fees.
                </h2>
            </div>

            <ol className="grid gap-8 border-t border-border pt-8 md:grid-cols-3 md:gap-10">
                {STEPS.map((step) => (
                    <li key={step.number} className="flex flex-col">
                        <span className="font-display text-sm font-semibold tabular-nums text-gold-deep">
                            {step.number}
                        </span>
                        <h3 className="mt-3 font-display text-lg font-semibold text-ink">
                            {step.title}
                        </h3>
                        <p className="mt-2 text-sm leading-relaxed text-ink-muted">
                            {step.description}
                        </p>
                    </li>
                ))}
            </ol>
        </section>
    );
}
