import { Test } from '@nestjs/testing';
import { SectorsController } from './sectors.controller';
import { SectorsService } from './sectors.service';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { PermissionsGuard } from '../auth/guards/permissions.guard';

describe('SectorsController', () => {
  let controller: SectorsController;
  const mock = {
    findAll: jest.fn(),
    findOne: jest.fn(),
    create: jest.fn(),
    update: jest.fn(),
    remove: jest.fn(),
  };

  beforeEach(async () => {
    jest.resetAllMocks();
    const module = await Test.createTestingModule({
      controllers: [SectorsController],
      providers: [{ provide: SectorsService, useValue: mock }],
    })
      .overrideGuard(JwtAuthGuard).useValue({ canActivate: () => true })
      .overrideGuard(PermissionsGuard).useValue({ canActivate: () => true })
      .compile();

    controller = module.get(SectorsController);
  });

  it('deve definir o controller', () => {
    expect(controller).toBeDefined();
  });

  it('deve listar setores', async () => {
    const result = [{ id: 2, name: 'Financeiro' }];
    mock.findAll.mockResolvedValue(result);
    await expect(controller.findAll()).resolves.toEqual(result);
    expect(mock.findAll).toHaveBeenCalledTimes(1);
  });

  it('deve buscar setor pelo ID', async () => {
    const result = { id: 2, name: 'Financeiro' };
    mock.findOne.mockResolvedValue(result);
    await expect(controller.findOne(2)).resolves.toEqual(result);
    expect(mock.findOne).toHaveBeenCalledWith(2);
  });

  it('deve cadastrar setor', async () => {
    const dto = { name: 'Financeiro' };
    const result = { id: 2, ...dto };
    mock.create.mockResolvedValue(result);
    await expect(controller.create(dto)).resolves.toEqual(result);
    expect(mock.create).toHaveBeenCalledWith(dto);
  });

  it('deve atualizar setor', async () => {
    const dto = { active: false };
    const result = { id: 2, ...dto };
    mock.update.mockResolvedValue(result);
    await expect(controller.update(2, dto)).resolves.toEqual(result);
    expect(mock.update).toHaveBeenCalledWith(2, dto);
  });

  it('deve excluir setor', async () => {
    mock.remove.mockResolvedValue({ message: 'Setor excluído com sucesso.' });
    await expect(controller.remove(2)).resolves.toEqual({ message: 'Setor excluído com sucesso.' });
    expect(mock.remove).toHaveBeenCalledWith(2);
  });
});
