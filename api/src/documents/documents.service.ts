import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import {
  DocumentMovementType,
  DocumentStatus,
  Prisma,
} from '../generated/prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { StorageService } from '../storage/storage.service';
import { CreateDocumentDto } from './dto/create-document.dto';
import { MoveDocumentDto } from './dto/move-document.dto';
import { ReceiveDocumentDto } from './dto/receive-document.dto';

type Action = 'send' | 'receive' | 'forward' | 'return';

const sectorSelect = {
  id: true,
  name: true,
  active: true,
} as const;

const documentSelect = {
  id: true,
  title: true,
  description: true,
  fileName: true,
  mimeType: true,
  sizeBytes: true,
  status: true,
  version: true,
  createdById: true,
  originSectorId: true,
  currentSectorId: true,
  createdAt: true,
  updatedAt: true,
  createdBy: { select: { id: true, name: true } },
  originSector: { select: sectorSelect },
  currentSector: { select: sectorSelect },
} as const satisfies Prisma.DocumentSelect;

const movementSelect = {
  id: true,
  documentId: true,
  type: true,
  notes: true,
  createdAt: true,
  actor: { select: { id: true, name: true } },
  fromSector: { select: sectorSelect },
  toSector: { select: sectorSelect },
} as const satisfies Prisma.DocumentMovementSelect;

@Injectable()
export class DocumentsService {
  private readonly logger = new Logger(DocumentsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly storage: StorageService,
  ) {}

  // Somente membros ativos do setor atual podem acessar os documentos.
  private accessFilter(actorId: number): Prisma.DocumentWhereInput {
    return {
      currentSector: {
        active: true,
        users: {
          some: {
            userId: actorId,
            user: { active: true },
          },
        },
      },
    };
  }

  private async requireSector(
    db: Prisma.TransactionClient,
    actorId: number,
    sectorId: number,
  ) {
    const sector = await db.sector.findFirst({
      where: {
        id: sectorId,
        active: true,
        users: {
          some: {
            userId: actorId,
            user: { active: true },
          },
        },
      },
      select: { id: true },
    });

    if (!sector) {
      throw new ForbiddenException('Você não pertence a este setor ativo.');
    }
  }

  private checkId(id: number) {
    if (!Number.isInteger(id) || id < 1 || id > 2147483647) {
      throw new BadRequestException('ID de documento inválido.');
    }
  }

