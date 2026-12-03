import { initializeApp, cert, getApps, App } from 'firebase-admin/app';
import { getFirestore, Firestore } from 'firebase-admin/firestore';

let app: App;
let db: Firestore;

const FIRESTORE_DATABASE_ID = process.env.FIRESTORE_DATABASE_ID || '(default)';

export function initializeFirebase(): App {
  if (getApps().length === 0) {
    // Use Application Default Credentials (ADC) in Cloud Run
    // Locally, set GOOGLE_APPLICATION_CREDENTIALS env var
    if (!process.env.GOOGLE_PROJECT_ID) throw new Error('GOOGLE_PROJECT_ID é obrigatório.');
    app = initializeApp({
      projectId: process.env.GOOGLE_PROJECT_ID,
    });
  } else {
    app = getApps()[0];
  }

  db = getFirestore(app, FIRESTORE_DATABASE_ID);

  return app;
}

export function getDb(): Firestore {
  if (!db) {
    initializeFirebase();
  }
  return db;
}

export { db };
