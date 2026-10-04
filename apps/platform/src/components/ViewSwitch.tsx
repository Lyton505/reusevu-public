'use client';

import Link from 'next/link';
import {
    House,
    PackageSearch,
    ShoppingBag,
    type LucideIcon,
} from 'lucide-react';

/**
 * Top-level sections of the home page. Add Spots here when it ships.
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
 * Segmented switch between the home page sections.
 *
 * Each option is a link, so the section is part of the URL and survives a
 * refresh or a shared link.
 *
 * @param {ViewSwitchProps} props - Component props.
 * @returns {JSX.Element} The switch.
 */
export function ViewSwitch({ value }: ViewSwitchProps) {
    return (
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-4">
            <div
                role="tablist"
                aria-label="Browse"
                className="inline-flex p-1 bg-gray-100 rounded-full"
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
                            className={`flex items-center gap-2 px-4 py-2 rounded-full text-sm font-medium transition-colors ${
                                isActive
                                    ? 'bg-white text-gray-900 shadow-sm'
                                    : 'text-gray-600 hover:text-gray-900'
                            }`}
                        >
                            <Icon className="w-4 h-4" />
                            {option.label}
                        </Link>
                    );
                })}
            </div>
        </div>
    );
}
