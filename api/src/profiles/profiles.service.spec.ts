import { Test } from '@nestjs/testing';
import { BadRequestException, ForbiddenException, ConflictException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { ProfilesService } from './profiles.service';
import { SaveProfileDto } from './dto/save-profile.dto';

describe('ProfilesService', () => {
  let service: ProfilesService;
  const dto: SaveProfileDto = {
    name: 'Financeiro',
    permissions: [{ screenId: 1, canView: true, canCreate: false, canEdit: true, canDelete: false }],
  };

  const prismaMock = {
    $transaction: jest.fn(),
    screen: { count: jest.fn(), findMany: jest.fn() },
    profile: { create: jest.fn(), findMany: jest.fn(), findUnique: jest.fn(), update: jest.fn(), delete: jest.fn() },
    profilePermission: { deleteMany: jest.fn() },
  };

  beforeEach(async () => {
    jest.resetAllMocks();
    prismaMock.$transaction.mockImplementation(
      (operation: (tx: typeof prismaMock) => Promise<unknown>) => operation(prismaMock),
    );
    prismaMock.screen.count.mockResolvedValue(1);
    prismaMock.profile.findUnique.mockResolvedValue({ id: 2, name: 'Financeiro', _count: { users: 0 } });
    const module = await Test.createTestingModule({
      providers: [ProfilesService, { provide: PrismaService, useValue: prismaMock }],
    }).compile();
    service = module.get(ProfilesService);
  });

  it('deve cadastrar perfil com permissões', async () => {
    const result = { id: 2, name: dto.name };
    prismaMock.profile.create.mockResolvedValue(result);
    await expect(service.create(dto)).resolves.toEqual(result);
    expect(prismaMock.profile.create).toHaveBeenCalledWith(expect.objectContaining({
      data: { name: dto.name, description: null, permissions: { create: dto.permissions } },
    }));
  });

  it('deve impedir criação de outro perfil Administrador', async () => {
    await expect(service.create({ ...dto, name: ' Administrador ' })).rejects.toThrow(ForbiddenException);
    expect(prismaMock.profile.create).not.toHaveBeenCalled();
  });

  it('deve rejeitar permissão de edição sem visualização', async () => {
    await expect(service.create({
      ...dto,
      permissions: [{ ...dto.permissions[0], canView: false }],
    })).rejects.toThrow(BadRequestException);
    expect(prismaMock.profile.create).not.toHaveBeenCalled();
  });

  it('deve rejeitar tela inexistente', async () => {
    prismaMock.screen.count.mockResolvedValue(0);
    await expect(service.create(dto)).rejects.toThrow(BadRequestException);
    expect(prismaMock.profile.create).not.toHaveBeenCalled();
  });

  it('deve substituir permissões do perfil em uma transação', async () => {
    await service.update(2, dto);
    expect(prismaMock.profilePermission.deleteMany).toHaveBeenCalledWith({ where: { profileId: 2 } });
    expect(prismaMock.profile.update).toHaveBeenCalledWith(expect.objectContaining({
      where: { id: 2 },
      data: { name: dto.name, description: null, permissions: { create: dto.permissions } },
    }));
  });

  it('deve proteger perfil Administrador contra alteração e exclusão', async () => {
    prismaMock.profile.findUnique.mockResolvedValue({ id: 1, name: 'Administrador', _count: { users: 1 } });
    await expect(service.update(1, dto)).rejects.toThrow(ForbiddenException);
    await expect(service.remove(1)).rejects.toThrow(ForbiddenException);
    expect(prismaMock.profilePermission.deleteMany).not.toHaveBeenCalled();
    expect(prismaMock.profile.delete).not.toHaveBeenCalled();
  });

  it('deve impedir exclusão de perfil vinculado a usuários', async () => {
    prismaMock.profile.findUnique.mockResolvedValue({ id: 2, name: 'Financeiro', _count: { users: 1 } });
    await expect(service.remove(2)).rejects.toThrow(ConflictException);
    expect(prismaMock.profile.delete).not.toHaveBeenCalled();
  });

  it('deve excluir perfil sem vínculos', async () => {
    await expect(service.remove(2)).resolves.toEqual({ message: 'Perfil excluído com sucesso' });
    expect(prismaMock.profile.delete).toHaveBeenCalledWith({ where: { id: 2 } });
  });
});
