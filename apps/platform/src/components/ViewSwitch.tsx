'use client';

import Link from 'next/link';
import {
    House,
    PackageSearch,
    ShoppingBag,
    type LucideIcon,
} from 'lucide-react';

/**
 * Top-level sections of the home page.
 */
export type HomeView = 'marketplace' | 'housing' | 'lost-found';

interface ViewOption {
    value: HomeView;
    label: string;
    href: string;
    icon: LucideIcon;
}

const VIEW_OPTIONS: ViewOption[] = [
    {
        value: 'marketplace',
        label: 'Marketplace',
        href: '/',
        icon: ShoppingBag,
    },
    { value: 'housing', label: 'Housing', href: '/?view=housing', icon: House },
    {
        value: 'lost-found',
        label: 'Lost & Found',
        href: '/?view=lost-found',
        icon: PackageSearch,
    },
];

interface ViewSwitchProps {
    /** The section being shown. */
    value: HomeView;
}

/**
 * Single-line segmented switch between Marketplace, Housing, and Lost & Found.
 *
 * @param {ViewSwitchProps} props - Component props.
 * @returns {JSX.Element} The segmented switcher.
 */
export function ViewSwitch({ value }: ViewSwitchProps) {
    return (
        <div className="border-b border-[#e7e4dd] bg-white">
            <div className="mx-auto max-w-7xl px-4 py-2.5 sm:px-6 lg:px-8">
                <div
                    role="tablist"
                    aria-label="Browse"
                    className="inline-flex max-w-full overflow-x-auto rounded-full border border-[#e7e4dd] bg-[#f3f1ec] p-1 scrollbar-hide"
                >
                    {VIEW_OPTIONS.map((option) => {
                        const isActive = option.value === value;
                        const Icon = option.icon;
                        return (
                            <Link
                                key={option.value}
                                href={option.href}
                                role="tab"
                                aria-selected={isActive}
                                className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-3 py-1.5 text-xs font-medium transition-all sm:px-4 sm:text-sm ${
                                    isActive
                                        ? 'bg-white text-[#161513] shadow-[0_1px_2px_rgba(22,21,19,0.08)]'
                                        : 'text-[#57534e] hover:text-[#161513]'
                                }`}
                            >
                                <Icon
                                    className={`h-3.5 w-3.5 shrink-0 sm:h-4 sm:w-4 ${
                                        isActive
                                            ? 'text-[#967028]'
                                            : 'text-[#8a847c]'
                                    }`}
                                />
                                {option.label}
                            </Link>
                        );
                    })}
                </div>
            </div>
        </div>
    );
}
