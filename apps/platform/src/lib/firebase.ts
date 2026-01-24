import { initializeApp, getApps, FirebaseApp } from 'firebase/app';
import { getAuth, Auth } from 'firebase/auth';
import { firebaseConfigData as firebaseConfig } from './config';

let app: FirebaseApp | undefined;
let auth: Auth | undefined;

/**
 * Initialize Firebase app (only on client-side)
 * This prevents initialization during build/SSR
 */
if (typeof window !== 'undefined') {
    app = getApps().length === 0 ? initializeApp(firebaseConfig) : getApps()[0];
    auth = getAuth(app);
}

export { auth };
export default app;
