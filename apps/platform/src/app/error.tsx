'use client';

export default function GlobalError({
    reset,
}: {
    error: Error & { digest?: string };
    reset: () => void;
}) {
    const discordUrl = process.env.NEXT_PUBLIC_DISCORD_URL;

    return (
        <div className="flex min-h-[60vh] items-center justify-center px-4 py-16">
            <div className="w-full max-w-md rounded-2xl border border-[#e7e4dd] bg-white p-8 text-center">
                <h1 className="font-display text-xl font-semibold text-[#161513]">
                    Something went wrong
                </h1>

                <p className="mt-2 text-sm text-[#57534e]">
                    We ran into an unexpected issue while loading ReuseVU.
                    Please try again in a moment.
                </p>

                <button
                    type="button"
                    onClick={() => reset()}
                    className="mt-6 rounded-full bg-[#161513] px-6 py-2.5 text-sm font-medium text-white transition-colors hover:bg-[#2a2825]"
                >
                    Try again
                </button>

                {discordUrl && (
                    <p className="mt-5 text-xs text-[#8a847c]">
                        Still having trouble?{' '}
                        <a
                            href={discordUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="font-medium text-[#967028] underline underline-offset-2 hover:text-[#161513]"
                        >
                            Let us know on Discord
                        </a>
                    </p>
                )}
            </div>
        </div>
    );
}
