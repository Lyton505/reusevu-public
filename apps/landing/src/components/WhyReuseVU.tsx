import { Users, BadgeCheck, Gift, Search } from 'lucide-react';

/**
 * Why ReuseVU section - key value propositions
 * Four feature cards explaining benefits
 */
export function WhyReuseVU() {
    const features = [
        {
            icon: Users,
            title: 'For students, by students',
            description: 'No strangers, no sketchy meetups.',
        },
        {
            icon: BadgeCheck,
            title: 'Verified listings',
            description: 'Confident listings from verified VU students only.',
        },
        {
            icon: Gift,
            title: 'Freebies galore',
            description: "One student's trash is another student's treasure.",
        },
        {
            icon: Search,
            title: 'Scout and buy stuff',
            description: 'Find what you need, when you need it.',
        },
    ];

    return (
        <section className="py-16 bg-white">
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
                <div className="text-center mb-12">
                    <h2 className="text-3xl font-bold mb-3">Why ReuseVU?</h2>
                    <p className="text-gray-600 max-w-2xl mx-auto">
                        The easiest way to buy and sell on campus
                    </p>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-8">
                    {features.map((feature) => {
                        const Icon = feature.icon;
                        return (
                            <div
                                key={feature.title}
                                className="text-center p-6 rounded-xl transition-all duration-200 hover:bg-accent/5"
                            >
                                <div className="w-16 h-16 bg-accent/20 rounded-full flex items-center justify-center mx-auto mb-4">
                                    <Icon
                                        className="h-8 w-8 text-accent"
                                        strokeWidth={2}
                                    />
                                </div>
                                <h3 className="font-semibold text-lg mb-2">
                                    {feature.title}
                                </h3>
                                <p className="text-sm text-gray-600">
                                    {feature.description}
                                </p>
                            </div>
                        );
                    })}
                </div>
            </div>
        </section>
    );
}
