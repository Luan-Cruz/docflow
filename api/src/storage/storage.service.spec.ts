import { BadRequestException, ServiceUnavailableException } from '@nestjs/common';
import { createClient } from '@supabase/supabase-js';
import { StorageService } from './storage.service';

jest.mock('@supabase/supabase-js', () => ({
  createClient: jest.fn(),
}));

describe('StorageService', () => {
  let service: StorageService;
  const keys = ['SUPABASE_URL', 'SUPABASE_SECRET_KEY', 'SUPABASE_STORAGE_BUCKET'] as const;
  const originalEnv = keys.map((key) => process.env[key]);
  const bucketMock = {
    upload: jest.fn(),
    createSignedUrl: jest.fn(),
    remove: jest.fn(),
  };
  const from = jest.fn();

  beforeEach(() => {
    jest.resetAllMocks();
    process.env.SUPABASE_URL = 'https://example.com';
    process.env.SUPABASE_SECRET_KEY = 'chave-ficticia-teste';
    process.env.SUPABASE_STORAGE_BUCKET = 'documents-test';
    from.mockReturnValue(bucketMock);
    jest.mocked(createClient).mockReturnValue({
      storage: { from },
    } as unknown as ReturnType<typeof createClient>);
    service = new StorageService();
  });

  afterEach(() => {
    keys.forEach((key, index) => {
      const value = originalEnv[index];
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    });
  });

  it('deve rejeitar arquivo vazio ou superior ao limite', async () => {
    await expect(service.upload(Buffer.alloc(0), 'application/pdf')).rejects.toThrow(BadRequestException);
    await expect(service.upload(Buffer.alloc(10 * 1024 * 1024 + 1), 'application/pdf')).rejects.toThrow(BadRequestException);
    expect(bucketMock.upload).not.toHaveBeenCalled();
  });

  it('deve rejeitar MIME diferente de PDF e conteúdo sem assinatura PDF', async () => {
    await expect(service.upload(Buffer.from('%PDF-1.4'), 'image/png')).rejects.toThrow(BadRequestException);
    await expect(service.upload(Buffer.from('arquivo inválido'), 'application/pdf')).rejects.toThrow(BadRequestException);
    expect(bucketMock.upload).not.toHaveBeenCalled();
  });

  it('deve armazenar PDF com um nome único sem sobrescrever arquivos', async () => {
    bucketMock.upload.mockResolvedValue({ error: null });
    const buffer = Buffer.from('%PDF-1.4');
    const path = await service.upload(buffer, 'application/pdf');
    expect(path).toMatch(/^[0-9a-f-]{36}\.pdf$/);
    expect(from).toHaveBeenCalledWith('documents-test');
    expect(bucketMock.upload).toHaveBeenCalledWith(path, buffer, {
      contentType: 'application/pdf',
      upsert: false,
    });
  });

  it('deve traduzir falha de upload em indisponibilidade', async () => {
    bucketMock.upload.mockResolvedValue({ error: { message: 'Falha simulada' } });
    await expect(service.upload(Buffer.from('%PDF-1.4'), 'application/pdf')).rejects.toThrow(ServiceUnavailableException);
  });

  it('deve gerar link temporário de 60 segundos', async () => {
    bucketMock.createSignedUrl.mockResolvedValue({
      data: { signedUrl: 'https://example.com/temporario' },
      error: null,
    });
    await expect(service.createSignedUrl('teste.pdf')).resolves.toBe('https://example.com/temporario');
    expect(bucketMock.createSignedUrl).toHaveBeenCalledWith('teste.pdf', 60, { download: true });
  });

  it('deve tratar falha na geração do link', async () => {
    bucketMock.createSignedUrl.mockResolvedValue({ data: null, error: { message: 'Falha simulada' } });
    await expect(service.createSignedUrl('teste.pdf')).rejects.toThrow(ServiceUnavailableException);
  });

  it('deve remover arquivo do bucket simulado', async () => {
    bucketMock.remove.mockResolvedValue({ error: null });
    await expect(service.remove('teste.pdf')).resolves.toBeUndefined();
    expect(bucketMock.remove).toHaveBeenCalledWith(['teste.pdf']);
  });
});
