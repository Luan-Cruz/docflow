import type { Request } from 'express';
import { Test, TestingModule } from '@nestjs/testing';
import { UsersController } from './users.controller';
import { UsersService } from './users.service';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { PermissionsGuard } from '../auth/guards/permissions.guard';

describe('UsersController', () => {
  let controller: UsersController;
  const request = { user: { sub: 3 } } as Request & {
    user: { sub: number };
  };

  const usersServiceMock = {
    findAll: jest.fn(),
    count: jest.fn(),
    findOne: jest.fn(),
    create: jest.fn(),
    update: jest.fn(),
    remove: jest.fn(),
  };

  beforeEach(async () => {
    jest.resetAllMocks();

    const module: TestingModule = await Test.createTestingModule({
      controllers: [UsersController],
      providers: [
        {
          provide: UsersService,
          useValue: usersServiceMock,
        },
      ],
    })
      .overrideGuard(JwtAuthGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(PermissionsGuard)
      .useValue({ canActivate: () => true })
      .compile();

    controller = module.get<UsersController>(UsersController);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  it('deve listar todos os usuários', async () => {
    const users = [
      { id: 1, name: 'Luan' },
      { id: 2, name: 'Vinicius' },
    ];

    usersServiceMock.findAll.mockResolvedValue(users);

    const result = await controller.findAll();

    expect(result).toEqual(users);
    expect(usersServiceMock.findAll).toHaveBeenCalledTimes(1);
  });

  it('deve retornar o total de usuários', async () => {
    usersServiceMock.count.mockResolvedValue({ total: 2 });

    const result = await controller.count();

    expect(result).toEqual({ total: 2 });
    expect(usersServiceMock.count).toHaveBeenCalledTimes(1);
  });

  it('deve buscar um usuário pelo ID', async () => {
    const user = { id: 1, name: 'Luan' };

    usersServiceMock.findOne.mockResolvedValue(user);

    const result = await controller.findOne(1);

    expect(result).toEqual(user);
    expect(usersServiceMock.findOne).toHaveBeenCalledWith(1);
  });

  it('deve cadastrar um usuário', async () => {
    const createUserDto = {
      name: 'Pedro',
      email: 'pedro@example.com',
      password: 'SenhaTeste123',
    };

    const user = {
      id: 3,
      name: 'Pedro',
      email: 'pedro@example.com',
      active: false,
    };

    usersServiceMock.create.mockResolvedValue(user);

    const result = await controller.create(createUserDto);

    expect(result).toEqual(user);
    expect(result).not.toHaveProperty('password');

    expect(usersServiceMock.create).toHaveBeenCalledWith(createUserDto);
  });

  it('deve atualizar um usuário', async () => {
    const user = { id: 1, name: 'Luan Cruz' };

    usersServiceMock.update.mockResolvedValue(user);

    const result = await controller.update(1, { name: 'Luan Cruz' }, request);

    expect(result).toEqual(user);

    expect(usersServiceMock.update).toHaveBeenCalledWith(1, { name: 'Luan Cruz' }, 3);
  });

  it('deve excluir um usuário', async () => {
    const user = { id: 1, name: 'Luan' };

    usersServiceMock.remove.mockResolvedValue(user);

    const result = await controller.remove(1, request);

    expect(result).toEqual(user);
    expect(usersServiceMock.remove).toHaveBeenCalledWith(1, 3);
  });
});
