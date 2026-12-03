// Keep tests on a dedicated demo project even if the caller has cloud credentials.
process.env.GOOGLE_PROJECT_ID = 'demo-estrutura-free-test';
process.env.FIRESTORE_EMULATOR_HOST = '127.0.0.1:1';
