import { createInterface } from 'node:readline';
import { Writable } from 'node:stream';
import { z } from 'zod';
import { getDb } from './config/firebase';
import { hashPassword } from './utils/password';

const identity = z.object({
  companyName: z.string().trim().min(1).max(120),
  name: z.string().trim().min(1).max(120),
  email: z.string().trim().email().transform(email => email.toLowerCase()),
  password: z.string().min(12).refine(password => Buffer.byteLength(password) <= 72),
});

export async function createInitialAdmin(input: z.input<typeof identity>) {
  const data = identity.parse(input);
  const db = getDb();
  const company = db.collection('companies').doc('local');
  const admin = company.collection('admins').doc('owner');
  const password = await hashPassword(data.password);

  return db.runTransaction(async transaction => {
    const previous = await transaction.get(company);
    if (previous.exists) return false;

    const now = new Date().toISOString();
    transaction.create(company, {
      name: data.companyName, slug: 'local', email: data.email, status: 'active',
      modules: { skyads: { enabled: true } },
      limits: {}, createdAt: now, updatedAt: now,
    });
    transaction.create(admin, {
      name: data.name, email: data.email, password, role: 'admin', status: 'active',
      companyId: company.id, createdAt: now, updatedAt: now,
    });
    return true;
  });
}

async function main() {
  if (!process.env.GOOGLE_PROJECT_ID) throw new Error('Configure GOOGLE_PROJECT_ID antes de continuar.');
  if (!process.stdin.isTTY) throw new Error('Abra um terminal interativo para informar a sua senha.');
  const db = getDb();
  if (!(await db.collection('companies').limit(1).get()).empty) {
    console.log('A instância já possui uma empresa. Nenhuma conta foi criada.');
    return;
  }

  let hidden = false;
  const output = new Writable({
    write(chunk, encoding, callback) {
      if (!hidden) process.stdout.write(chunk, encoding);
      callback();
    },
  });
  const prompt = createInterface({ input: process.stdin, output, terminal: true });
  const ask = (question: string) => new Promise<string>(resolve => prompt.question(question, resolve));
  try {
    const companyName = await ask('Nome da empresa desta instalação: ');
    const name = await ask('Nome do administrador: ');
    const email = await ask('E-mail do administrador: ');
    process.stdout.write('Senha do administrador (mínimo de 12 caracteres): ');
    hidden = true;
    const password = await ask('');
    hidden = false;
    process.stdout.write('\n');
    if (!identity.safeParse({ companyName, name, email, password }).success) {
      throw new Error('Confira o e-mail e os campos. Use de 12 caracteres a 72 bytes para a senha.');
    }
    const created = await createInitialAdmin({ companyName, name, email, password });
    console.log(created ? 'Administrador criado.' : 'A instância já possui um administrador.');
  } finally {
    prompt.close();
  }
}

if (require.main === module) {
  void main().catch((error: Error) => {
    console.error(error.message);
    process.exitCode = 1;
  });
}
