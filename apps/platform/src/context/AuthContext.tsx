'use client';

import {
    createContext,
    useContext,
    useEffect,
    useState,
    ReactNode,
} from 'react';
import {
    User,
    onAuthStateChanged,
    signInWithPopup,
    GoogleAuthProvider,
    signOut as firebaseSignOut,
} from 'firebase/auth';
import { auth } from '@/lib/firebase';
import { useRouter } from 'next/navigation';
import { appConfig } from '@/lib/config';
import amplitude from '@/lib/amplitude';

interface AuthContextType {
    user: User | null;
    loading: boolean;
    signInWithGoogle: () => Promise<void>;
    signOut: () => Promise<void>;
    getIdToken: () => Promise<string | null>;
    refreshToken: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

/**
 * Auth context provider component
 * Manages Firebase authentication state and provides auth methods
 */
export function AuthProvider({ children }: { children: ReactNode }) {
    const [user, setUser] = useState<User | null>(null);
    const [loading, setLoading] = useState(true);
    const router = useRouter();

    useEffect(() => {
        // Only initialize on client-side
        if (!auth) {
            setLoading(false);
            return;
        }

        // Subscribe to auth state changes
        const unsubscribe = onAuthStateChanged(auth, async (user) => {
            setUser(user);
            setLoading(false);

            // Store token in cookie for middleware access
            if (user) {
                try {
                    const token = await user.getIdToken();
                    document.cookie = `firebase-token=${token}; path=/; max-age=3600; SameSite=Strict`;

                    // Set Amplitude user ID with Firebase UID
                    amplitude.setUserId(user.uid);

                    // Track login in backend (fire-and-forget)
                    fetch(`${appConfig.backendBaseUrl}/auth/login`, {
                        method: 'POST',
                        headers: {
                            'Content-Type': 'application/json',
                            Authorization: `Bearer ${token}`,
                        },
                        body: JSON.stringify({
                            firebaseUid: user.uid,
                            email: user.email,
                        }),
                    }).catch((error) => {
                        // console.error('Failed to track login:', error);
                    });
                } catch (error) {
                    // console.error('Error setting token cookie:', error);
                }
            } else {
                // Clear cookie on sign out
                document.cookie = 'firebase-token=; path=/; max-age=0';

                // Reset Amplitude user ID on sign out
                amplitude.reset();
            }
        });

        return () => unsubscribe();
    }, []);

    /**
     * Sign in with Google popup
     */
    const signInWithGoogle = async () => {
        if (!auth) throw new Error('Firebase not initialized');

        try {
            const provider = new GoogleAuthProvider();
            await signInWithPopup(auth, provider);
        } catch (error) {
            // console.error('Error signing in with Google:', error);
            throw error;
        }
    };

    /**
     * Sign out the current user
     */
    const signOut = async () => {
        if (!auth) throw new Error('Firebase not initialized');

        try {
            await firebaseSignOut(auth);
            router.push('/login');
        } catch (error) {
            // console.error('Error signing out:', error);
            throw error;
        }
    };

    /**
     * Get the current user's ID token for API requests
     */
    const getIdToken = async (): Promise<string | null> => {
        if (!user) return null;
        try {
            return await user.getIdToken();
        } catch (error) {
            // console.error('Error getting ID token:', error);
            return null;
        }
    };

    /**
     * Refresh the user's ID token and update cookie
     * Useful after backend sets custom claims
     */
    const refreshToken = async (): Promise<void> => {
        if (!user) return;
        try {
            const token = await user.getIdToken(true); // Force refresh
            document.cookie = `firebase-token=${token}; path=/; max-age=3600; SameSite=Strict`;
        } catch (error) {
            // console.error('Error refreshing token:', error);
        }
    };

    const value = {
        user,
        loading,
        signInWithGoogle,
        signOut,
        getIdToken,
        refreshToken,
    };

    return (
        <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
    );
}

/**
 * Hook to access auth context
 * Must be used within AuthProvider
 */
export function useAuth() {
    const context = useContext(AuthContext);
    if (context === undefined) {
        throw new Error('useAuth must be used within an AuthProvider');
    }
    return context;
}
