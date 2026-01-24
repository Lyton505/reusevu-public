'use client';

import { useAuth } from '@/context/AuthContext';
import { Navbar } from '@/components/Navbar';
import { ProtectedRoute } from '@/components/ProtectedRoute';

export default function Home() {
    const { user, signOut } = useAuth();

    return (
        <ProtectedRoute>
            <div className="min-h-screen bg-[#fafafa]">
                <Navbar />
                <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
                    <div className="bg-white rounded-lg shadow-md p-8">
                        <h1 className="text-3xl font-bold mb-4">
                            Welcome to ReuseVU!
                        </h1>
                        <p className="text-gray-600 mb-4">
                            You're signed in as:{' '}
                            <span className="font-semibold">{user?.email}</span>
                        </p>
                        <button
                            onClick={signOut}
                            className="px-6 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 transition-colors"
                        >
                            Sign Out
                        </button>
                    </div>
                </main>
            </div>
        </ProtectedRoute>
    );
}
