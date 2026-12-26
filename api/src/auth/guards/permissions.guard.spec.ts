import {
  ExecutionContext,
  ForbiddenException,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { PermissionsGuard } from './permissions.guard';
import { PrismaService } from '../../prisma/prisma.service';

describe('PermissionsGuard', () => {
  let guard: PermissionsGuard;

  const reflectorMock = {
    getAllAndOverride: jest.fn(),
  };

  const prismaMock = {
    user: {
      findUnique: jest.fn(),
    },
  };

  const createContext = (user?: { sub: number }) => {
    return {
      getHandler: jest.fn(),
      getClass: jest.fn(),
      switchToHttp: () => ({
        getRequest: () => ({ user }),
      }),
    } as unknown as ExecutionContext;
  };

  beforeEach(() => {
    jest.clearAllMocks();

    guard = new PermissionsGuard(
      reflectorMock as unknown as Reflector,
      prismaMock as unknown as PrismaService,
    );

    reflectorMock.getAllAndOverride.mockReturnValue({
      screen: 'users',
      action: 'canView',
    });
  });

  it('deve permitir acesso quando o usuário possui permissão', async () => {
    prismaMock.user.findUnique.mockResolvedValue({
      id: 3,
      active: true,
      profile: {
        permissions: [
          {
            canView: true,
            screen: { key: 'users' },
          },
        ],
      },
    });

    const result = await guard.canActivate(createContext({ sub: 3 }));

    expect(result).toBe(true);
  });

  it('deve bloquear acesso quando o usuário não possui permissão', async () => {
    prismaMock.user.findUnique.mockResolvedValue({
      id: 3,
      active: true,
      profile: {
        permissions: [
          {
            canView: false,
            screen: { key: 'users' },
          },
        ],
      },
    });

    await expect(guard.canActivate(createContext({ sub: 3 }))).rejects.toThrow(
      ForbiddenException,
    );
  });

  it('deve bloquear usuário sem perfil', async () => {
    prismaMock.user.findUnique.mockResolvedValue({
      id: 3,
      active: true,
      profile: null,
    });

    await expect(guard.canActivate(createContext({ sub: 3 }))).rejects.toThrow(
      ForbiddenException,
    );
  });

  it('deve bloquear usuário inativo', async () => {
    prismaMock.user.findUnique.mockResolvedValue({
      id: 3,
      active: false,
      profile: null,
    });

    await expect(guard.canActivate(createContext({ sub: 3 }))).rejects.toThrow(
      UnauthorizedException,
    );
  });

  it('deve bloquear requisição sem usuário autenticado', async () => {
    await expect(guard.canActivate(createContext())).rejects.toThrow(
      UnauthorizedException,
    );
  });

  it('deve bloquear rota sem permissão configurada', async () => {
    reflectorMock.getAllAndOverride.mockReturnValue(undefined);

    await expect(guard.canActivate(createContext({ sub: 3 }))).rejects.toThrow(
      ForbiddenException,
    );
  });
});
