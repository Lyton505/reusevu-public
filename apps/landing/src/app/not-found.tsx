'use client';

import Link from 'next/link';
import Image from 'next/image';
import { useRouter } from 'next/navigation';

export default function NotFound() {
    const router = useRouter();

    return (
        <div className="flex flex-col items-center justify-center min-h-screen bg-gray-100 p-4">
            <div className="bg-white p-8 rounded-lg shadow-md text-center">
                {/* <Image
                    src="/not-found-illustration.png"
                    alt="Page Not Found"
                    width={300}
                    height={200}
                    className="mx-auto mb-6"
                /> */}
                <h1 className="text-4xl font-bold mb-4 text-gray-800">
                    Oops! Page Not Found
                </h1>
                <p className="text-gray-600 mb-6">
                    The page you're looking for doesn't exist or has been moved.
                </p>
                <div className="flex justify-center space-x-4">
                    <button
                        onClick={() => router.back()}
                        className="px-4 py-2 bg-blue-500 text-white rounded hover:bg-blue-600 transition"
                    >
                        Go Back
                    </button>
                    <Link
                        href="/"
                        className="px-4 py-2 bg-gray-300 text-gray-800 rounded hover:bg-gray-400 transition"
                    >
                        Home
                    </Link>
                </div>
            </div>
        </div>
    );
}