  private async transaction<T>(
    operation: (tx: Prisma.TransactionClient) => Promise<T>,
  ): Promise<T> {
    try {
      return await this.prisma.$transaction(operation, {
        isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
      });
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2034'
      ) {
        throw new ConflictException(
          'Ocorreu uma alteração simultânea. Atualize a página e tente novamente.',
        );
      }
      throw error;
    }
  }

  findAll(actorId: number) {
    return this.prisma.document.findMany({
      where: this.accessFilter(actorId),
      select: documentSelect,
      orderBy: [{ updatedAt: 'desc' }, { id: 'desc' }],
    });
  }

  async sectors(actorId: number) {
    const [mySectors, destinationSectors] = await Promise.all([
      this.prisma.sector.findMany({
        where: {
          active: true,
          users: {
            some: { userId: actorId, user: { active: true } },
          },
        },
        select: sectorSelect,
        orderBy: { name: 'asc' },
      }),
      this.prisma.sector.findMany({
        where: { active: true },
        select: sectorSelect,
        orderBy: { name: 'asc' },
      }),
    ]);

    return { mySectors, destinationSectors };
  }

  async findOne(id: number, actorId: number) {
    this.checkId(id);
    const document = await this.prisma.document.findFirst({
      where: { id, ...this.accessFilter(actorId) },
      select: documentSelect,
    });

    if (!document) {
      throw new NotFoundException('Documento não encontrado.');
    }
    return document;
  }

  async history(id: number, actorId: number) {
    this.checkId(id);
    const document = await this.prisma.document.findFirst({
      where: { id, ...this.accessFilter(actorId) },
      select: {
        movements: {
          select: movementSelect,
          orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
        },
      },
    });

    if (!document) {
      throw new NotFoundException('Documento não encontrado.');
    }
    return document.movements;
  }

  async download(id: number, actorId: number) {
    this.checkId(id);
    const document = await this.prisma.document.findFirst({
      where: { id, ...this.accessFilter(actorId) },
      select: { storagePath: true, fileName: true },
    });

    if (!document) {
      throw new NotFoundException('Documento não encontrado.');
    }

    const url = await this.storage.createSignedUrl(document.storagePath);

    return { url, fileName: document.fileName, expiresIn: 60 };
  }

  async create(
    dto: CreateDocumentDto,
    file: Express.Multer.File | undefined,
    actorId: number,
  ) {
    if (!file?.buffer?.length) {
      throw new BadRequestException('Envie um arquivo PDF.');
    }

    // A origem chega como texto no multipart/form-data.
    const originSectorId = Number(dto.originSectorId);
    const title = dto.title.trim();

    await this.requireSector(this.prisma, actorId, originSectorId);

    const fileName =
      (file.originalname.split(/[\\/]/).pop() ?? '')
        .replace(/[\x00-\x1F\x7F]/g, '')
        .trim()
        .slice(0, 255) || 'documento.pdf';

    // O StorageService valida MIME, tamanho e assinatura básica do PDF.
    const storagePath = await this.storage.upload(file.buffer, file.mimetype);

    try {
      return await this.transaction(async (tx) => {
        await this.requireSector(tx, actorId, originSectorId);

        const document = await tx.document.create({
          data: {
            title,
            description: dto.description?.trim() || null,
            storagePath,
            fileName,
            mimeType: 'application/pdf',
            sizeBytes: file.buffer.length,
            status: DocumentStatus.DRAFT,
            createdById: actorId,
            originSectorId,
            currentSectorId: originSectorId,
          },
          select: documentSelect,
        });

        await tx.documentMovement.create({
          data: {
            documentId: document.id,
            actorId,
            fromSectorId: null,
            toSectorId: originSectorId,
            type: DocumentMovementType.CREATED,
          },
        });

        return document;
      });
    } catch (error) {
      // Só removemos o arquivo se pudermos confirmar que não há registro.
      try {
        const persisted = await this.prisma.document.findUnique({
          where: { storagePath },
          select: { id: true },
        });

        if (!persisted) {
          await this.storage.remove(storagePath);
        }
      } catch {
        this.logger.warn(
          'Não foi possível confirmar ou limpar um upload após falha no cadastro.',
        );
      }

      throw error;
    }
  }

  send(id: number, dto: MoveDocumentDto, actorId: number) {
    return this.move(id, dto, actorId, 'send', dto.toSectorId);
  }

  receive(id: number, dto: ReceiveDocumentDto, actorId: number) {
    return this.move(id, dto, actorId, 'receive');
  }

  forward(id: number, dto: MoveDocumentDto, actorId: number) {
    return this.move(id, dto, actorId, 'forward', dto.toSectorId);
  }

  returnDocument(id: number, dto: ReceiveDocumentDto, actorId: number) {
    return this.move(id, dto, actorId, 'return');
  }

  private async move(
    id: number,
    dto: ReceiveDocumentDto,
    actorId: number,
    action: Action,
    requestedSectorId?: number,
  ) {
    this.checkId(id);

    return this.transaction(async (tx) => {
      const document = await tx.document.findFirst({
        where: { id, ...this.accessFilter(actorId) },
        select: {
          id: true,
          status: true,
          currentSectorId: true,
          version: true,
        },
      });

      if (!document) {
        throw new NotFoundException('Documento não encontrado.');
      }
      if (document.version !== dto.version) {
        throw new ConflictException(
          'Documento atualizado por outro usuário. Atualize a página.',
        );
      }

      let targetSectorId = document.currentSectorId;
      let nextStatus: DocumentStatus = DocumentStatus.PENDING_RECEIPT;
      let movementType: DocumentMovementType;

      switch (action) {
        case 'send':
          if (document.status !== DocumentStatus.DRAFT) {
            throw new ConflictException(
              'Somente rascunhos podem ser enviados.',
            );
          }
          if (requestedSectorId === undefined) {
            throw new BadRequestException('Informe o setor de destino.');
          }
          targetSectorId = requestedSectorId;
          movementType = DocumentMovementType.SENT;
          break;

        case 'receive':
          if (document.status !== DocumentStatus.PENDING_RECEIPT) {
            throw new ConflictException(
              'O documento não está aguardando recebimento.',
            );
          }
          nextStatus = DocumentStatus.RECEIVED;
          movementType = DocumentMovementType.RECEIVED;
          break;

        case 'forward':
          if (document.status !== DocumentStatus.RECEIVED) {
            throw new ConflictException(
              'Confirme o recebimento antes de encaminhar.',
            );
          }
          if (requestedSectorId === undefined) {
            throw new BadRequestException('Informe o setor de destino.');
          }
          targetSectorId = requestedSectorId;
          movementType = DocumentMovementType.FORWARDED;
          break;

        case 'return': {
          if (document.status !== DocumentStatus.RECEIVED) {
            throw new ConflictException(
              'Confirme o recebimento antes de devolver.',
            );
          }

          const previous = await tx.documentMovement.findFirst({
            where: {
              documentId: id,
              toSectorId: document.currentSectorId,
              type: {
                in: [
                  DocumentMovementType.SENT,
                  DocumentMovementType.FORWARDED,
                  DocumentMovementType.RETURNED,
                ],
              },
              fromSectorId: { not: null },
            },
            select: { fromSectorId: true },
            orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
          });

          if (!previous || previous.fromSectorId === null) {
            throw new ConflictException(
              'Não há um setor anterior para devolver o documento.',
            );
          }

          targetSectorId = previous.fromSectorId;
          movementType = DocumentMovementType.RETURNED;
          break;
        }
      }

      if (action !== 'receive') {
        if (targetSectorId === document.currentSectorId) {
          throw new BadRequestException(
            'O destino deve ser diferente do setor atual.',
          );
        }

        const destination = await tx.sector.findFirst({
          where: { id: targetSectorId, active: true },
          select: { id: true },
        });

        if (!destination) {
          throw new BadRequestException(
            'Setor de destino inexistente ou inativo.',
          );
        }
      }

      // A versão, o estado e o setor devem continuar iguais aos consultados.
      const updated = await tx.document.updateMany({
        where: {
          id,
          version: dto.version,
          status: document.status,
          currentSectorId: document.currentSectorId,
          ...this.accessFilter(actorId),
        },
        data: {
          status: nextStatus,
          currentSectorId: targetSectorId,
          version: { increment: 1 },
        },
      });

      if (updated.count !== 1) {
        throw new ConflictException(
          'Documento alterado durante a operação. Atualize a página.',
        );
      }

      // A mudança do documento e o histórico são gravados juntos.
      await tx.documentMovement.create({
        data: {
          documentId: id,
          actorId,
          fromSectorId: document.currentSectorId,
          toSectorId: targetSectorId,
          type: movementType,
          notes: dto.notes?.trim() || null,
        },
      });

      return tx.document.findUniqueOrThrow({
        where: { id },
        select: documentSelect,
      });
    });
  }
}
