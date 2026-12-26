import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateSectorDto } from './dto/create-sector.dto';
import { UpdateSectorDto } from './dto/update-sector.dto';

@Injectable()
export class SectorsService {
  constructor(private readonly prisma: PrismaService) {}

  findAll() {
    return this.prisma.sector.findMany({ orderBy: { name: 'asc' } });
  }

  async findOne(id: number) {
    const sector = await this.prisma.sector.findUnique({ where: { id } });
    if (!sector) throw new NotFoundException('Setor não encontrado.');
    return sector;
  }

  async create(dto: CreateSectorDto) {
    try {
      return await this.prisma.sector.create({
        data: {
          name: dto.name,
          description: dto.description,
          active: dto.active ?? true,
        },
      });
    } catch (error) {
      this.handleError(error);
    }
  }

  async update(id: number, dto: UpdateSectorDto) {
    try {
      return await this.prisma.sector.update({ where: { id }, data: dto });
    } catch (error) {
      this.handleError(error);
    }
  }

  async remove(id: number) {
    try {
      await this.prisma.sector.delete({ where: { id } });
      return { message: 'Setor excluído com sucesso.' };
    } catch (error) {
      this.handleError(error);
    }
  }

  private handleError(error: unknown): never {
    const code =
      typeof error === 'object' && error !== null && 'code' in error
        ? error.code
        : undefined;
    if (code === 'P2002')
      throw new ConflictException('Já existe um setor com esse nome.');
    if (code === 'P2025') throw new NotFoundException('Setor não encontrado.');
    if (code === 'P2003')
      throw new ConflictException(
        'O setor possui vínculos e não pode ser excluído.',
      );
    throw error;
  }
}
