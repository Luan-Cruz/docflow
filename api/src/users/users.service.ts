import {
  Injectable,
  NotFoundException,
  ConflictException,
  BadRequestException,
  ForbiddenException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { Prisma } from '../generated/prisma/client';
import { CreateUserDto } from './dto/create-user.dto';
import { UpdateUserDto } from './dto/update-user.dto';
import * as bcrypt from 'bcrypt';

@Injectable()
export class UsersService {
  constructor(private readonly prisma: PrismaService) {}

  private readonly userSelect = {
    id: true,
    name: true,
    email: true,
    active: true,
    profileId: true,
    profile: { select: { id: true, name: true } },
    sectors: {
      select: {
        sectorId: true,
        sector: { select: { id: true, name: true, active: true } },
      },
    },
    createdAt: true,
    updatedAt: true,
  } as const;

  async findAll() {
    return this.prisma.user.findMany({ select: this.userSelect });
  }
  async count() {
    return { total: await this.prisma.user.count() };
  }
  async findOne(id: number) {
    const user = await this.prisma.user.findUnique({
      where: { id },
      select: this.userSelect,
    });
    if (!user) throw new NotFoundException('Usuário não encontrado');
    return user;
  }

  async create(dto: CreateUserDto) {
    if (Buffer.byteLength(dto.password, 'utf8') > 72)
      throw new BadRequestException('A senha deve ter no máximo 72 bytes');
    const password = await bcrypt.hash(dto.password, 12);
    try {
      return await this.prisma.user.create({
        data: {
          name: dto.name,
          email: dto.email.trim().toLowerCase(),
          password,
          active: false,
        },
        select: this.userSelect,
      });
    } catch (error) {
      this.handleError(error);
    }
  }

  private async requireAccessManagement(actorId: number) {
    const actor = await this.prisma.user.findUnique({
      where: { id: actorId },
      select: {
        active: true,
        profile: {
          select: {
            permissions: {
              where: { screen: { key: 'user_access' }, canEdit: true },
              select: { id: true },
            },
          },
        },
      },
    });
    if (!actor?.active || !actor.profile?.permissions.length)
      throw new ForbiddenException('Sem permissão para administrar acessos');
  }

  async update(id: number, dto: UpdateUserDto, actorId: number) {
    if (
      id === actorId &&
      (dto.active === false ||
        dto.profileId !== undefined ||
        dto.sectorIds !== undefined)
    )
      throw new ForbiddenException(
        'Não é permitido desativar ou alterar o perfil ou setores da própria conta',
      );
    if (
      dto.active !== undefined ||
      dto.profileId !== undefined ||
      dto.email !== undefined ||
      dto.sectorIds !== undefined
    )
      await this.requireAccessManagement(actorId);
    if (dto.sectorIds !== undefined) {
      const actor = await this.prisma.user.findUnique({
        where: { id: actorId },
        select: { active: true, profile: { select: { name: true } } },
      });
      if (!actor?.active || actor.profile?.name !== 'Administrador')
        throw new ForbiddenException(
          'Somente o Administrador pode alterar vínculos de setores',
        );
    }
    const current = await this.prisma.user.findUnique({
      where: { id },
      select: { active: true, profileId: true, email: true, password: true },
    });
    if (!current) throw new NotFoundException('Usuário não encontrado');
    if (dto.profileId !== undefined) {
      const profile = await this.prisma.profile.findUnique({
        where: { id: dto.profileId },
        select: { id: true },
      });
      if (!profile) throw new BadRequestException('Perfil não encontrado');
    }
    const email = dto.email?.trim().toLowerCase();
    if (
      (dto.active ?? current.active) &&
      (!(dto.profileId ?? current.profileId) ||
        !(email ?? current.email) ||
        !current.password)
    )
      throw new BadRequestException(
        'Para ativar a conta, informe e-mail, senha cadastrada e perfil',
      );
    try {
      return await this.prisma.$transaction(async (tx) => {
        if (dto.sectorIds !== undefined) {
          const sectors = await tx.sector.findMany({
            where: { id: { in: dto.sectorIds }, active: true },
            select: { id: true },
          });
          if (sectors.length !== dto.sectorIds.length)
            throw new BadRequestException(
              'Um ou mais setores são inexistentes ou inativos',
            );
        }
        return tx.user.update({
          where: { id },
          data: {
            name: dto.name,
            email,
            active: dto.active,
            profileId: dto.profileId,
            ...(dto.sectorIds !== undefined
              ? {
                  sectors: {
                    deleteMany: {},
                    create: dto.sectorIds.map((sectorId) => ({
                      sector: { connect: { id: sectorId } },
                    })),
                  },
                }
              : {}),
          },
          select: this.userSelect,
        });
      });
    } catch (error) {
      this.handleError(error);
    }
  }

  async remove(id: number, actorId: number) {
    if (id === actorId)
      throw new ForbiddenException('Não é permitido excluir a própria conta');
    await this.requireAccessManagement(actorId);
    try {
      return await this.prisma.user.delete({
        where: { id },
        select: this.userSelect,
      });
    } catch (error) {
      this.handleError(error);
    }
  }

  private handleError(error: unknown): never {
    if (error instanceof Prisma.PrismaClientKnownRequestError) {
      if (error.code === 'P2002')
        throw new ConflictException('E-mail ou vínculo já cadastrado');
      if (error.code === 'P2025')
        throw new NotFoundException('Usuário ou referência não encontrada');
      if (error.code === 'P2003')
        throw new BadRequestException('Referência inválida');
    }
    throw error;
  }
}
