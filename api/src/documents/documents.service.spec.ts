import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { PrismaService } from '../prisma/prisma.service';
import { StorageService } from '../storage/storage.service';
import { DocumentsService } from './documents.service';
import { DocumentMovementType, DocumentStatus, Prisma } from '../generated/prisma/client';
import { Readable } from 'node:stream';

describe('DocumentsService', () => {
  let service: DocumentsService;
  const actorId = 3;
  const dto = { title: 'Documento de teste', originSectorId: 2 };
  const buffer = Buffer.from('%PDF-1.4\nArquivo fictício para testes');
  const file: Express.Multer.File = {
    fieldname: 'file',
    originalname: 'teste.pdf',
    encoding: '7bit',
    mimetype: 'application/pdf',
    buffer,
    size: buffer.length,
    stream: Readable.from(buffer),
    destination: '',
    filename: '',
    path: '',
  };
  const initial = {
    id: 1,
    status: DocumentStatus.DRAFT,
    version: 0,
    currentSectorId: 2,
  };

  const accessFilter = {
    currentSector: {
      active: true,
      users: { some: { userId: actorId, user: { active: true } } },
    },
  };

  const prismaMock = {
    $transaction: jest.fn(),
    sector: { findFirst: jest.fn(), findMany: jest.fn() },
    document: {
      findMany: jest.fn(),
      findFirst: jest.fn(),
      findUnique: jest.fn(),
      findUniqueOrThrow: jest.fn(),
      create: jest.fn(),
      updateMany: jest.fn(),
    },
    documentMovement: { create: jest.fn(), findFirst: jest.fn() },
  };
  const storageMock = {
    upload: jest.fn(),
    createSignedUrl: jest.fn(),
    remove: jest.fn(),
  };

  beforeEach(async () => {
    jest.resetAllMocks();
    prismaMock.$transaction.mockImplementation(
      (operation: (tx: typeof prismaMock) => Promise<unknown>) => operation(prismaMock),
    );
    prismaMock.sector.findFirst.mockResolvedValue({ id: 2 });
    prismaMock.document.findFirst.mockResolvedValue(initial);
    prismaMock.document.updateMany.mockResolvedValue({ count: 1 });
    prismaMock.document.findUniqueOrThrow.mockResolvedValue(initial);
    prismaMock.document.create.mockResolvedValue(initial);
    storageMock.upload.mockResolvedValue('arquivo-teste.pdf');

    const module = await Test.createTestingModule({
      providers: [
        DocumentsService,
        { provide: PrismaService, useValue: prismaMock },
        { provide: StorageService, useValue: storageMock },
      ],
    }).compile();
    service = module.get(DocumentsService);
  });

  it('deve filtrar a lista por usuário e setor ativos', async () => {
    prismaMock.document.findMany.mockResolvedValue([initial]);
    await expect(service.findAll(actorId)).resolves.toEqual([initial]);
    expect(prismaMock.document.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: accessFilter }),
    );
  });

  it('deve retornar histórico somente com filtro de acesso', async () => {
    const movements = [{ id: 1, type: DocumentMovementType.CREATED }];
    prismaMock.document.findFirst.mockResolvedValue({ movements });
    await expect(service.history(1, actorId)).resolves.toEqual(movements);
    expect(prismaMock.document.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({ where: { id: 1, ...accessFilter } }),
    );
  });

  it('deve negar histórico de documento não acessível', async () => {
    prismaMock.document.findFirst.mockResolvedValue(null);
    await expect(service.history(1, actorId)).rejects.toThrow(NotFoundException);
  });

  it('deve negar download de documento não acessível', async () => {
    prismaMock.document.findFirst.mockResolvedValue(null);
    await expect(service.download(1, actorId)).rejects.toThrow(NotFoundException);
    expect(storageMock.createSignedUrl).not.toHaveBeenCalled();
  });

  it('deve gerar link temporário somente após consultar o acesso', async () => {
    prismaMock.document.findFirst.mockResolvedValue({ storagePath: 'arquivo-teste.pdf', fileName: 'teste.pdf' });
    storageMock.createSignedUrl.mockResolvedValue('https://example.com/temporario');
    await expect(service.download(1, actorId)).resolves.toEqual({
      url: 'https://example.com/temporario', expiresIn: 60, fileName: 'teste.pdf',
    });
    expect(storageMock.createSignedUrl).toHaveBeenCalledWith('arquivo-teste.pdf');
  });

  it('deve rejeitar ID inválido antes de consultar o banco', async () => {
    await expect(service.findOne(0, actorId)).rejects.toThrow(BadRequestException);
    expect(prismaMock.document.findFirst).not.toHaveBeenCalled();
  });

  it('deve cadastrar PDF e registrar criação', async () => {
    await expect(service.create(dto, file, actorId)).resolves.toEqual(initial);
    expect(storageMock.upload).toHaveBeenCalledWith(buffer, 'application/pdf');
    expect(prismaMock.document.create).toHaveBeenCalledWith(expect.objectContaining({
      data: {
        title: dto.title,
        description: null,
        fileName: 'teste.pdf',
        mimeType: 'application/pdf',
        sizeBytes: buffer.length,
        storagePath: 'arquivo-teste.pdf',
        status: DocumentStatus.DRAFT,
        createdById: actorId,
        originSectorId: 2,
        currentSectorId: 2,
      },
    }));
    expect(prismaMock.documentMovement.create).toHaveBeenCalledWith({
      data: { documentId: 1, actorId, fromSectorId: null, toSectorId: 2, type: DocumentMovementType.CREATED },
    });
    expect(prismaMock.$transaction).toHaveBeenCalledTimes(1);
  });

  it('deve bloquear cadastro sem arquivo', async () => {
    await expect(service.create(dto, undefined, actorId)).rejects.toThrow(BadRequestException);
    expect(prismaMock.sector.findFirst).not.toHaveBeenCalled();
    expect(storageMock.upload).not.toHaveBeenCalled();
  });

  it('deve bloquear cadastro fora do setor de origem', async () => {
    prismaMock.sector.findFirst.mockResolvedValue(null);
    await expect(service.create(dto, file, actorId)).rejects.toThrow(ForbiddenException);
    expect(storageMock.upload).not.toHaveBeenCalled();
    expect(prismaMock.document.create).not.toHaveBeenCalled();
  });

  it('deve limpar arquivo sem registro após falha no cadastro', async () => {
    const error = new Error('Falha simulada');
    prismaMock.document.create.mockRejectedValue(error);
    prismaMock.document.findUnique.mockResolvedValue(null);
    await expect(service.create(dto, file, actorId)).rejects.toBe(error);
    expect(storageMock.remove).toHaveBeenCalledWith('arquivo-teste.pdf');
  });

  it('não deve remover arquivo se houver registro persistido', async () => {
    prismaMock.document.create.mockRejectedValue(new Error('Falha simulada'));
    prismaMock.document.findUnique.mockResolvedValue({ id: 1 });
    await expect(service.create(dto, file, actorId)).rejects.toThrow('Falha simulada');
    expect(storageMock.remove).not.toHaveBeenCalled();
  });

  it('deve rejeitar tramitação fora do setor', async () => {
    prismaMock.document.findFirst.mockResolvedValue(null);
    await expect(service.send(1, { version: 0, toSectorId: 3 }, actorId)).rejects.toThrow(NotFoundException);
    expect(prismaMock.document.updateMany).not.toHaveBeenCalled();
  });

  it('deve rejeitar versão desatualizada', async () => {
    await expect(service.send(1, { version: 1, toSectorId: 3 }, actorId)).rejects.toThrow(ConflictException);
    expect(prismaMock.documentMovement.create).not.toHaveBeenCalled();
  });

  it('deve impedir envio ao próprio setor', async () => {
    await expect(service.send(1, { version: 0, toSectorId: 2 }, actorId)).rejects.toThrow(BadRequestException);
    expect(prismaMock.document.updateMany).not.toHaveBeenCalled();
  });

  it('deve rejeitar destino inativo ou inexistente', async () => {
    prismaMock.sector.findFirst.mockResolvedValue(null);
    await expect(service.send(1, { version: 0, toSectorId: 3 }, actorId)).rejects.toThrow(BadRequestException);
    expect(prismaMock.document.updateMany).not.toHaveBeenCalled();
  });

  it('deve enviar documento para outro setor com incremento da versão', async () => {
    await service.send(1, { version: 0, toSectorId: 3, notes: 'Para análise' }, actorId);
    expect(prismaMock.document.updateMany).toHaveBeenCalledWith({
      where: { id: 1, version: 0, status: DocumentStatus.DRAFT, currentSectorId: 2, ...accessFilter },
      data: { status: DocumentStatus.PENDING_RECEIPT, currentSectorId: 3, version: { increment: 1 } },
    });
    expect(prismaMock.documentMovement.create).toHaveBeenCalledWith({
      data: { documentId: 1, actorId, fromSectorId: 2, toSectorId: 3, type: DocumentMovementType.SENT, notes: 'Para análise' },
    });
    expect(prismaMock.$transaction).toHaveBeenCalledWith(
      expect.any(Function), { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
    );
  });

  it('deve impedir recebimento do rascunho', async () => {
    await expect(service.receive(1, { version: 0 }, actorId)).rejects.toThrow(ConflictException);
    expect(prismaMock.document.updateMany).not.toHaveBeenCalled();
  });

  it('deve confirmar recebimento mantendo o setor atual', async () => {
    prismaMock.document.findFirst.mockResolvedValue({ ...initial, status: DocumentStatus.PENDING_RECEIPT, version: 1, currentSectorId: 3 });
    await service.receive(1, { version: 1 }, actorId);
    expect(prismaMock.document.updateMany).toHaveBeenCalledWith(expect.objectContaining({
      data: { status: DocumentStatus.RECEIVED, currentSectorId: 3, version: { increment: 1 } },
    }));
    expect(prismaMock.documentMovement.create).toHaveBeenCalledWith({
      data: { documentId: 1, actorId, fromSectorId: 3, toSectorId: 3, type: DocumentMovementType.RECEIVED, notes: null },
    });
  });

  it('deve exigir recebimento antes de encaminhar ou devolver', async () => {
    prismaMock.document.findFirst.mockResolvedValue({ ...initial, status: DocumentStatus.PENDING_RECEIPT, version: 1 });
    await expect(service.forward(1, { version: 1, toSectorId: 3 }, actorId)).rejects.toThrow(ConflictException);
    await expect(service.returnDocument(1, { version: 1 }, actorId)).rejects.toThrow(ConflictException);
    expect(prismaMock.document.updateMany).not.toHaveBeenCalled();
  });

  it('deve encaminhar documento recebido', async () => {
    prismaMock.document.findFirst.mockResolvedValue({ ...initial, status: DocumentStatus.RECEIVED, version: 2 });
    await service.forward(1, { version: 2, toSectorId: 3 }, actorId);
    expect(prismaMock.documentMovement.create).toHaveBeenCalledWith({
      data: { documentId: 1, actorId, fromSectorId: 2, toSectorId: 3, type: DocumentMovementType.FORWARDED, notes: null },
    });
  });

  it('deve devolver ao último setor remetente', async () => {
    prismaMock.document.findFirst.mockResolvedValue({ ...initial, status: DocumentStatus.RECEIVED, currentSectorId: 3, version: 2 });
    prismaMock.documentMovement.findFirst.mockResolvedValue({ fromSectorId: 2 });
    await service.returnDocument(1, { version: 2, notes: 'Corrigir' }, actorId);
    expect(prismaMock.documentMovement.findFirst).toHaveBeenCalledWith(expect.objectContaining({
      where: {
        documentId: 1,
        toSectorId: 3,
        type: { in: [DocumentMovementType.SENT, DocumentMovementType.FORWARDED, DocumentMovementType.RETURNED] },
        fromSectorId: { not: null },
      },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
    }));
    expect(prismaMock.documentMovement.create).toHaveBeenCalledWith({
      data: { documentId: 1, actorId, fromSectorId: 3, toSectorId: 2, type: DocumentMovementType.RETURNED, notes: 'Corrigir' },
    });
  });

  it('deve rejeitar conflito concorrente sem registrar movimento', async () => {
    prismaMock.document.updateMany.mockResolvedValue({ count: 0 });
    await expect(service.send(1, { version: 0, toSectorId: 3 }, actorId)).rejects.toThrow(ConflictException);
    expect(prismaMock.documentMovement.create).not.toHaveBeenCalled();
  });
});
