import { Injectable, OnModuleInit, OnModuleDestroy } from '@nestjs/common';
import { PrismaClient } from '../generated/prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';
import 'dotenv/config';

@Injectable()
export class PrismaService
  extends PrismaClient
  implements OnModuleInit, OnModuleDestroy
{
  constructor() {
    const connectionString = process.env.DATABASE_URL;

    if (!connectionString) {
      throw new Error('DATABASE_URL não configurada');
    }

    const ca = process.env.SUPABASE_DB_CA?.trim();
    // A CA do Supabase fica no ambiente do servidor, nunca no frontend.
    // O pg interpreta os parametros SSL da URL sobre as opcoes do cliente;
    // remova-os quando usarmos o certificado e a verificacao explicita.
    const url = ca ? new URL(connectionString) : null;
    if (url) {
      for (const key of ['ssl', 'sslmode', 'sslrootcert', 'sslcert', 'sslkey', 'uselibpqcompat']) {
        url.searchParams.delete(key);
      }
    }
    const adapter = ca && url
      ? new PrismaPg({
          connectionString: url.toString(),
          ssl: { ca, rejectUnauthorized: true },
          max: 2,
        })
      : new PrismaPg({ connectionString });

    super({ adapter });
  }

  async onModuleInit() {
    await this.$connect();
  }

  async onModuleDestroy() {
    await this.$disconnect();
  }
}
