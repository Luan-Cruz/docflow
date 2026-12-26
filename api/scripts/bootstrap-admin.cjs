'use strict';

// One-time bootstrap for a NEW, migrated DocFlow database.
// Run from api/ after npm ci and prisma migrate deploy.
require('dotenv/config');
const { Client } = require('pg');
const bcrypt = require('bcrypt');
const { randomBytes } = require('node:crypto');
const { createInterface } = require('node:readline/promises');

const screens = [
  ['users', 'Usuários', true, true, true, true],
  ['user_access', 'Gerenciamento de acessos', true, false, true, false],
  ['profiles', 'Perfis', true, true, true, true],
  ['sectors', 'Setores', true, true, true, true],
  ['documents', 'Documentos', true, true, true, false],
];
const sectors = ['Administrativo', 'Diretoria', 'Financeiro', 'Fiscal', 'Recursos Humanos', 'Tecnologia da Informação'];

async function main() {
  const email = (process.argv[2] || '').trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254) {
    throw new Error('Informe um e-mail válido: node scripts/bootstrap-admin.cjs admin@exemplo.com');
  }
  if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL não configurada.');
  let target;
  try {
    target = new URL(process.env.DATABASE_URL);
    if (!['postgres:', 'postgresql:'].includes(target.protocol)) throw new Error();
  } catch {
    throw new Error('DATABASE_URL inválida.');
  }
  if (!process.stdin.isTTY) throw new Error('Execute em um terminal interativo.');
  console.log('Host:', target.hostname, '| Banco:', target.pathname.slice(1));
  console.log('Administrador:', email);
  const input = createInterface({ input: process.stdin, output: process.stdout });
  let confirm;
  try {
    confirm = await input.question('Confirme que é um banco NOVO, com migrations aplicadas. Digite CRIAR: ');
  } finally {
    input.close();
  }
  if (confirm !== 'CRIAR') {
    console.log('Cancelado. Nenhum dado foi alterado.');
    return;
  }

  const client = new Client({ connectionString: process.env.DATABASE_URL, connectionTimeoutMillis: 10000 });
  let inTransaction = false;
  try {
    await client.connect();
    await client.query('BEGIN');
    inTransaction = true;
    await client.query("SET LOCAL lock_timeout = '5s'");
    await client.query('LOCK TABLE public.users IN SHARE ROW EXCLUSIVE MODE');
    const existingUsers = await client.query('SELECT 1 FROM public.users LIMIT 1');
    if (existingUsers.rowCount) {
      await client.query('ROLLBACK');
      inTransaction = false;
      console.log('Já existem usuários. Operação recusada; nenhum dado foi alterado.');
      return;
    }

    await client.query(
      'INSERT INTO public.profiles (name, description, "updatedAt") VALUES ($1, $2, NOW()) ON CONFLICT (name) DO NOTHING',
      ['Administrador', 'Perfil administrativo inicial'],
    );
    const { rows: [profile] } = await client.query('SELECT id FROM public.profiles WHERE name = $1', ['Administrador']);

    for (const [key, name, canView, canCreate, canEdit, canDelete] of screens) {
      await client.query(
        'INSERT INTO public.screens (key, name, "updatedAt") VALUES ($1, $2, NOW()) ON CONFLICT (key) DO NOTHING',
        [key, name],
      );
      const { rows: [screen] } = await client.query('SELECT id FROM public.screens WHERE key = $1', [key]);
      await client.query(
        'INSERT INTO public.profile_permissions ("profileId", "screenId", "canView", "canCreate", "canEdit", "canDelete", "updatedAt") VALUES ($1, $2, $3, $4, $5, $6, NOW()) ON CONFLICT ("profileId", "screenId") DO UPDATE SET "canView" = EXCLUDED."canView", "canCreate" = EXCLUDED."canCreate", "canEdit" = EXCLUDED."canEdit", "canDelete" = EXCLUDED."canDelete", "updatedAt" = NOW()',
        [profile.id, screen.id, canView, canCreate, canEdit, canDelete],
      );
    }
    for (const name of sectors) {
      await client.query(
        'INSERT INTO public.sectors (name, active, "updatedAt") VALUES ($1, TRUE, NOW()) ON CONFLICT (name) DO NOTHING',
        [name],
      );
    }
    const password = randomBytes(24).toString('base64url') + 'Aa1!';
    const hash = await bcrypt.hash(password, 12);
    await client.query(
      'INSERT INTO public.users (name, email, password, active, "profileId", "updatedAt") VALUES ($1, $2, $3, TRUE, $4, NOW())',
      ['Administrador', email, hash, profile.id],
    );
    await client.query('COMMIT');
    inTransaction = false;
    console.log('Administrador criado. Guarde a senha em um gerenciador seguro; ela será mostrada apenas agora.');
    console.log('E-mail:', email);
    console.log('Senha:', password);
    console.log('Acesse Usuários e vincule o administrador aos setores necessários.');
  } catch (err) {
    if (inTransaction) {
      try { await client.query('ROLLBACK'); } catch { /* conexão indisponível */ }
    }
    console.error('Falha na inicialização. Confira as migrations, a conexão e as permissões do banco. Código:', err.code || 'indisponível');
    process.exitCode = 1;
  } finally {
    await client.end().catch(() => {});
  }
}
main().catch(error => { console.error(error.message); process.exitCode = 1; });