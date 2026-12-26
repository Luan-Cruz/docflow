import {
  Injectable,
  BadRequestException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { createClient, SupabaseClient } from '@supabase/supabase-js';
import { randomUUID } from 'node:crypto';
import { uploadLimitMb } from './upload-limit';
import 'dotenv/config';

@Injectable()
export class StorageService {
  private readonly client: SupabaseClient;
  private readonly bucket: string;

  constructor() {
    const url = process.env.SUPABASE_URL;
    const key = process.env.SUPABASE_SECRET_KEY;
    const bucket = process.env.SUPABASE_STORAGE_BUCKET;
    if (!url || !key || !bucket) {
      throw new Error('Configuração do Supabase Storage incompleta.');
    }
    this.client = createClient(url, key, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
        detectSessionInUrl: false,
      },
    });
    this.bucket = bucket;
  }

  async upload(buffer: Buffer, mimeType: string): Promise<string> {
    const maxMb = uploadLimitMb();
    if (!buffer.length || buffer.length > maxMb * 1024 * 1024) {
      throw new BadRequestException(`Arquivo vazio ou superior a ${maxMb} MB.`);
    }
    // Inicialmente aceitamos apenas PDF; validamos também a assinatura básica.
    if (
      mimeType !== 'application/pdf' ||
      buffer.subarray(0, 5).toString() !== '%PDF-'
    ) {
      throw new BadRequestException('Envie um arquivo PDF válido.');
    }
    const path = `${randomUUID()}.pdf`;
    const { error } = await this.client.storage
      .from(this.bucket)
      .upload(path, buffer, {
        contentType: 'application/pdf',
        upsert: false,
      });
    if (error)
      throw new ServiceUnavailableException(
        'Não foi possível armazenar o arquivo.',
      );
    return path;
  }

  async createSignedUrl(path: string): Promise<string> {
    const { data, error } = await this.client.storage
      .from(this.bucket)
      .createSignedUrl(path, 60, { download: true });
    if (error || !data)
      throw new ServiceUnavailableException(
        'Não foi possível gerar o link do arquivo.',
      );
    return data.signedUrl;
  }

  async remove(path: string): Promise<void> {
    const { error } = await this.client.storage
      .from(this.bucket)
      .remove([path]);
    if (error)
      throw new ServiceUnavailableException(
        'Não foi possível remover o arquivo.',
      );
  }
}
