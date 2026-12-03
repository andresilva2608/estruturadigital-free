import { writeFileSync } from 'node:fs';
import { randomBytes } from 'node:crypto';

function createLocalConfig(path, lines) {
  try {
    writeFileSync(path, lines.join('\n') + '\n', { flag: 'wx', mode: 0o600 });
  } catch (error) {
    if (error.code !== 'EEXIST') throw error;
  }
}

const keyNames = [
  'JWT_SECRET', 'PAYMENTS_ENCRYPTION_KEY', 'META_TOKEN_ENCRYPTION_KEY',
  'OUTBOUND_WEBHOOK_SIGNING_SECRET',
];
createLocalConfig('backend/.env', [
  'GOOGLE_PROJECT_ID=demo-estrutura-free',
  'FIRESTORE_EMULATOR_HOST=127.0.0.1:8081',
  'PORT=8080',
  'FRONTEND_URL=http://localhost:5173',
  'PUBLIC_API_ORIGIN=http://localhost:8080',
  'ALLOWED_ORIGINS=http://localhost:5173,http://127.0.0.1:5173',
  'PUBSUB_ENABLED=false',
  'BQ_ENABLED=false',
  ...keyNames.map(name => `${name}=${randomBytes(32).toString('hex')}`),
]);
createLocalConfig('.env.local', ['VITE_API_BASE_URL=/api/v1']);
console.log('Configuração local pronta. Inicie o emulador, crie o administrador e suba o app.');
