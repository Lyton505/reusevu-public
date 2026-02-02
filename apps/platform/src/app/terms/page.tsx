import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';

export const metadata = {
    title: 'Terms of Service | ReUseVU',
    description:
        'Terms of Service for ReUseVU - Vanderbilt Student Marketplace',
};

/**
 * Terms of Service Page
 * Clean layout with brown-toned backgrounds for disclaimers
 * No login required, no navbar - just back to home
 */
export default function TermsPage() {
    return (
        <div className="min-h-screen bg-white">
            {/* Back to Home */}
            <div className="sticky top-0 z-50 bg-white/95 backdrop-blur-sm border-b border-gray-200">
                <div className="max-w-3xl mx-auto px-4 sm:px-6 py-4">
                    <Link
                        href="/"
                        className="inline-flex items-center gap-2 text-[#b68c3d] hover:text-[#a07a2f] transition-colors font-medium"
                    >
                        <ArrowLeft className="h-5 w-5" />
                        Back to Home
                    </Link>
                </div>
            </div>

            {/* Content */}
            <div className="max-w-3xl mx-auto px-4 sm:px-6 py-12">
                <div className="mb-12">
                    <h1 className="text-3xl font-bold text-gray-900 mb-4">
                        Terms of Service
                    </h1>
                    <p className="text-gray-600">
                        Effective Date: February 1, 2026
                    </p>
                </div>

                <div className="prose prose-gray max-w-none">
                    <p className="text-lg text-gray-700 mb-8">
                        Welcome to ReUseVU, operated by ReUseVU Inc.
                        (&quot;ReUseVU,&quot; &quot;we,&quot; &quot;us,&quot; or
                        &quot;our&quot;). These Terms of Service
                        (&quot;Terms&quot;) govern your access to and use of the
                        ReUseVU web application and related services
                        (collectively, the &quot;Service&quot;).
                    </p>

                    <p className="mb-8">
                        By accessing or using the Service, you agree to be
                        legally bound by these Terms. If you do not agree, do
                        not use the Service.
                    </p>

                    <section className="mb-10">
                        <h2 className="text-xl font-semibold text-gray-900 mb-4">
                            1. Eligibility
                        </h2>
                        <p className="mb-4">
                            You must be a current Vanderbilt University student
                            with a valid @vanderbilt.edu email address to use
                            ReUseVU. By creating an account, you represent and
                            warrant that:
                        </p>
                        <ul className="list-disc pl-6 space-y-2 text-gray-700">
                            <li>
                                You are currently enrolled at Vanderbilt
                                University
                            </li>
                            <li>You have a valid Vanderbilt email address</li>
                            <li>
                                All information you provide is truthful and
                                accurate
                            </li>
                            <li>
                                You have the legal capacity to enter into this
                                agreement
                            </li>
                        </ul>
                    </section>

                    <section className="mb-10">
                        <h2 className="text-xl font-semibold text-gray-900 mb-4">
                            2. Account Registration and Use
                        </h2>

                        <h3 className="text-lg font-medium text-gray-900 mb-3">
                            2.1 Single Account Policy
                        </h3>
                        <p className="mb-4">
                            You may maintain only one account at any time.
                            Creating multiple accounts is prohibited.
                        </p>

                        <h3 className="text-lg font-medium text-gray-900 mb-3">
                            2.2 Verification
                        </h3>
                        <p className="mb-4">
                            All users must verify their Vanderbilt email address
                            through our PIN-based verification system. Access to
                            the marketplace is restricted until verification is
                            complete.
                        </p>

                        <h3 className="text-lg font-medium text-gray-900 mb-3">
                            2.3 Account Responsibility
                        </h3>
                        <p className="mb-4">
                            You are solely responsible for all activity
                            conducted through your account, including listings
                            you create and interactions with other users.
                        </p>

                        <h3 className="text-lg font-medium text-gray-900 mb-3">
                            2.4 Inactive Accounts
                        </h3>
                        <p className="mb-4">
                            Accounts that remain inactive for 90 consecutive
                            days may be suspended.
                        </p>
                    </section>

                    <section className="mb-10">
                        <h2 className="text-xl font-semibold text-gray-900 mb-4">
                            3. Listings and User Content
                        </h2>

                        <h3 className="text-lg font-medium text-gray-900 mb-3">
                            3.1 Content You Provide
                        </h3>
                        <p className="mb-4">
                            You may create listings with photos, descriptions,
                            and pricing information (&quot;User Content&quot;).
                            You represent and warrant that:
                        </p>
                        <ul className="list-disc pl-6 space-y-2 text-gray-700">
                            <li>
                                You own or have the legal right to sell all
                                items listed
                            </li>
                            <li>
                                Your content does not violate any laws or
                                third-party rights
                            </li>
                            <li>
                                All item descriptions are accurate and truthful
                            </li>
                            <li>
                                Photos uploaded are of the actual items being
                                sold
                            </li>
                        </ul>

                        <h3 className="text-lg font-medium text-gray-900 mb-3 mt-6">
                            3.2 License to ReUseVU
                        </h3>
                        <p className="mb-4">
                            You grant ReUseVU a limited, non-exclusive,
                            royalty-free, revocable license to host, store,
                            display, and transmit your User Content solely for
                            the purpose of operating and displaying the Service
                            to other users. ReUseVU does not sell user content
                            or use it for advertising outside the platform.
                        </p>

                        <h3 className="text-lg font-medium text-gray-900 mb-3 mt-6">
                            3.3 Image Storage
                        </h3>
                        <p className="mb-4">
                            Listing images are stored on third-party servers
                            (AWS S3) as part of normal operations.
                        </p>
                    </section>

                    <section className="mb-10">
                        <h2 className="text-xl font-semibold text-gray-900 mb-4">
                            4. Prohibited Items and Conduct
                        </h2>

                        <p className="mb-4">
                            You agree not to list or attempt to sell:
                        </p>
                        <ul className="list-disc pl-6 space-y-2 text-gray-700">
                            <li>Weapons, firearms, or ammunition</li>
                            <li>
                                Drugs, controlled substances, or drug
                                paraphernalia
                            </li>
                            <li>Alcohol or tobacco products</li>
                            <li>Counterfeit or stolen goods</li>
                            <li>Hazardous materials or chemicals</li>
                            <li>
                                Animals or animal products (where prohibited)
                            </li>
                            <li>Services or intangible items</li>
                            <li>
                                Items that violate Vanderbilt University
                                policies
                            </li>
                            <li>
                                Items that violate local, state, or federal laws
                            </li>
                        </ul>

                        <p className="mb-4 mt-6">You agree not to:</p>
                        <ul className="list-disc pl-6 space-y-2 text-gray-700">
                            <li>
                                Impersonate any person or entity (zero-tolerance
                                policy)
                            </li>
                            <li>Post misleading or fraudulent listings</li>
                            <li>Harass, threaten, or abuse other users</li>
                            <li>Engage in price gouging or scalping</li>
                            <li>Use the Service for illegal purposes</li>
                            <li>
                                Scrape, reverse-engineer, or exploit the Service
                            </li>
                        </ul>

                        <p className="mb-4 mt-4">
                            Violation results in immediate suspension or ban.
                        </p>
                    </section>

                    <section className="mb-10">
                        <h2 className="text-xl font-semibold text-gray-900 mb-4">
                            5. Transactions and Payments
                        </h2>

                        <h3 className="text-lg font-medium text-gray-900 mb-3">
                            5.1 Independent Transactions
                        </h3>
                        <p className="mb-4">
                            ReUseVU does not process payments or facilitate
                            transactions. All payment arrangements are made
                            independently between buyers and sellers. We
                            recommend cash transactions or trusted peer-to-peer
                            payment services (Venmo, Cash App, etc.) conducted
                            in person.
                        </p>

                        <h3 className="text-lg font-medium text-gray-900 mb-3">
                            5.2 No Purchase Protection
                        </h3>
                        <p className="mb-4">
                            ReUseVU provides no buyer protection, seller
                            protection, or refunds. All transactions are at your
                            own risk.
                        </p>

                        <h3 className="text-lg font-medium text-gray-900 mb-3">
                            5.3 Pricing
                        </h3>
                        <p className="mb-4">
                            Sellers are responsible for setting accurate prices.
                            Items may be listed as &quot;Free&quot; or with a
                            specific price. Once an item is sold, the seller is
                            responsible for removing or updating the listing.
                        </p>
                    </section>

                    <section className="mb-10">
                        <h2 className="text-xl font-semibold text-gray-900 mb-4">
                            6. Safety and Meetups
                        </h2>

                        <p className="mb-4">When meeting to exchange items:</p>
                        <ul className="list-disc pl-6 space-y-2 text-gray-700">
                            <li>
                                Meet in public, well-lit areas on Vanderbilt
                                campus
                            </li>
                            <li>Consider meeting during daylight hours</li>
                            <li>Bring a friend if possible</li>
                            <li>
                                Inform someone of your meeting location and time
                            </li>
                            <li>
                                Inspect items before completing the transaction
                            </li>
                        </ul>

                        <p className="mb-4 mt-4">
                            ReUseVU is not responsible for the safety of
                            in-person meetings or the condition of items sold
                            through the platform.
                        </p>
                    </section>

                    <section className="mb-10">
                        <h2 className="text-xl font-semibold text-gray-900 mb-4">
                            7. Content Moderation
                        </h2>

                        <p className="mb-4">Moderation is conducted through:</p>
                        <ul className="list-disc pl-6 space-y-2 text-gray-700">
                            <li>
                                Automated systems for detecting prohibited
                                content
                            </li>
                            <li>User reporting mechanisms</li>
                            <li>Manual review of flagged content</li>
                        </ul>

                        <p className="mb-4 mt-4">
                            ReUseVU makes no guarantee that all inappropriate
                            content will be detected. Users are encouraged to
                            report violations.
                        </p>
                    </section>

                    <section className="mb-10">
                        <h2 className="text-xl font-semibold text-gray-900 mb-4">
                            8. Suspension and Termination
                        </h2>

                        <h3 className="text-lg font-medium text-gray-900 mb-3">
                            8.1 User-Initiated Termination
                        </h3>
                        <p className="mb-4">
                            You may terminate your account at any time by
                            contacting support.
                        </p>

                        <h3 className="text-lg font-medium text-gray-900 mb-3">
                            8.2 ReUseVU-Initiated Suspension
                        </h3>
                        <p className="mb-4">
                            ReUseVU may suspend or restrict your account at its
                            discretion if you violate these Terms or pose a risk
                            to the Service or other users. ReUseVU does not
                            engage in discriminatory enforcement.
                        </p>
                    </section>

                    {/* Brown Disclaimer Section */}
                    <div className="bg-[#f5f0e6] border-l-4 border-[#b68c3d] p-6 rounded-r-lg my-10">
                        <h2 className="text-xl font-semibold text-gray-900 mb-4">
                            9. Disclaimer of Warranties
                        </h2>
                        <p className="text-gray-800 mb-4">
                            THE SERVICE IS PROVIDED &quot;AS IS&quot; AND
                            &quot;AS AVAILABLE.&quot;
                        </p>
                        <p className="text-gray-800">
                            TO THE MAXIMUM EXTENT PERMITTED BY LAW, REUSEVU
                            DISCLAIMS ALL WARRANTIES, EXPRESS OR IMPLIED,
                            INCLUDING MERCHANTABILITY, FITNESS FOR A PARTICULAR
                            PURPOSE, AND NON-INFRINGEMENT. WE DO NOT GUARANTEE
                            THAT THE SERVICE WILL BE UNINTERRUPTED, SECURE, OR
                            ERROR-FREE.
                        </p>
                    </div>

                    {/* Brown Disclaimer Section */}
                    <div className="bg-[#f5f0e6] border-l-4 border-[#b68c3d] p-6 rounded-r-lg mb-10">
                        <h2 className="text-xl font-semibold text-gray-900 mb-4">
                            10. Limitation of Liability
                        </h2>
                        <p className="text-gray-800 mb-4">
                            TO THE MAXIMUM EXTENT PERMITTED BY LAW:
                        </p>
                        <p className="text-gray-800 mb-4">
                            REUSEVU SHALL NOT BE LIABLE FOR ANY INDIRECT,
                            INCIDENTAL, CONSEQUENTIAL, SPECIAL, OR PUNITIVE
                            DAMAGES ARISING FROM YOUR USE OF THE SERVICE,
                            INCLUDING BUT NOT LIMITED TO LOSS OF DATA, LOSS OF
                            PROFITS, OR PERSONAL INJURY.
                        </p>
                        <p className="text-gray-800">
                            YOUR SOLE REMEDY IS TO STOP USING THE SERVICE.
                        </p>
                    </div>

                    <section className="mb-10">
                        <h2 className="text-xl font-semibold text-gray-900 mb-4">
                            11. Indemnification
                        </h2>
                        <p className="mb-4">
                            You agree to indemnify and hold harmless ReUseVU
                            Inc., its officers, directors, employees, and agents
                            from any claims, damages, losses, or expenses
                            arising from:
                        </p>
                        <ul className="list-disc pl-6 space-y-2 text-gray-700">
                            <li>Your use of the Service</li>
                            <li>Your interactions with other users</li>
                            <li>Your violation of these Terms</li>
                            <li>Your User Content or listings</li>
                            <li>
                                Transactions you conduct through the Service
                            </li>
                        </ul>
                    </section>

                    <section className="mb-10">
                        <h2 className="text-xl font-semibold text-gray-900 mb-4">
                            12. Dispute Resolution
                        </h2>

                        <h3 className="text-lg font-medium text-gray-900 mb-3">
                            12.1 Governing Law
                        </h3>
                        <p className="mb-4">
                            These Terms are governed by Tennessee law, unless
                            your local law requires otherwise.
                        </p>

                        <h3 className="text-lg font-medium text-gray-900 mb-3">
                            12.2 Small Claims
                        </h3>
                        <p className="mb-4">
                            Either party may bring claims in small claims court
                            where permitted.
                        </p>

                        <h3 className="text-lg font-medium text-gray-900 mb-3">
                            12.3 No Class Actions
                        </h3>
                        <p className="mb-4">
                            You waive any right to participate in class actions
                            or representative proceedings. Disputes shall be
                            resolved on an individual basis only.
                        </p>
                    </section>

                    <section className="mb-10">
                        <h2 className="text-xl font-semibold text-gray-900 mb-4">
                            13. Changes to Terms
                        </h2>
                        <p className="mb-4">
                            ReUseVU may update these Terms at any time.
                            Continued use of the Service constitutes acceptance
                            of the updated Terms.
                        </p>
                    </section>

                    <section className="mb-12">
                        <h2 className="text-xl font-semibold text-gray-900 mb-4">
                            14. Contact Information
                        </h2>
                        <p className="mb-4">
                            All legal notices, questions, or account termination
                            requests must be sent to:
                        </p>
                        <p className="text-[#b68c3d] font-medium">
                            support@reusevu.com
                        </p>
                    </section>

                    <div className="border-t border-gray-200 pt-8 text-center">
                        <p className="text-gray-600 text-sm">
                            By using ReUseVU, you acknowledge that peer-to-peer
                            marketplace transactions carry inherent risks and
                            that you alone are responsible for your decisions
                            and actions.
                        </p>
                    </div>
                </div>
            </div>
        </div>
    );
}
