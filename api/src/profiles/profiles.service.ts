import {
  Injectable,
  BadRequestException,
  ConflictException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { Prisma } from '../generated/prisma/client';
import { SaveProfileDto } from './dto/save-profile.dto';

@Injectable()
export class ProfilesService {
  constructor(private readonly prisma: PrismaService) {}

  private readonly include = {
    permissions: { include: { screen: true } },
    _count: { select: { users: true } },
  } as const;

  findAll() {
    return this.prisma.profile.findMany({
      select: { id: true, name: true, description: true },
      orderBy: { name: 'asc' },
    });
  }

  manage() {
    return this.prisma.profile.findMany({
      include: this.include,
      orderBy: { name: 'asc' },
    });
  }

  screens() {
    return this.prisma.screen.findMany({ orderBy: { name: 'asc' } });
  }

  private async validate(tx: Prisma.TransactionClient, dto: SaveProfileDto) {
    if (dto.name.trim().length < 3)
      throw new BadRequestException('Informe um nome válido');
    if (dto.name.trim().toLowerCase() === 'administrador')
      throw new ForbiddenException('Nome reservado');
    const ids = dto.permissions.map((p) => p.screenId);
    const count = await tx.screen.count({ where: { id: { in: ids } } });
    if (count !== ids.length)
      throw new BadRequestException('Tela inválida ou duplicada');
    if (
      dto.permissions.some(
        (p) => !p.canView && (p.canCreate || p.canEdit || p.canDelete),
      )
    ) {
      throw new BadRequestException(
        'Habilite a visualização antes das demais permissões',
      );
    }
  }

  private async editable(tx: Prisma.TransactionClient, id: number) {
    const profile = await tx.profile.findUnique({
      where: { id },
      include: { _count: { select: { users: true } } },
    });
    if (!profile) throw new NotFoundException('Perfil não encontrado');
    if (profile.name.toLowerCase() === 'administrador')
      throw new ForbiddenException('Perfil Administrador protegido');
    return profile;
  }

  private handleError(error: unknown): never {
    if (error instanceof Prisma.PrismaClientKnownRequestError) {
      if (error.code === 'P2002')
        throw new ConflictException('Perfil já cadastrado');
      if (error.code === 'P2025')
        throw new NotFoundException('Perfil não encontrado');
      if (error.code === 'P2034' || error.code === 'P2003')
        throw new ConflictException('Conflito de dados. Tente novamente');
    }
    throw error;
  }

  async create(dto: SaveProfileDto) {
    try {
      return await this.prisma.$transaction(async (tx) => {
        await this.validate(tx, dto);
        return tx.profile.create({
          data: {
            name: dto.name.trim(),
            description: dto.description?.trim() || null,
            permissions: { create: dto.permissions },
          },
          include: this.include,
        });
      });
    } catch (error) {
      this.handleError(error);
    }
  }

  async update(id: number, dto: SaveProfileDto) {
    try {
      return await this.prisma.$transaction(
        async (tx) => {
          await this.editable(tx, id);
          await this.validate(tx, dto);
          await tx.profilePermission.deleteMany({ where: { profileId: id } });
          return tx.profile.update({
            where: { id },
            data: {
              name: dto.name.trim(),
              description: dto.description?.trim() || null,
              permissions: { create: dto.permissions },
            },
            include: this.include,
          });
        },
        { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
      );
    } catch (error) {
      this.handleError(error);
    }
  }

  async remove(id: number) {
    try {
      return await this.prisma.$transaction(
        async (tx) => {
          const profile = await this.editable(tx, id);
          if (profile._count.users > 0)
            throw new ConflictException('Perfil vinculado a usuários');
          await tx.profile.delete({ where: { id } });
          return { message: 'Perfil excluído com sucesso' };
        },
        { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
      );
    } catch (error) {
      this.handleError(error);
    }
  }
}
