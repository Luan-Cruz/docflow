import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import request from 'supertest';
import { App } from 'supertest/types';
import { AppModule } from './../src/app.module';

describe('AppController (e2e)', () => {
  let app: INestApplication<App>;

  beforeEach(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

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
    return request(app.getHttpServer())
      .get('/users')
      .expect(200)
      .expect([
        { id: 1, name: 'Luan' },
        { id: 2, name: 'Vinicius' },
      ]);
  });
  it('/users (POST) - deve cadastrar um usuário', () => {
    return request(app.getHttpServer())
      .post('/users')
      .send({ name: 'Pedro' })
      .expect(201)
      .expect({ id: 3, name: 'Pedro' });
  });
  it('/users (POST) - deve rejeitar um nome vazio', () => {
    return request(app.getHttpServer())
      .post('/users')
      .send({ name: '' })
      .expect(400);
  });

  it('/users (POST) - deve rejeitar propriedades extras', () => {
    return request(app.getHttpServer())
      .post('/users')
      .send({ name: 'Pedro', admin: true })
      .expect(400);
  });
  it('/users/999 (GET) - deve retornar usuário não encontrado', () => {
    return request(app.getHttpServer()).get('/users/999').expect(404);
  });
  it('/users/1 (PATCH) - deve atualizar um usuário', () => {
    return request(app.getHttpServer())
      .patch('/users/1')
      .send({ name: 'Luan Cruz' })
      .expect(200)
      .expect({ id: 1, name: 'Luan Cruz' });
  });
  it('/users/1 (DELETE) - deve excluir um usuário', () => {
    return request(app.getHttpServer())
      .delete('/users/1')
      .expect(200)
      .expect({ id: 1, name: 'Luan' });
  });

  afterEach(async () => {
    await app.close();
  });
});
