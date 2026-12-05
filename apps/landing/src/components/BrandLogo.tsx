interface BrandLogoProps {
    /** Light background (default) or dark background (footer / dark panels). */
    tone?: 'light' | 'dark';
    /** Size preset. */
    size?: 'sm' | 'md' | 'lg';
}

const SIZE_STYLES = {
    sm: 'text-lg',
    md: 'text-xl',
    lg: 'text-2xl',
} as const;

/**
 * Clean typographic ReuseVU wordmark.
 *
 * @param {BrandLogoProps} props - Component props.
 * @returns {JSX.Element} The wordmark.
 */
export function BrandLogo({ tone = 'light', size = 'md' }: BrandLogoProps) {
    const isDark = tone === 'dark';

    return (
        <span
            className={`inline-flex shrink-0 items-center font-display ${SIZE_STYLES[size]} font-bold tracking-[-0.03em] ${
                isDark ? 'text-white' : 'text-ink'
            }`}
        >
            Reuse
            <span className={isDark ? 'text-gold' : 'text-gold-deep'}>VU</span>
        </span>
    );
}
