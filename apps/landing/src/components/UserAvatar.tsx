interface UserAvatarProps {
    name: string;
    size?: 'sm' | 'md' | 'lg';
    className?: string;
}

/**
 * User avatar component with brown circle and first letter initial
 * Used for both user profiles and seller avatars
 * @param name - User's full name or first name
 * @param size - Avatar size (sm: 32px, md: 40px, lg: 48px)
 * @param className - Additional CSS classes
 */
export function UserAvatar({
    name,
    size = 'md',
    className = '',
}: UserAvatarProps) {
    const initial = name ? name.charAt(0).toUpperCase() : '?';

    const sizeClasses = {
        sm: 'w-8 h-8 text-sm',
        md: 'w-10 h-10 text-base',
        lg: 'w-12 h-12 text-lg',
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
