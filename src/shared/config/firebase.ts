import { applicationDefault, cert, initializeApp, type App } from 'firebase-admin/app';
import { getAuth, type Auth } from 'firebase-admin/auth';
import { env } from './env.js';

let firebaseApp: App | null = null;

/**
 * Initialize Firebase Admin SDK
 * Supports both credential file and individual environment variables
 */
export function initializeFirebase(): App {
  if (firebaseApp) {
    return firebaseApp;
  }

  try {
    // Check if using credentials file
    if (env.GOOGLE_APPLICATION_CREDENTIALS) {
      firebaseApp = initializeApp({
        credential: applicationDefault(),
      });
    } else {
      // Use individual credentials from environment
      firebaseApp = initializeApp({
        credential: cert({
          projectId: env.FIREBASE_PROJECT_ID!,
          clientEmail: env.FIREBASE_CLIENT_EMAIL!,
          // Private key comes with escaped newlines, need to unescape
          privateKey: env.FIREBASE_PRIVATE_KEY!.replace(/\\n/g, '\n'),
        }),
      });
    }

    console.log('✅ Firebase Admin initialized');
    return firebaseApp;
  } catch (error) {
    console.error('❌ Firebase Admin initialization failed:', error);
    // Don't exit - allow server to start for health checks
    throw error;
  }
}

/**
 * Get Firebase Auth instance
 */
export function getFirebaseAuth(): Auth {
  return getAuth(firebaseApp ?? initializeFirebase());
}







