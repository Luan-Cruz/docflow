import { Test, TestingModule } from '@nestjs/testing';
import { UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { AuthService } from './auth.service';
import { PrismaService } from '../prisma/prisma.service';
import * as bcrypt from 'bcrypt';

describe('AuthService', () => {
  let service: AuthService;
  let passwordHash: string;
  const loginDto = { email: 'luan@example.com', password: 'SenhaTeste123' };
  const prismaMock = { user: { findUnique: jest.fn() } };
  const jwtMock = { signAsync: jest.fn() };

  beforeAll(async () => {
    passwordHash = await bcrypt.hash(loginDto.password, 4);
  });

  beforeEach(async () => {
    jest.resetAllMocks();
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AuthService,
        { provide: PrismaService, useValue: prismaMock },
        { provide: JwtService, useValue: jwtMock },
      ],
    }).compile();
    service = module.get<AuthService>(AuthService);
  });

  function createUser() {
    return {
      id: 3,
      name: 'Luan',
      email: loginDto.email,
      password: passwordHash,
      active: true,
    };
  }

  it('deve definir o serviço', () => {
    expect(service).toBeDefined();
  });

  it('deve autenticar um usuário com credenciais válidas', async () => {
    prismaMock.user.findUnique.mockResolvedValue(createUser());
    jwtMock.signAsync.mockResolvedValue('token-de-teste');
    const result = await service.login(loginDto);
    expect(result).toEqual({
      access_token: 'token-de-teste',
      user: { id: 3, name: 'Luan', email: loginDto.email },
    });
    expect(jwtMock.signAsync).toHaveBeenCalledWith({
      sub: 3,
      email: loginDto.email,
    });
    expect(result.user).not.toHaveProperty('password');
  });

  it('deve bloquear usuário inexistente', async () => {
    prismaMock.user.findUnique.mockResolvedValue(null);
    await expect(service.login(loginDto)).rejects.toThrow(
      UnauthorizedException,
    );
    expect(jwtMock.signAsync).not.toHaveBeenCalled();
  });

  it('deve bloquear usuário inativo', async () => {
    prismaMock.user.findUnique.mockResolvedValue({
      ...createUser(),
      active: false,
    });
    await expect(service.login(loginDto)).rejects.toThrow(
      UnauthorizedException,
    );
    expect(jwtMock.signAsync).not.toHaveBeenCalled();
  });

  it('deve bloquear usuário sem senha cadastrada', async () => {
    prismaMock.user.findUnique.mockResolvedValue({
      ...createUser(),
      password: null,
    });
    await expect(service.login(loginDto)).rejects.toThrow(
      UnauthorizedException,
    );
    expect(jwtMock.signAsync).not.toHaveBeenCalled();
  });

  it('deve bloquear senha incorreta', async () => {
    prismaMock.user.findUnique.mockResolvedValue(createUser());
    await expect(
      service.login({ ...loginDto, password: 'SenhaIncorreta' }),
    ).rejects.toThrow(UnauthorizedException);
    expect(jwtMock.signAsync).not.toHaveBeenCalled();
  });

  it('deve normalizar o e-mail durante o login', async () => {
    prismaMock.user.findUnique.mockResolvedValue(createUser());
    jwtMock.signAsync.mockResolvedValue('token-de-teste');
    await service.login({ ...loginDto, email: ' LUAN@EXAMPLE.COM ' });
    expect(prismaMock.user.findUnique).toHaveBeenCalledWith({
      where: { email: 'luan@example.com' },
    });
  });

  describe('getMe', () => {
    const sessionUser = {
      id: 3,
      name: 'Luan',
      email: loginDto.email,
      active: true,
      profile: {
        id: 1,
        name: 'Administrador',
        permissions: [
          {
            canView: true,
            canCreate: true,
            canEdit: true,
            canDelete: true,
            screen: { key: 'users', name: 'Usuários' },
          },
        ],
      },
    };

    it('deve retornar usuário ativo com perfil e permissões', async () => {
      prismaMock.user.findUnique.mockResolvedValue(sessionUser);
      expect(await service.getMe(3)).toEqual(sessionUser);
      expect(jwtMock.signAsync).not.toHaveBeenCalled();
    });

    it('deve consultar somente os campos seguros pelo ID', async () => {
      prismaMock.user.findUnique.mockResolvedValue(sessionUser);
      const result = await service.getMe(3);
      expect(prismaMock.user.findUnique).toHaveBeenCalledWith({
        where: { id: 3 },
        select: {
          id: true,
          name: true,
          email: true,
          active: true,
          profile: {
            select: {
              id: true,
              name: true,
              permissions: {
                select: {
                  canView: true,
                  canCreate: true,
                  canEdit: true,
                  canDelete: true,
                  screen: { select: { key: true, name: true } },
                },
              },
            },
          },
        },
      });
      expect(result).not.toHaveProperty('password');
    });

    it('deve rejeitar usuário inexistente', async () => {
      prismaMock.user.findUnique.mockResolvedValue(null);
      await expect(service.getMe(3)).rejects.toThrow(UnauthorizedException);
    });

    it('deve rejeitar usuário inativo', async () => {
      prismaMock.user.findUnique.mockResolvedValue({
        ...sessionUser,
        active: false,
      });
      await expect(service.getMe(3)).rejects.toThrow(UnauthorizedException);
    });

    it('deve retornar perfil nulo quando usuário ativo não possui perfil', async () => {
      const user = { ...sessionUser, profile: null };
      prismaMock.user.findUnique.mockResolvedValue(user);
      expect(await service.getMe(3)).toEqual(user);
    });
  });
});
