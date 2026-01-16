#!/usr/bin/env tsx
/**
 * Generate a Firebase ID token for testing
 * Usage: tsx src/scripts/getTestToken.ts <uid>
 */
import admin from 'firebase-admin';
import { config } from '../config/env.js';

// Initialize Firebase Admin
admin.initializeApp({
    credential: admin.credential.cert({
        projectId: config.FIREBASE_PROJECT_ID,
        clientEmail: config.FIREBASE_CLIENT_EMAIL,
        privateKey: config.FIREBASE_PRIVATE_KEY.replace(/\\n/g, '\n'),
    }),
});

const uid = 'testUser17';

if (!uid) {
    console.error('Usage: tsx src/scripts/getTestToken.ts');
    console.error('Example: tsx src/scripts/getTestToken.ts');
    process.exit(1);
}

try {
    // Create a custom token with test claims
    const customToken = await admin.auth().createCustomToken(uid, {
        email: `${uid}@test.com`,
        testUser: true,
    });

    console.log('\n✓ Custom Token created, exchanging for ID token...\n');

    // Exchange custom token for ID token using Firebase Auth REST API
    const apiKey = config.NEXT_PUBLIC_FIREBASE_APIKEY;

    if (!apiKey) {
        console.error(
            '\n⚠️  FIREBASE_WEB_API_KEY not found. Cannot exchange for ID token.'
        );
        console.error('Add it to your .env.local file.\n');
        console.log(`Custom Token for ${uid} (manually exchange this):\n`);
        console.log(customToken);
        process.exit(1);
    }

    const response = await fetch(
        `https://identitytoolkit.googleapis.com/v1/accounts:signInWithCustomToken?key=${apiKey}`,
        {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                token: customToken,
                returnSecureToken: true,
            }),
        }
    );

    if (!response.ok) {
        const error = await response.json();
        throw new Error(`Failed to exchange token: ${JSON.stringify(error)}`);
    }

    const data = await response.json();
    const idToken = data.idToken;
    const refreshToken = data.refreshToken;

    console.log('✅ ID Token (use this in Authorization header):\n');
    console.log(idToken);

    console.log('\nUse like:\n');
    console.log(`\tAuthorization: Bearer ey...`);

    // console.log('\n\n📋 Copy this for your requests:\n');
    // console.log(`Authorization: Bearer ${idToken}`);
    // console.log('\n\n🔄 Refresh Token (save this to get new ID tokens):\n');
    // console.log(refreshToken);
    // console.log('\n\n🧪 Test with curl:\n');
    // console.log(
    //     `curl http://localhost:${config.BACKEND_PORT}/apiv1/user/${uid} \\`
    // );
    // console.log(`  -H "Authorization: Bearer ${idToken}"`);
    // console.log('\n\n♻️  Refresh token with:\n');
    // console.log(
    //     `curl 'https://securetoken.googleapis.com/v1/token?key=${apiKey}' \\`
    // );
    // console.log(`  -H 'Content-Type: application/json' \\`);
    // console.log(
    //     `  -d '{"grant_type":"refresh_token","refresh_token":"${refreshToken}"}'`
    // );

    const expiresAt = new Date(Date.now() + 60 * 60 * 1000);
    console.log(`\n⏰ Token expires in 1h at: ${expiresAt.toLocaleString()}\n`);

    process.exit(0);
} catch (error) {
    console.error('Error creating token:', error);
    process.exit(1);
}
