import { Test, TestingModule } from '@nestjs/testing';
import { UsersService } from './users.service';
import { NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { Prisma } from '../generated/prisma/client';

describe('UsersService', () => {
  let service: UsersService;

  const prismaMock = {
    user: {
      findMany: jest.fn(),
      findUnique: jest.fn(),
      count: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      delete: jest.fn(),
    },
  };

  beforeEach(async () => {
    jest.resetAllMocks();

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        UsersService,
        {
          provide: PrismaService,
          useValue: prismaMock,
        },
      ],
    }).compile();

    service = module.get<UsersService>(UsersService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  it('deve cadastrar um novo usuário', async () => {
    prismaMock.user.create.mockResolvedValue({
      id: 3,
      name: 'Pedro',
    });

    const user = await service.create('Pedro');

    expect(user.id).toBe(3);
    expect(user.name).toBe('Pedro');

    expect(prismaMock.user.create).toHaveBeenCalledWith({
      data: {
        name: 'Pedro',
      },
    });
  });

  it('deve listar todos os usuários', async () => {
    const users = [
      { id: 1, name: 'Luan' },
      { id: 2, name: 'Vinicius' },
    ];

    prismaMock.user.findMany.mockResolvedValue(users);

    const result = await service.findAll();

    expect(result).toEqual(users);
    expect(prismaMock.user.findMany).toHaveBeenCalledTimes(1);
  });

  it('deve buscar um usuário pelo ID', async () => {
    prismaMock.user.findUnique.mockResolvedValue({
      id: 1,
      name: 'Luan',
    });

    const user = await service.findOne(1);

    expect(user.name).toBe('Luan');

    expect(prismaMock.user.findUnique).toHaveBeenCalledWith({
      where: {
        id: 1,
      },
    });
  });

  it('deve atualizar um usuário', async () => {
    prismaMock.user.update.mockResolvedValue({
      id: 1,
      name: 'Luan Cruz',
    });

    const user = await service.update(1, 'Luan Cruz');

    expect(user.name).toBe('Luan Cruz');

    expect(prismaMock.user.update).toHaveBeenCalledWith({
      where: {
        id: 1,
      },
      data: {
        name: 'Luan Cruz',
      },
    });

    expect(prismaMock.user.findUnique).not.toHaveBeenCalled();
  });

  it('deve excluir um usuário', async () => {
    const user = {
      id: 1,
      name: 'Luan',
    };

    prismaMock.user.delete.mockResolvedValue(user);

    const result = await service.remove(1);

    expect(result).toEqual(user);

    expect(prismaMock.user.delete).toHaveBeenCalledWith({
      where: {
        id: 1,
      },
    });

    expect(prismaMock.user.findUnique).not.toHaveBeenCalled();
  });

  it('deve lançar uma exceção quando o usuário não existir', async () => {
    prismaMock.user.findUnique.mockResolvedValue(null);

    await expect(service.findOne(999)).rejects.toThrow(NotFoundException);
  });

  it('deve tratar P2025 ao atualizar um usuário inexistente', async () => {
    const error = new Prisma.PrismaClientKnownRequestError(
      'Registro não encontrado',
      {
        code: 'P2025',
        clientVersion: '7.10.1',
      },
    );

    prismaMock.user.update.mockRejectedValue(error);

    await expect(service.update(999, 'Pedro')).rejects.toThrow(
      NotFoundException,
    );
  });

  it('deve tratar P2025 ao excluir um usuário inexistente', async () => {
    const error = new Prisma.PrismaClientKnownRequestError(
      'Registro não encontrado',
      {
        code: 'P2025',
        clientVersion: '7.10.1',
      },
    );

    prismaMock.user.delete.mockRejectedValue(error);

    await expect(service.remove(999)).rejects.toThrow(NotFoundException);
  });

  it('deve propagar erros inesperados durante a atualização', async () => {
    const error = new Error('Falha de conexão com o banco');

    prismaMock.user.update.mockRejectedValue(error);

    await expect(service.update(1, 'Pedro')).rejects.toBe(error);
  });

  it('deve propagar erros inesperados durante a exclusão', async () => {
    const error = new Error('Falha de conexão com o banco');

    prismaMock.user.delete.mockRejectedValue(error);

    await expect(service.remove(1)).rejects.toBe(error);
  });

  it('deve propagar outros erros conhecidos do Prisma na atualização', async () => {
    const error = new Prisma.PrismaClientKnownRequestError(
      'Violação de restrição de unicidade',
      {
        code: 'P2002',
        clientVersion: '7.10.1',
      },
    );

    prismaMock.user.update.mockRejectedValue(error);

    await expect(service.update(1, 'Pedro')).rejects.toBe(error);
  });

  it('deve propagar outros erros conhecidos do Prisma na exclusão', async () => {
    const error = new Prisma.PrismaClientKnownRequestError(
      'Violação de chave estrangeira',
      {
        code: 'P2003',
        clientVersion: '7.10.1',
      },
    );

    prismaMock.user.delete.mockRejectedValue(error);

    await expect(service.remove(1)).rejects.toBe(error);
  });

  it('deve retornar o total de usuários', async () => {
    prismaMock.user.count.mockResolvedValue(2);

    const result = await service.count();

    expect(result).toEqual({ total: 2 });
    expect(prismaMock.user.count).toHaveBeenCalledTimes(1);
  });
});
