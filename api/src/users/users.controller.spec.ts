import { Test, TestingModule } from '@nestjs/testing';
import { UsersController } from './users.controller';
import { UsersService } from './users.service';

describe('UsersController', () => {
  let controller: UsersController;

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
    }).compile();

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
    const user = { id: 3, name: 'Pedro' };

    usersServiceMock.create.mockResolvedValue(user);

    const result = await controller.create({
      name: 'Pedro',
    });

    expect(result).toEqual(user);
    expect(usersServiceMock.create).toHaveBeenCalledWith('Pedro');
  });

  it('deve atualizar um usuário', async () => {
    const user = { id: 1, name: 'Luan Cruz' };

    usersServiceMock.update.mockResolvedValue(user);

    const result = await controller.update(1, {
      name: 'Luan Cruz',
    });

    expect(result).toEqual(user);

    expect(usersServiceMock.update).toHaveBeenCalledWith(1, 'Luan Cruz');
  });

  it('deve excluir um usuário', async () => {
    const user = { id: 1, name: 'Luan' };

    usersServiceMock.remove.mockResolvedValue(user);

    const result = await controller.remove(1);

    expect(result).toEqual(user);
    expect(usersServiceMock.remove).toHaveBeenCalledWith(1);
  });
});
