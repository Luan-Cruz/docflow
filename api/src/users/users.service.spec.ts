import { Test, TestingModule } from '@nestjs/testing';
import { UsersService } from './users.service';
import { NotFoundException } from '@nestjs/common';

describe('UsersService', () => {
  let service: UsersService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [UsersService],
    }).compile();

    service = module.get<UsersService>(UsersService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  it('deve cadastrar um novo usuário', () => {
    const user = service.create('Pedro');

    expect(user.id).toBe(3);
    expect(user.name).toBe('Pedro');
  });

  it('deve armazenar o usuário cadastrado', () => {
    service.create('Pedro');

    expect(service.findAll()).toHaveLength(3);
  });
  it('deve buscar um usuário pelo ID', () => {
    const user = service.findOne(1);

    expect(user.name).toBe('Luan');
  });

  it('deve atualizar um usuário', () => {
    service.update(1, 'Luan Cruz');

    expect(service.findOne(1).name).toBe('Luan Cruz');
  });
  it('deve excluir um usuário', () => {
    service.remove(1);

    expect(service.findAll()).toHaveLength(1);
  });
  it('deve lançar uma exceção quando o usuário não existir', () => {
    expect(() => service.findOne(999)).toThrow(NotFoundException);
  });

  it('não deve repetir IDs após uma exclusão', () => {
    service.remove(1);

    const user = service.create('Pedro');

    expect(user.id).toBe(3);
  });

  it('deve retornar o total de usuários', () => {
    expect(service.count()).toEqual({ total: 2 });
  });
});
