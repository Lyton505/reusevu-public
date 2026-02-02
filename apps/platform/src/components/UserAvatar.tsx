interface UserAvatarProps {
    name: string;
    imageUrl?: string | null;
    size?: 'sm' | 'md' | 'lg' | 'xl';
    className?: string;
}

/**
 * User avatar component with brown circle and first letter initial
 * Falls back to initial when no image URL is provided
 * Used for both user profiles and seller avatars
 * @param name - User's full name or first name
 * @param imageUrl - Optional profile image URL
 * @param size - Avatar size (sm: 32px, md: 40px, lg: 48px, xl: 64px)
 * @param className - Additional CSS classes
 */
export function UserAvatar({
    name,
    imageUrl,
    size = 'md',
    className = '',
}: UserAvatarProps) {
    const initial = name ? name.charAt(0).toUpperCase() : '?';

    const sizeClasses = {
        sm: 'w-8 h-8 text-sm',
        md: 'w-10 h-10 text-base',
        lg: 'w-12 h-12 text-lg',
        xl: 'w-16 h-16 text-2xl',
    };

    return (
        <div
            className={`
                ${sizeClasses[size]}
                rounded-full 
                bg-[#8B4513] 
                text-white 
                font-semibold 
                flex 
                items-center 
                justify-center 
                ${className}
            `}
            aria-label={`${name}'s avatar`}
        >
            {initial}
        </div>
    );
}
