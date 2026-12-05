'use client';

import { ChevronLeft, ChevronRight } from 'lucide-react';

interface PaginationProps {
    currentPage: number;
    totalPages: number;
    onPageChange: (page: number) => void;
}

/**
 * Clean pagination controls aligned with the ReuseVU design system.
 */
export function Pagination({
    currentPage,
    totalPages,
    onPageChange,
}: PaginationProps) {
    const canGoPrev = currentPage > 1;
    const canGoNext = currentPage < totalPages;

    const getPageNumbers = () => {
        const pages: (number | string)[] = [];
        const showPages = 5;

        if (totalPages <= showPages) {
            for (let i = 1; i <= totalPages; i++) {
                pages.push(i);
            }
        } else {
            pages.push(1);
            if (currentPage > 3) pages.push('...');
            const start = Math.max(2, currentPage - 1);
            const end = Math.min(totalPages - 1, currentPage + 1);
            for (let i = start; i <= end; i++) {
                pages.push(i);
            }
            if (currentPage < totalPages - 2) pages.push('...');
            pages.push(totalPages);
        }

        return pages;
    };

    if (totalPages <= 1) {
        return null;
    }

    return (
        <nav
            aria-label="Pagination"
            className="mt-10 mb-4 flex items-center justify-center gap-1.5"
        >
            <button
                type="button"
                onClick={() => canGoPrev && onPageChange(currentPage - 1)}
                disabled={!canGoPrev}
                className="flex h-9 w-9 items-center justify-center rounded-full border border-[#e7e4dd] bg-white text-[#161513] transition-colors hover:border-[#d4cfc4] hover:bg-[#faf9f6] disabled:cursor-not-allowed disabled:opacity-40"
                aria-label="Previous page"
            >
                <ChevronLeft className="h-4 w-4" />
            </button>

            <div className="flex items-center gap-1">
                {getPageNumbers().map((page, index) => {
                    if (page === '...') {
                        return (
                            <span
                                key={`ellipsis-${index}`}
                                className="px-2 text-sm text-[#8a847c]"
                            >
                                &hellip;
                            </span>
                        );
                    }

                    const isCurrent = currentPage === page;
                    return (
                        <button
                            key={page}
                            type="button"
                            onClick={() => onPageChange(page as number)}
                            aria-current={isCurrent ? 'page' : undefined}
                            className={`h-9 min-w-9 rounded-full px-3 text-sm font-medium tabular-nums transition-colors ${
                                isCurrent
                                    ? 'bg-[#161513] text-white'
                                    : 'text-[#57534e] hover:bg-[#f3f1ec] hover:text-[#161513]'
                            }`}
                        >
                            {page}
                        </button>
                    );
                })}
            </div>

            <button
                type="button"
                onClick={() => canGoNext && onPageChange(currentPage + 1)}
                disabled={!canGoNext}
                className="flex h-9 w-9 items-center justify-center rounded-full border border-[#e7e4dd] bg-white text-[#161513] transition-colors hover:border-[#d4cfc4] hover:bg-[#faf9f6] disabled:cursor-not-allowed disabled:opacity-40"
                aria-label="Next page"
            >
                <ChevronRight className="h-4 w-4" />
            </button>
        </nav>
    );
}
