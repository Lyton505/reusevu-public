import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';

export const metadata = {
    title: 'Privacy Policy | ReUseVU',
    description: 'Privacy Policy for ReUseVU - Vanderbilt Student Marketplace',
};

/**
 * Privacy Policy Page
 * Clean layout with brown-toned backgrounds for important notices
 * No login required, no navbar - just back to home
 */
export default function PrivacyPage() {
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
                        Privacy Policy
                    </h1>
                    <p className="text-gray-600">
                        Effective Date: February 1, 2026
                    </p>
                </div>

                <div className="prose prose-gray max-w-none">
                    <p className="text-lg text-gray-700 mb-8">
                        ReUseVU Inc. (&quot;ReUseVU,&quot; &quot;we,&quot;
                        &quot;us,&quot; or &quot;our&quot;) values your privacy.
                        This Privacy Policy explains how we collect, use, store,
                        and disclose information when you use the ReUseVU web
                        application and related services (collectively, the
                        &quot;Service&quot;).
                    </p>

                    <p className="mb-8">
                        By accessing or using the Service, you consent to the
                        practices described in this Privacy Policy.
                    </p>

                    <section className="mb-10">
                        <h2 className="text-xl font-semibold text-gray-900 mb-4">
                            1. Scope and Applicability
                        </h2>
                        <p className="mb-4">
                            This Privacy Policy applies to users of ReUseVU, a
                            marketplace service for Vanderbilt University
                            students. It is designed to align with applicable
                            U.S. privacy principles. ReUseVU operates
                            exclusively for the Vanderbilt community.
                        </p>
                    </section>

                    <section className="mb-10">
                        <h2 className="text-xl font-semibold text-gray-900 mb-4">
                            2. Information We Collect
                        </h2>

                        <h3 className="text-lg font-medium text-gray-900 mb-3">
                            2.1 Information You Provide
                        </h3>
                        <p className="mb-4">
                            When you create or use an account, you may provide:
                        </p>
                        <ul className="list-disc pl-6 space-y-2 text-gray-700">
                            <li>Vanderbilt email address (verified via PIN)</li>
                            <li>Google email address (for authentication)</li>
                            <li>Name and profile information from Google</li>
                            <li>Profile photos</li>
                            <li>
                                Listing information (titles, descriptions,
                                prices, photos)
                            </li>
                            <li>
                                Messages sent to other users (if messaging is
                                enabled)
                            </li>
                            <li>Firebase UID (automatically generated)</li>
                        </ul>

                        <h3 className="text-lg font-medium text-gray-900 mb-3 mt-6">
                            2.2 Automatically Collected Information
                        </h3>
                        <p className="mb-4">
                            We may automatically collect limited technical data,
                            including:
                        </p>
                        <ul className="list-disc pl-6 space-y-2 text-gray-700">
                            <li>IP address</li>
                            <li>Device type and browser information</li>
                            <li>Log data related to access and usage</li>
                            <li>Authentication tokens (Firebase)</li>
                        </ul>
                        <p className="mb-4 mt-4">
                            This information is used for security, performance,
                            and operational purposes.
                        </p>
                    </section>

                    {/* Brown Notice Section */}
                    <div className="bg-[#f5f0e6] border-l-4 border-[#b68c3d] p-6 rounded-r-lg my-10">
                        <h2 className="text-xl font-semibold text-gray-900 mb-4">
                            3. Vanderbilt Email Verification
                        </h2>
                        <p className="text-gray-800 mb-4">
                            To ensure our community consists of verified
                            Vanderbilt students, we require email verification:
                        </p>
                        <ul className="list-disc pl-6 space-y-2 text-gray-800">
                            <li>
                                You must provide a valid @vanderbilt.edu email
                                address
                            </li>
                            <li>
                                We send a 5-digit PIN to your Vanderbilt email
                            </li>
                            <li>
                                Your email is stored to confirm your verified
                                status
                            </li>
                            <li>
                                We do not share your Vanderbilt email with other
                                users
                            </li>
                        </ul>
                    </div>

                    <section className="mb-10">
                        <h2 className="text-xl font-semibold text-gray-900 mb-4">
                            4. How We Use Information
                        </h2>
                        <p className="mb-4">We use collected information to:</p>
                        <ul className="list-disc pl-6 space-y-2 text-gray-700">
                            <li>Operate and maintain the Service</li>
                            <li>Verify Vanderbilt student status</li>
                            <li>
                                Display listings and user profiles to other
                                users
                            </li>
                            <li>Facilitate marketplace interactions</li>
                            <li>Enforce Terms of Service</li>
                            <li>Moderate content and prevent fraud</li>
                            <li>Improve platform functionality</li>
                            <li>
                                Communicate with users regarding accounts or
                                support inquiries
                            </li>
                        </ul>
                    </section>

                    <section className="mb-10">
                        <h2 className="text-xl font-semibold text-gray-900 mb-4">
                            5. Data Storage and Third-Party Services
                        </h2>

                        <p className="mb-4">
                            We use the following third-party services to store
                            and process data:
                        </p>

                        <h3 className="text-lg font-medium text-gray-900 mb-3">
                            5.1 Authentication
                        </h3>
                        <p className="mb-4">
                            Various Google services help us handle user
                            authentication. Your Google account information
                            (email, name, photo) is stored through Google's
                            services.
                        </p>

                        {/* <h3 className="text-lg font-medium text-gray-900 mb-3">
                            5.2 Database (MongoDB)
                        </h3>
                        <p className="mb-4">
                            User profiles, listings, verification records, and
                            marketplace data are stored in MongoDB databases.
                        </p> */}

                        <h3 className="text-lg font-medium text-gray-900 mb-3">
                            5.2 Image Storage
                        </h3>
                        <p className="mb-4">
                            Listing photos and user-uploaded images are stored
                            on Amazon Web Services
                        </p>

                        <h3 className="text-lg font-medium text-gray-900 mb-3">
                            5.4 Email Services
                        </h3>
                        <p className="mb-4">
                            Verification PINs and transactional emails are sent
                            through Zoho services.
                        </p>
                    </section>

                    <section className="mb-10">
                        <h2 className="text-xl font-semibold text-gray-900 mb-4">
                            6. Sharing and Disclosure of Information
                        </h2>

                        <p className="mb-4">We may share information:</p>
                        <ul className="list-disc pl-6 space-y-2 text-gray-700">
                            <li>
                                With service providers as stipulated in their
                                service agreements
                            </li>
                            <li>
                                To comply with legal obligations or lawful
                                requests
                            </li>
                            <li>
                                To protect the rights, safety, or property of
                                ReUseVU or users
                            </li>
                            <li>
                                In connection with a business transfer or merger
                            </li>
                        </ul>

                        <p className="mb-4 mt-4">
                            We do not sell personal data. Your Vanderbilt email
                            address is never displayed publicly or shared with
                            other users.
                        </p>

                        <h3 className="text-lg font-medium text-gray-900 mb-3 mt-6">
                            6.1 Public Information
                        </h3>
                        <p className="mb-4">
                            The following information is visible to other users:
                        </p>
                        <ul className="list-disc pl-6 space-y-2 text-gray-700">
                            <li>Your display name (from Google profile)</li>
                            <li>Your profile photo (from Google profile)</li>
                            <li>
                                Your listings (titles, descriptions, prices,
                                photos)
                            </li>
                            <li>
                                Your Firebase identifier (used to identify your
                                listings)
                            </li>
                        </ul>
                    </section>

                    <section className="mb-10">
                        <h2 className="text-xl font-semibold text-gray-900 mb-4">
                            7. Data Retention
                        </h2>

                        <p className="mb-4">
                            We retain information only as long as reasonably
                            necessary to:
                        </p>
                        <ul className="list-disc pl-6 space-y-2 text-gray-700">
                            <li>Provide the Service</li>
                            <li>Comply with legal obligations</li>
                            <li>Resolve disputes</li>
                            <li>Enforce agreements</li>
                        </ul>

                        <p className="mb-4 mt-4">
                            Inactive accounts may be suspended after 90 days,
                            but data may be retained for operational or legal
                            reasons. You may request deletion of your account
                            and data at any time.
                        </p>
                    </section>

                    {/* Brown Notice Section */}
                    <div className="bg-[#f5f0e6] border-l-4 border-[#b68c3d] p-6 rounded-r-lg my-10">
                        <h2 className="text-xl font-semibold text-gray-900 mb-4">
                            8. User Rights and Choices
                        </h2>
                        <p className="text-gray-800 mb-4">
                            You have the following rights regarding your data:
                        </p>
                        <ul className="list-disc pl-6 space-y-2 text-gray-800">
                            <li>
                                <strong>Access:</strong> You can view your
                                profile and listing information
                            </li>
                            <li>
                                <strong>Correction:</strong> You can update your
                                Google profile information
                            </li>
                            <li>
                                <strong>Deletion:</strong> Request account
                                deletion by contacting support
                            </li>
                            <li>
                                <strong>Portability:</strong> Request a copy of
                                your data
                            </li>
                            <li>
                                <strong>Opt-out:</strong> Stop using the Service
                                at any time
                            </li>
                        </ul>
                        <p className="text-gray-800 mt-4">
                            Deletion requests may require identity verification
                            and are subject to legal retention requirements.
                        </p>
                    </div>

                    <section className="mb-10">
                        <h2 className="text-xl font-semibold text-gray-900 mb-4">
                            9. Security Measures
                        </h2>

                        <p className="mb-4">
                            ReUseVU implements reasonable administrative and
                            technical safeguards to protect user data:
                        </p>
                        <ul className="list-disc pl-6 space-y-2 text-gray-700">
                            <li>
                                Firebase Authentication with secure token
                                management
                            </li>
                            <li>HTTPS encryption for all data transmission</li>
                            <li>Secure database configurations</li>
                            <li>
                                Access controls and authentication requirements
                            </li>
                        </ul>

                        <p className="mb-4 mt-4">
                            However, no system is completely secure. We cannot
                            guarantee absolute protection. You use the Service
                            at your own risk.
                        </p>
                    </section>

                    <section className="mb-10">
                        <h2 className="text-xl font-semibold text-gray-900 mb-4">
                            10. Children&apos;s Privacy
                        </h2>

                        <p className="mb-4">
                            ReUseVU is strictly limited to users 18 years of age
                            or older who are currently enrolled Vanderbilt
                            students. We do not knowingly collect data from
                            minors. Accounts found to belong to individuals
                            under 18 will be terminated immediately.
                        </p>
                    </section>

                    <section className="mb-10">
                        <h2 className="text-xl font-semibold text-gray-900 mb-4">
                            11. Third-Party Services and Links
                        </h2>

                        <p className="mb-4">
                            The Service may reference or link to third-party
                            services. ReUseVU is not responsible for the privacy
                            practices of third parties. This includes:
                        </p>
                        <ul className="list-disc pl-6 space-y-2 text-gray-700">
                            <li>Google (authentication)</li>
                            <li>Firebase (authentication and hosting)</li>
                            <li>
                                Payment services you may use independently
                                (Venmo, Cash App, etc.)
                            </li>
                        </ul>
                    </section>

                    <section className="mb-10">
                        <h2 className="text-xl font-semibold text-gray-900 mb-4">
                            12. International Transfers
                        </h2>

                        <p className="mb-4">
                            Data may be processed or stored in the United States
                            through our service providers (Firebase, AWS). By
                            using the Service, you consent to such transfers.
                        </p>
                    </section>

                    <section className="mb-10">
                        <h2 className="text-xl font-semibold text-gray-900 mb-4">
                            13. Changes to This Policy
                        </h2>

                        <p className="mb-4">
                            We may update this Privacy Policy at any time.
                            Continued use of the Service after changes
                            constitutes acceptance of the revised policy. We
                            will notify users of significant changes through the
                            Service or by email.
                        </p>
                    </section>

                    <section className="mb-12">
                        <h2 className="text-xl font-semibold text-gray-900 mb-4">
                            14. Contact Information
                        </h2>

                        <p className="mb-4">
                            For privacy-related questions, requests, data
                            deletion, or concerns, contact:
                        </p>
                        <p className="text-[#b68c3d] font-medium">
                            support@reusevu.com
                        </p>
                    </section>

                    <div className="border-t border-gray-200 pt-8 text-center">
                        <p className="text-gray-600 text-sm">
                            By using ReUseVU, you acknowledge that online
                            services involve inherent privacy risks and agree
                            that ReUseVU&apos;s liability is limited as
                            described in this Policy and the Terms of Service.
                        </p>
                    </div>
                </div>
            </div>
        </div>
    );
}
