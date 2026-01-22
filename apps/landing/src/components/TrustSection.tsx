import { BadgeCheck, Recycle, Users } from 'lucide-react';

/**
 * Trust section - highlights verified students and safety
 * Small, concise section with icons and bullet points
 */
export function TrustSection() {
    return (
        <section className="py-12 bg-gray-50">
            <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8">
                <div className="text-center mb-8">
                    <span className="inline-block bg-accent text-black text-sm font-semibold px-4 py-2 rounded-full mb-4">
                        Verified students
                    </span>
                    <h2 className="text-3xl font-bold mb-3">
                        Buy with confidence
                    </h2>
                    <p className="text-gray-600 max-w-2xl mx-auto">
                        Shop from verified Vanderbilt students and check out
                        items in person before buying
                    </p>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
                    <div className="flex flex-col items-center text-center">
                        <div className="w-12 h-12 bg-blue-100 rounded-full flex items-center justify-center mb-4">
                            <BadgeCheck
                                className="h-6 w-6 text-blue-600"
                                strokeWidth={2}
                            />
                        </div>
                        <h3 className="font-semibold mb-2">Verified sellers</h3>
                        <p className="text-sm text-gray-600">
                            All sellers verified students
                        </p>
                    </div>

                    <div className="flex flex-col items-center text-center">
                        <div className="w-12 h-12 bg-green-100 rounded-full flex items-center justify-center mb-4">
                            <Recycle
                                className="h-6 w-6 text-green-600"
                                strokeWidth={2}
                            />
                        </div>
                        <h3 className="font-semibold mb-2">
                            Reuse and recycle
                        </h3>
                        <p className="text-sm text-gray-600">
                            Give preloved items a second life and reduce waste
                            on campus
                        </p>
                    </div>

                    <div className="flex flex-col items-center text-center">
                        <div className="w-12 h-12 bg-accent/20 rounded-full flex items-center justify-center mb-4">
                            <Users
                                className="h-6 w-6 text-accent"
                                strokeWidth={2}
                            />
                        </div>
                        <h3 className="font-semibold mb-2">
                            Student community
                        </h3>
                        <p className="text-sm text-gray-600">
                            Buy and sell within a trusted campus community
                        </p>
                    </div>
                </div>
            </div>
        </section>
    );
}
