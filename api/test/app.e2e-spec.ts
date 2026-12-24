import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import request from 'supertest';
import { App } from 'supertest/types';
import { AppModule } from '../src/app.module';
import { PrismaService } from '../src/prisma/prisma.service';
import { Prisma } from '../src/generated/prisma/client';

describe('AppController (e2e)', () => {
  let app: INestApplication<App>;

  const prismaMock = {
    user: {
      findMany: jest.fn(),
      findUnique: jest.fn(),
      count: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      delete: jest.fn(),
    },
  };

  beforeEach(async () => {
    jest.resetAllMocks();

    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(PrismaService)
      .useValue(prismaMock)
      .compile();

    app = moduleFixture.createNestApplication();

    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
      }),
    );

    await app.init();
  });

  it('/ (GET)', () => {
    return request(app.getHttpServer())
      .get('/')
      .expect(200)
      .expect('Hello World!');
  });

  it('/users (GET) - deve listar os usuários', () => {
    prismaMock.user.findMany.mockResolvedValue([
      { id: 1, name: 'Luan' },
      { id: 2, name: 'Vinicius' },
    ]);

    return request(app.getHttpServer())
      .get('/users')
      .expect(200)
      .expect([
        { id: 1, name: 'Luan' },
        { id: 2, name: 'Vinicius' },
      ]);
  });

  it('/users/total (GET) - deve retornar o total', () => {
    prismaMock.user.count.mockResolvedValue(2);

    return request(app.getHttpServer())
      .get('/users/total')
      .expect(200)
      .expect({ total: 2 });
  });

  it('/users/1 (GET) - deve buscar um usuário', () => {
    prismaMock.user.findUnique.mockResolvedValue({
      id: 1,
      name: 'Luan',
    });

    return request(app.getHttpServer())
      .get('/users/1')
      .expect(200)
      .expect({ id: 1, name: 'Luan' });
  });

  it('/users (POST) - deve cadastrar um usuário', () => {
    prismaMock.user.create.mockResolvedValue({
      id: 3,
      name: 'Pedro',
    });

    return request(app.getHttpServer())
      .post('/users')
      .send({ name: 'Pedro' })
      .expect(201)
      .expect({ id: 3, name: 'Pedro' });
  });

  it('/users (POST) - deve rejeitar um nome vazio', async () => {
    await request(app.getHttpServer())
      .post('/users')
      .send({ name: '' })
      .expect(400);

    expect(prismaMock.user.create).not.toHaveBeenCalled();
  });

  it('/users (POST) - deve rejeitar propriedades extras', async () => {
    await request(app.getHttpServer())
      .post('/users')
      .send({ name: 'Pedro', admin: true })
      .expect(400);

    expect(prismaMock.user.create).not.toHaveBeenCalled();
  });

  it('/users/999 (GET) - deve retornar usuário não encontrado', () => {
    prismaMock.user.findUnique.mockResolvedValue(null);

    return request(app.getHttpServer()).get('/users/999').expect(404);
  });

  it('/users/1 (PATCH) - deve atualizar um usuário', () => {
    prismaMock.user.update.mockResolvedValue({
      id: 1,
      name: 'Luan Cruz',
    });

    return request(app.getHttpServer())
      .patch('/users/1')
      .send({ name: 'Luan Cruz' })
      .expect(200)
      .expect({ id: 1, name: 'Luan Cruz' });
  });

  it('/users/1 (DELETE) - deve excluir um usuário', () => {
    const user = { id: 1, name: 'Luan' };

    prismaMock.user.delete.mockResolvedValue(user);

    return request(app.getHttpServer())
      .delete('/users/1')
      .expect(200)
      .expect(user);
  });

  it('/users/abc (GET) - deve rejeitar um ID inválido', async () => {
    await request(app.getHttpServer()).get('/users/abc').expect(400);

    expect(prismaMock.user.findUnique).not.toHaveBeenCalled();
  });

  it('/users/999 (PATCH) - deve retornar 404 ao receber P2025', () => {
    const error = new Prisma.PrismaClientKnownRequestError(
      'Registro não encontrado',
      {
        code: 'P2025',
        clientVersion: '7.10.1',
      },
    );

    prismaMock.user.update.mockRejectedValue(error);

    return request(app.getHttpServer())
      .patch('/users/999')
      .send({ name: 'Pedro' })
      .expect(404)
      .expect({
        message: 'Usuário não encontrado',
        error: 'Not Found',
        statusCode: 404,
      });
  });

  it('/users/999 (DELETE) - deve retornar 404 ao receber P2025', () => {
    const error = new Prisma.PrismaClientKnownRequestError(
      'Registro não encontrado',
      {
        code: 'P2025',
        clientVersion: '7.10.1',
      },
    );

    prismaMock.user.delete.mockRejectedValue(error);

    return request(app.getHttpServer())
      .delete('/users/999')
      .expect(404)
      .expect({
        message: 'Usuário não encontrado',
        error: 'Not Found',
        statusCode: 404,
      });
  });

  it('/users/1 (PATCH) - deve retornar 500 em caso de falha inesperada', () => {
    prismaMock.user.update.mockRejectedValue(
      new Error('Falha de conexão com o banco'),
    );

    return request(app.getHttpServer())
      .patch('/users/1')
      .send({ name: 'Pedro' })
      .expect(500)
      .expect({
        statusCode: 500,
        message: 'Internal server error',
      });
  });

  it('/users/1 (DELETE) - deve retornar 500 em caso de falha inesperada', () => {
    prismaMock.user.delete.mockRejectedValue(
      new Error('Falha de conexão com o banco'),
    );

    return request(app.getHttpServer()).delete('/users/1').expect(500).expect({
      statusCode: 500,
      message: 'Internal server error',
    });
  });

  afterEach(async () => {
    await app.close();
  });
});
