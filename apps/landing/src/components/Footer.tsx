import Link from 'next/link';
import { CATEGORIES } from '@/lib/constants';
import { appConfig } from '@/lib/config';

/**
 * Footer component with brand, links, and copyright
 */
export function Footer() {
    return (
        <footer className="bg-gray-900 text-gray-300">
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
                <div className="grid grid-cols-1 md:grid-cols-4 gap-8">
                    {/* Brand + Mission */}
                    <div className="md:col-span-2">
                        <div className="flex items-center gap-2 mb-4">
                            <span className="text-3xl">🐿️</span>
                            <span className="text-2xl font-bold text-white">
                                ReuseVU
                            </span>
                        </div>
                        <p className="text-sm max-w-md">
                            The student-to-student marketplace at Vanderbilt
                            University. Buy, sell, and reuse everything from
                            textbooks to furniture. Not affiliated with
                            Vanderbilt University.
                        </p>
                        <div className="mt-2">By students, for students.</div>
                    </div>

                    {/* Categories */}
                    <div>
                        <h3 className="text-white font-semibold mb-4">
                            Browse
                        </h3>
                        <ul className="space-y-2">
                            {CATEGORIES.slice(0, 6).map((category) => (
                                <li key={category.slug}>
                                    <Link
                                        href={`${appConfig.platformBaseUrl}/?category=${category.slug}`}
                                        className="text-sm hover:text-accent transition-colors"
                                    >
                                        {category.label}
                                    </Link>
                                </li>
                            ))}
                        </ul>
                    </div>

                    {/* Info Links */}
                    <div>
                        <h3 className="text-white font-semibold mb-4">Info</h3>
                        <ul className="space-y-2">
                            <li>
                                <Link
                                    href="/safety"
                                    className="text-sm hover:text-accent transition-colors"
                                >
                                    Safety & Guidelines
                                </Link>
                            </li>
                            <li>
                                <Link
                                    href="/contact"
                                    className="text-sm hover:text-accent transition-colors"
                                >
                                    Contact
                                </Link>
                            </li>
                            <li>
                                <Link
                                    href="/about"
                                    className="text-sm hover:text-accent transition-colors"
                                >
                                    About Us
                                </Link>
                            </li>
                            <li>
                                <Link
                                    href="/terms"
                                    className="text-sm hover:text-accent transition-colors"
                                >
                                    Terms of Service
                                </Link>
                            </li>
                        </ul>
                    </div>
                </div>

                {/* Copyright */}
                <div className="mt-8 pt-8 border-t border-gray-800 text-center text-sm">
                    <p>
                        © {new Date().getFullYear()} ReuseVU. All rights
                        reserved.
                    </p>
                </div>
            </div>
        </footer>
    );
}
