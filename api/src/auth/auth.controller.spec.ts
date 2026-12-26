import { Test, TestingModule } from '@nestjs/testing';
import { UnauthorizedException } from '@nestjs/common';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';

describe('AuthController', () => {
  let controller: AuthController;

  const authServiceMock = {
    login: jest.fn(),
  };

  const loginDto = {
    email: 'luan@example.com',
    password: 'SenhaTeste123',
  };

  beforeEach(async () => {
    jest.resetAllMocks();

    const module: TestingModule = await Test.createTestingModule({
      controllers: [AuthController],
      providers: [
        {
          provide: AuthService,
          useValue: authServiceMock,
        },
      ],
    }).compile();

    controller = module.get<AuthController>(AuthController);
  });

  it('deve definir o controller', () => {
    expect(controller).toBeDefined();
  });

  it('deve realizar o login com sucesso', async () => {
    const response = {
      access_token: 'token-de-teste',
      user: {
        id: 3,
        name: 'Luan',
        email: loginDto.email,
      },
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
});
