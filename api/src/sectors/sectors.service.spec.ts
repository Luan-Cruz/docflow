import { Test } from '@nestjs/testing';
import { ConflictException, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { SectorsService } from './sectors.service';

describe('SectorsService', () => {
  let service: SectorsService;
  const sector = { id: 2, name: 'Financeiro', active: true, description: null };
  const prismaMock = {
    sector: {
      findMany: jest.fn(),
      findUnique: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      delete: jest.fn(),
    },
  };

  beforeEach(async () => {
    jest.resetAllMocks();
    const module = await Test.createTestingModule({
      providers: [
        SectorsService,
        { provide: PrismaService, useValue: prismaMock },
      ],
    }).compile();
    service = module.get(SectorsService);
  });

  it('deve definir o serviço', () => {
    expect(service).toBeDefined();
  });

  it('deve listar setores em ordem alfabética', async () => {
    prismaMock.sector.findMany.mockResolvedValue([sector]);
    await expect(service.findAll()).resolves.toEqual([sector]);
    expect(prismaMock.sector.findMany).toHaveBeenCalledWith({ orderBy: { name: 'asc' } });
  });

  it('deve buscar pelo ID', async () => {
    prismaMock.sector.findUnique.mockResolvedValue(sector);
    await expect(service.findOne(2)).resolves.toEqual(sector);
    expect(prismaMock.sector.findUnique).toHaveBeenCalledWith({ where: { id: 2 } });
  });

  it('deve rejeitar setor inexistente', async () => {
    prismaMock.sector.findUnique.mockResolvedValue(null);
    await expect(service.findOne(999)).rejects.toThrow(NotFoundException);
  });

  it('deve criar setor ativo por padrão', async () => {
    prismaMock.sector.create.mockResolvedValue(sector);
    await expect(service.create({ name: sector.name })).resolves.toEqual(sector);
    expect(prismaMock.sector.create).toHaveBeenCalledWith({
      data: { name: sector.name, description: undefined, active: true },
    });
  });

  it('deve respeitar cadastro de setor inativo', async () => {
    await service.create({ name: sector.name, active: false });
    expect(prismaMock.sector.create).toHaveBeenCalledWith({
      data: { name: sector.name, description: undefined, active: false },
    });
  });

  it('deve rejeitar nome duplicado', async () => {
    prismaMock.sector.create.mockRejectedValue({ code: 'P2002' });
    await expect(service.create({ name: sector.name })).rejects.toThrow(ConflictException);
  });

  it('deve atualizar setor', async () => {
    prismaMock.sector.update.mockResolvedValue({ ...sector, active: false });
    await expect(service.update(2, { active: false })).resolves.toEqual({ ...sector, active: false });
    expect(prismaMock.sector.update).toHaveBeenCalledWith({
      where: { id: 2 }, data: { active: false },
    });
  });

  it('deve rejeitar atualização inexistente', async () => {
    prismaMock.sector.update.mockRejectedValue({ code: 'P2025' });
    await expect(service.update(999, { active: false })).rejects.toThrow(NotFoundException);
  });

  it('deve excluir setor sem vínculos', async () => {
    prismaMock.sector.delete.mockResolvedValue(sector);
    await expect(service.remove(2)).resolves.toEqual({ message: 'Setor excluído com sucesso.' });
    expect(prismaMock.sector.delete).toHaveBeenCalledWith({ where: { id: 2 } });
  });

  it('deve impedir exclusão de setor com vínculos', async () => {
    prismaMock.sector.delete.mockRejectedValue({ code: 'P2003' });
    await expect(service.remove(2)).rejects.toThrow(ConflictException);
  });
});
