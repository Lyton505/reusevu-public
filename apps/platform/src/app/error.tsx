'use client';

export default function GlobalError({
    error,
    reset,
}: {
    error: Error & { digest?: string };
    reset: () => void;
}) {
    return (
        <html>
            <body>
                <div style={{ padding: 32, textAlign: 'center' }}>
                    <h1>Something went wrong 😕</h1>

                    <p>
                        We ran into an unexpected issue while loading ReuseVU.
                        Please try again in a moment.
                    </p>

                    <button
                        onClick={() => reset()}
                        style={{
                            marginTop: 16,
                            padding: '10px 16px',
                            borderRadius: 6,
                        }}
                    >
                        Try again later
                    </button>

                    {/* {process.env.NODE_ENV === 'production' && error.digest && (
                        <p
                            style={{
                                marginTop: 24,
                                opacity: 0.6,
                                fontSize: 12,
                            }}
                        >
                            Error reference: {error.digest}
                        </p>
                    )} */}
                </div>
            </body>
        </html>
    );
}
