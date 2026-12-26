import { Test, TestingModule } from '@nestjs/testing';
import { UsersService } from './users.service';
import {
  NotFoundException,
  ConflictException,
  BadRequestException,
  ForbiddenException,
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
  };

  const createUserDto = {
    name: 'Pedro',
    email: 'pedro@example.com',
    password: 'SenhaTeste123',
  };

  const passwordMatcher: unknown = expect.any(String);

  const actorId = 3;
  const currentUser = {
    active: true,
    profileId: 1,
    email: 'luan@example.com',
    password: 'hash-simulado',
    profile: { name: 'Administrador', permissions: [{ id: 1 }] },
  };

  const prismaMock = {
    $transaction: jest.fn(),
    profile: { findUnique: jest.fn() },
    sector: { findMany: jest.fn() },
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
    prismaMock.user.findUnique.mockResolvedValue(currentUser);
    prismaMock.$transaction.mockImplementation(
      (operation: (tx: typeof prismaMock) => Promise<unknown>) =>
        operation(prismaMock),
    );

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

    const user = await service.update(1, { name: 'Luan Cruz' }, actorId);

    expect(user.name).toBe('Luan Cruz');

    expect(prismaMock.user.update).toHaveBeenCalledWith({
      where: { id: 1 },
      data: { name: 'Luan Cruz', email: undefined, active: undefined, profileId: undefined },
      select: userSelect,
    });

    expect(prismaMock.user.findUnique).toHaveBeenCalledTimes(1);
  });

  it('deve excluir um usuário', async () => {
    const user = {
      id: 1,
      name: 'Luan',
    };

    prismaMock.user.delete.mockResolvedValue(user);

    const result = await service.remove(1, actorId);

    expect(result).toEqual(user);

    expect(prismaMock.user.delete).toHaveBeenCalledWith({
      where: { id: 1 },
      select: userSelect,
    });

    expect(prismaMock.user.findUnique).toHaveBeenCalledTimes(1);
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

    await expect(service.update(999, { name: 'Pedro' }, actorId)).rejects.toThrow(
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

    await expect(service.remove(999, actorId)).rejects.toThrow(NotFoundException);
  });

  it('deve propagar erros inesperados durante a atualização', async () => {
    const error = new Error('Falha de conexão com o banco');

    prismaMock.user.update.mockRejectedValue(error);

    await expect(service.update(1, { name: 'Pedro' }, actorId)).rejects.toBe(error);
  });

  it('deve propagar erros inesperados durante a exclusão', async () => {
    const error = new Error('Falha de conexão com o banco');

    prismaMock.user.delete.mockRejectedValue(error);

    await expect(service.remove(1, actorId)).rejects.toBe(error);
  });

  it('deve tratar P2002 durante a atualização', async () => {
    const error = new Prisma.PrismaClientKnownRequestError(
      'Violação de restrição de unicidade',
      {
        code: 'P2002',
        clientVersion: '7.10.1',
      },
    );

    prismaMock.user.update.mockRejectedValue(error);

    await expect(service.update(1, { name: 'Pedro' }, actorId)).rejects.toThrow(ConflictException);
  });

  it('deve tratar P2003 durante a exclusão', async () => {
    const error = new Prisma.PrismaClientKnownRequestError(
      'Violação de chave estrangeira',
      {
        code: 'P2003',
        clientVersion: '7.10.1',
      },
    );

    prismaMock.user.delete.mockRejectedValue(error);

    await expect(service.remove(1, actorId)).rejects.toThrow(BadRequestException);
  });

  it('deve retornar o total de usuários', async () => {
    prismaMock.user.count.mockResolvedValue(2);

    const result = await service.count();

    expect(result).toEqual({ total: 2 });
    expect(prismaMock.user.count).toHaveBeenCalledTimes(1);
  });

  it('deve impedir que o usuário exclua a própria conta', async () => {
    await expect(service.remove(actorId, actorId)).rejects.toThrow(ForbiddenException);
    expect(prismaMock.user.delete).not.toHaveBeenCalled();
  });

  it('deve impedir que o usuário altere os próprios setores, perfil ou status para inativo', async () => {
    for (const dto of [{ sectorIds: [2] }, { profileId: 2 }, { active: false }]) {
      await expect(service.update(actorId, dto, actorId)).rejects.toThrow(ForbiddenException);
    }
    expect(prismaMock.user.update).not.toHaveBeenCalled();
  });

  it('deve bloquear alteração de acessos sem permissão', async () => {
    prismaMock.user.findUnique.mockResolvedValue({
      ...currentUser, profile: { permissions: [] },
    });
    await expect(service.update(1, { active: false }, actorId)).rejects.toThrow(ForbiddenException);
    await expect(service.remove(1, actorId)).rejects.toThrow(ForbiddenException);
    expect(prismaMock.user.update).not.toHaveBeenCalled();
    expect(prismaMock.user.delete).not.toHaveBeenCalled();
  });

  it('deve bloquear vínculo de setor por perfil diferente de Administrador', async () => {
    prismaMock.user.findUnique.mockResolvedValue({
      ...currentUser, profile: { name: 'Operador', permissions: [{ id: 1 }] },
    });
    await expect(service.update(1, { sectorIds: [2] }, actorId)).rejects.toThrow(ForbiddenException);
    expect(prismaMock.user.update).not.toHaveBeenCalled();
  });

  it('deve atualizar os vínculos de setores em uma transação', async () => {
    prismaMock.sector.findMany.mockResolvedValue([{ id: 2 }, { id: 3 }]);
    prismaMock.user.update.mockResolvedValue({ id: 1 });
    await service.update(1, { sectorIds: [2, 3] }, actorId);
    expect(prismaMock.sector.findMany).toHaveBeenCalledWith({
      where: { id: { in: [2, 3] }, active: true },
      select: { id: true },
    });
    expect(prismaMock.user.update).toHaveBeenCalledWith({
      where: { id: 1 },
      data: {
        name: undefined, email: undefined, active: undefined, profileId: undefined,
        sectors: {
          deleteMany: {},
          create: [{ sector: { connect: { id: 2 } } }, { sector: { connect: { id: 3 } } }],
        },
      },
      select: userSelect,
    });
    expect(prismaMock.$transaction).toHaveBeenCalledTimes(1);
  });

  it('deve rejeitar setor inexistente ou inativo', async () => {
    prismaMock.sector.findMany.mockResolvedValue([]);
    await expect(service.update(1, { sectorIds: [2] }, actorId)).rejects.toThrow(BadRequestException);
    expect(prismaMock.user.update).not.toHaveBeenCalled();
  });

  it('deve rejeitar ativação sem perfil ou senha', async () => {
    prismaMock.user.findUnique
      .mockResolvedValueOnce(currentUser)
      .mockResolvedValueOnce({ ...currentUser, active: false, profileId: null, password: null });
    await expect(service.update(1, { active: true }, actorId)).rejects.toThrow(BadRequestException);
    expect(prismaMock.user.update).not.toHaveBeenCalled();
  });

  it('deve rejeitar atualização de usuário que não existe antes de gravar', async () => {
    prismaMock.user.findUnique.mockResolvedValue(null);
    await expect(service.update(999, { name: 'Pedro' }, actorId)).rejects.toThrow(NotFoundException);
    expect(prismaMock.user.update).not.toHaveBeenCalled();
  });
});
