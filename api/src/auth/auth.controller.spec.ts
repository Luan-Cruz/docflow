import { Test, TestingModule } from '@nestjs/testing';
import { UnauthorizedException } from '@nestjs/common';
import type { Request } from 'express';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { JwtAuthGuard } from './guards/jwt-auth.guard';

describe('AuthController', () => {
  let controller: AuthController;

  const authServiceMock = {
    login: jest.fn(),
    getMe: jest.fn(),
  };

  const loginDto = {
    email: 'luan@example.com',
    password: 'SenhaTeste123',
  };

  beforeEach(async () => {
    jest.resetAllMocks();

    const module: TestingModule = await Test.createTestingModule({
      controllers: [AuthController],
      providers: [{ provide: AuthService, useValue: authServiceMock }],
    })
      .overrideGuard(JwtAuthGuard)
      .useValue({ canActivate: () => true })
      .compile();

    controller = module.get<AuthController>(AuthController);
  });

  it('deve definir o controller', () => {
    expect(controller).toBeDefined();
  });

  it('deve realizar o login com sucesso', async () => {
    const response = {
      access_token: 'token-de-teste',
      user: { id: 3, name: 'Luan', email: loginDto.email },
    };
    authServiceMock.login.mockResolvedValue(response);
    const result = await controller.login(loginDto);
    expect(result).toEqual(response);
    expect(authServiceMock.login).toHaveBeenCalledWith(loginDto);
    expect(result.user).not.toHaveProperty('password');
  });

  it('deve propagar erro de credenciais inválidas', async () => {
    authServiceMock.login.mockRejectedValue(
      new UnauthorizedException('E-mail ou senha inválidos'),
    );
    await expect(controller.login(loginDto)).rejects.toThrow(
      UnauthorizedException,
    );
  });

  it('deve retornar os dados do usuário autenticado', async () => {
    const request = { user: { sub: 3 } } as Request & {
      user: { sub: number };
    };
    const response = {
      id: 3,
      name: 'Luan',
      email: loginDto.email,
      active: true,
      profile: { id: 1, name: 'Administrador', permissions: [] },
    };
    authServiceMock.getMe.mockResolvedValue(response);
    const result = await controller.me(request);
    expect(result).toEqual(response);
    expect(authServiceMock.getMe).toHaveBeenCalledWith(3);
    expect(result).not.toHaveProperty('password');
  });

  it('deve rejeitar requisição sem usuário autenticado', () => {
    expect(() => controller.me({} as Request)).toThrow(UnauthorizedException);
    expect(authServiceMock.getMe).not.toHaveBeenCalled();
  });

  it('deve rejeitar identificador não inteiro', () => {
    const request = { user: { sub: 1.5 } } as Request & {
      user: { sub: number };
    };
    expect(() => controller.me(request)).toThrow(UnauthorizedException);
    expect(authServiceMock.getMe).not.toHaveBeenCalled();
  });
});
