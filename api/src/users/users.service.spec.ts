import { Test, TestingModule } from '@nestjs/testing';
import { UsersService } from './users.service';
import {
  NotFoundException,
  ConflictException,
  BadRequestException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { Prisma } from '../generated/prisma/client';
import * as bcrypt from 'bcrypt';

describe('UsersService', () => {
  let service: UsersService;

  const userSelect = {
    id: true,
    name: true,
    email: true,
    active: true,
    createdAt: true,
    updatedAt: true,
  };

  const createUserDto = {
    name: 'Pedro',
    email: 'pedro@example.com',
    password: 'SenhaTeste123',
  };

  const passwordMatcher: unknown = expect.any(String);

  const prismaMock = {
    user: {
      findMany: jest.fn(),
      findUnique: jest.fn(),
      count: jest.fn(),
      create: jest.fn<Promise<unknown>, [Prisma.UserCreateArgs]>(),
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

  it('deve cadastrar um novo usuário com senha protegida', async () => {
    prismaMock.user.create.mockResolvedValue({
      id: 3,
      name: 'Pedro',
      email: 'pedro@example.com',
      active: false,
    });

    const user = await service.create(createUserDto);

    expect(user.id).toBe(3);
    expect(user.name).toBe('Pedro');
    expect(user.active).toBe(false);
    expect(user).not.toHaveProperty('password');

    expect(prismaMock.user.create).toHaveBeenCalledWith({
      data: {
        name: 'Pedro',
        email: 'pedro@example.com',
        password: passwordMatcher,
        active: false,
      },
      select: userSelect,
    });

    const savedPassword =
      prismaMock.user.create.mock.calls[0]?.[0].data.password;

    expect(typeof savedPassword).toBe('string');

    if (typeof savedPassword !== 'string') {
      throw new Error('Hash da senha não foi gerado corretamente');
    }

    expect(savedPassword).not.toBe(createUserDto.password);

    expect(await bcrypt.compare(createUserDto.password, savedPassword)).toBe(
      true,
    );
  });

  it('deve normalizar o e-mail antes de cadastrar', async () => {
    prismaMock.user.create.mockResolvedValue({
      id: 3,
      name: 'Pedro',
      email: 'pedro@example.com',
      active: false,
    });

    await service.create({
      ...createUserDto,
      email: ' PEDRO@EXAMPLE.COM ',
    });

    expect(prismaMock.user.create).toHaveBeenCalledWith({
      data: {
        name: 'Pedro',
        email: 'pedro@example.com',
        password: passwordMatcher,
        active: false,
      },
      select: userSelect,
    });
  });

  it('deve bloquear cadastro com e-mail duplicado', async () => {
    const error = new Prisma.PrismaClientKnownRequestError('E-mail duplicado', {
      code: 'P2002',
      clientVersion: '7.10.1',
    });

    prismaMock.user.create.mockRejectedValue(error);

    await expect(service.create(createUserDto)).rejects.toThrow(
      ConflictException,
    );
  });

  it('deve bloquear senha maior que 72 bytes', async () => {
    await expect(
      service.create({
        ...createUserDto,
        password: 'a'.repeat(73),
      }),
    ).rejects.toThrow(BadRequestException);

    expect(prismaMock.user.create).not.toHaveBeenCalled();
  });

  it('deve listar todos os usuários', async () => {
    const users = [
      { id: 1, name: 'Luan' },
      { id: 2, name: 'Vinicius' },
    ];

    prismaMock.user.findMany.mockResolvedValue(users);

    const result = await service.findAll();

    expect(result).toEqual(users);

    expect(prismaMock.user.findMany).toHaveBeenCalledWith({
      select: userSelect,
    });
  });

  it('deve buscar um usuário pelo ID', async () => {
    prismaMock.user.findUnique.mockResolvedValue({
      id: 1,
      name: 'Luan',
    });

    const user = await service.findOne(1);

    expect(user.name).toBe('Luan');

    expect(prismaMock.user.findUnique).toHaveBeenCalledWith({
      where: { id: 1 },
      select: userSelect,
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
      where: { id: 1 },
      data: { name: 'Luan Cruz' },
      select: userSelect,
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
      where: { id: 1 },
      select: userSelect,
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
