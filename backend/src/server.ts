import app, { bootstrap } from './index';

async function main() {
  const port = Number(process.env.PORT || 8080);
  const host = process.env.HOST || (process.env.NODE_ENV === 'production' ? '0.0.0.0' : '127.0.0.1');
  await bootstrap();
  app.listen(port, host, () => console.log(`API disponível em http://${host}:${port}`));
}

void main().catch((error: Error) => {
  console.error(`Falha ao iniciar a API. ${error.message}`);
  process.exitCode = 1;
});
