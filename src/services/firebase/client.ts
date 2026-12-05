import { initializeApp } from 'firebase/app';
import { getAuth, type Auth } from 'firebase/auth';
import { getFirestore, type Firestore } from 'firebase/firestore';
import type { AppEnv } from '@/config/readEnv';

export interface FirebaseServices {
  auth: Auth;
  db: Firestore;
}

let services: FirebaseServices | undefined;

/** Initialises Firebase once. Auth keeps the session on this device by default. */
export function getServices(env: AppEnv): FirebaseServices {
  if (!services) {
    const app = initializeApp(env.firebase);
    services = { auth: getAuth(app), db: getFirestore(app) };
  }
  return services;
}
