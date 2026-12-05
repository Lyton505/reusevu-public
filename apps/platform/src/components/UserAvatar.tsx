interface UserAvatarProps {
    name: string;
    imageUrl?: string | null;
    size?: 'sm' | 'md' | 'lg' | 'xl';
    className?: string;
}

const SIZE_CLASSES = {
    sm: 'h-8 w-8 text-xs',
    md: 'h-10 w-10 text-sm',
    lg: 'h-12 w-12 text-base',
    xl: 'h-16 w-16 text-xl',
} as const;

/**
 * Branded user avatar with dark ink circle and Vanderbilt gold initial.
 */
export function UserAvatar({
    name,
    imageUrl,
    size = 'md',
    className = '',
}: UserAvatarProps) {
    const initial = name ? name.trim().charAt(0).toUpperCase() : '?';

    if (imageUrl) {
        return (
            <img
                src={imageUrl}
                alt={`${name}'s avatar`}
                className={`${SIZE_CLASSES[size]} shrink-0 rounded-full border border-[#e7e4dd] object-cover ${className}`}
            />
        );
    }

    return (
        <div
            className={`${SIZE_CLASSES[size]} flex shrink-0 items-center justify-center rounded-full bg-[#161513] font-display font-semibold text-[#cfae70] ${className}`}
            aria-label={`${name}'s avatar`}
        >
            {initial}
        </div>
    );
}
