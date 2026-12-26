import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import request from 'supertest';
import { App } from 'supertest/types';
import { AppModule } from '../src/app.module';
import { PrismaService } from '../src/prisma/prisma.service';
import { Prisma } from '../src/generated/prisma/client';
import * as bcrypt from 'bcrypt';
import { StorageService } from '../src/storage/storage.service';

describe('DocFlow API (e2e)', () => {
  let app: INestApplication<App>;
  let accessToken: string;
  let passwordHash: string;

  const originalJwtSecret = process.env.JWT_SECRET;

  const loginDto = {
    email: 'luan@example.com',
    password: 'SenhaTeste123',
  };

  const createUserDto = {
    name: 'Pedro',
    email: 'pedro@example.com',
    password: 'SenhaTeste123',
  };

  const storageMock = {
    upload: jest.fn(),
    createSignedUrl: jest.fn(),
    remove: jest.fn(),
  };

  const prismaMock = {
    $transaction: jest.fn(),
    sector: {
      findFirst: jest.fn(),
      findMany: jest.fn(),
    },
    document: {
      findMany: jest.fn(),
      findFirst: jest.fn(),
      findUnique: jest.fn(),
      findUniqueOrThrow: jest.fn(),
      create: jest.fn(),
      updateMany: jest.fn(),
    },
    documentMovement: {
      findFirst: jest.fn(),
      create: jest.fn(),
    },
    user: {
      findMany: jest.fn(),
      findUnique: jest.fn(),
      count: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      delete: jest.fn(),
    },
  };

  function createAdmin() {
    return {
      id: 3,
      name: 'Luan',
      email: loginDto.email,
      password: passwordHash,
      active: true,
      profileId: 1,
      profile: {
        id: 1,
        name: 'Administrador',
        permissions: [
          {
            canView: true,
            canCreate: true,
            canEdit: true,
            canDelete: true,
            screen: {
              key: 'users',
            },
          },
          ...['user_access', 'documents', 'sectors', 'profiles'].map((key) => ({
            canView: true,
            canCreate: true,
            canEdit: true,
            canDelete: false,
            screen: { key },
          })),
        ],
      },
    };
  }

  beforeAll(async () => {
    process.env.JWT_SECRET = 'docflow-chave-exclusiva-para-testes-e2e';

    passwordHash = await bcrypt.hash(loginDto.password, 4);
  });

  beforeEach(async () => {
    jest.resetAllMocks();

    prismaMock.user.findUnique.mockResolvedValue(createAdmin());
    prismaMock.user.count.mockResolvedValue(0);
    prismaMock.$transaction.mockImplementation(
      (operation: (tx: typeof prismaMock) => Promise<unknown>) =>
        operation(prismaMock),
    );

    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(PrismaService)
      .useValue(prismaMock)
      .overrideProvider(StorageService)
      .useValue(storageMock)
      .compile();

    app = moduleFixture.createNestApplication({ logger: false });

    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
      }),
    );

    await app.init();

    const jwtService = app.get(JwtService);

    accessToken = await jwtService.signAsync({
      sub: 3,
      email: loginDto.email,
    });
  });

  // ROTA PRINCIPAL

  it('/ (GET) - deve retornar Hello World', () => {
    return request(app.getHttpServer())
      .get('/')
      .expect(200)
      .expect('Hello World!');
  });

  // AUTENTICAÇÃO

  it('/auth/login (POST) - deve autenticar um usuário', async () => {
    const response = await request(app.getHttpServer())
      .post('/auth/login')
      .send(loginDto)
      .expect(200);

    interface LoginResponse {
      access_token: string;
      user: {
        id: number;
        name: string;
        email: string;
      };
    }

    interface JwtPayload {
      sub: number;
      email: string;
    }

    const body = response.body as LoginResponse;

    expect(typeof body.access_token).toBe('string');

    expect(body.user).toEqual({
      id: 3,
      name: 'Luan',
      email: loginDto.email,
    });

    expect(body.user).not.toHaveProperty('password');

    const jwtService = app.get(JwtService);

    const payload = await jwtService.verifyAsync<JwtPayload>(body.access_token);

    expect(payload.sub).toBe(3);

    await request(app.getHttpServer())
      .get('/users/total')
      .set('Authorization', `Bearer ${body.access_token}`)
      .expect(200);
  });

  it('/auth/login (POST) - deve rejeitar senha incorreta', () => {
    return request(app.getHttpServer())
      .post('/auth/login')
      .send({
        ...loginDto,
        password: 'SenhaIncorreta',
      })
      .expect(401);
  });

  it('/auth/login (POST) - deve rejeitar usuário inexistente', () => {
    prismaMock.user.findUnique.mockResolvedValue(null);

    return request(app.getHttpServer())
      .post('/auth/login')
      .send(loginDto)
      .expect(401);
  });

  it('/auth/login (POST) - deve rejeitar usuário inativo', () => {
    prismaMock.user.findUnique.mockResolvedValue({
      ...createAdmin(),
      active: false,
    });

    return request(app.getHttpServer())
      .post('/auth/login')
      .send(loginDto)
      .expect(401);
  });

  it('/auth/login (POST) - deve rejeitar dados incompletos', () => {
    return request(app.getHttpServer())
      .post('/auth/login')
      .send({
        email: loginDto.email,
      })
      .expect(400);
  });

  // AUTORIZAÇÃO

  it('/users (GET) - deve bloquear acesso sem token', async () => {
    await request(app.getHttpServer()).get('/users').expect(401);

    expect(prismaMock.user.findMany).not.toHaveBeenCalled();
  });

  it('/users (GET) - deve bloquear token inválido', async () => {
    await request(app.getHttpServer())
      .get('/users')
      .set('Authorization', 'Bearer token-invalido')
      .expect(401);

    expect(prismaMock.user.findMany).not.toHaveBeenCalled();
  });

  it('/users (GET) - deve bloquear token expirado', async () => {
    const jwtService = app.get(JwtService);

    const expiredToken = await jwtService.signAsync(
      {
        sub: 3,
        email: loginDto.email,
      },
      {
        expiresIn: -1,
      },
    );

    await request(app.getHttpServer())
      .get('/users')
      .set('Authorization', `Bearer ${expiredToken}`)
      .expect(401);

    expect(prismaMock.user.findMany).not.toHaveBeenCalled();
  });

  it('/users (GET) - deve bloquear usuário sem perfil', async () => {
    prismaMock.user.findUnique.mockResolvedValue({
      ...createAdmin(),
      profile: null,
    });

    await request(app.getHttpServer())
      .get('/users')
      .set('Authorization', `Bearer ${accessToken}`)
      .expect(403);

    expect(prismaMock.user.findMany).not.toHaveBeenCalled();
  });

  it('/users (GET) - deve bloquear usuário sem permissão', async () => {
    const admin = createAdmin();

    admin.profile.permissions[0].canView = false;

    prismaMock.user.findUnique.mockResolvedValue(admin);

    await request(app.getHttpServer())
      .get('/users')
      .set('Authorization', `Bearer ${accessToken}`)
      .expect(403);

    expect(prismaMock.user.findMany).not.toHaveBeenCalled();
  });

  it('/users (GET) - deve bloquear usuário desativado após login', async () => {
    prismaMock.user.findUnique.mockResolvedValue({
      ...createAdmin(),
      active: false,
    });

    await request(app.getHttpServer())
      .get('/users')
      .set('Authorization', `Bearer ${accessToken}`)
      .expect(401);

    expect(prismaMock.user.findMany).not.toHaveBeenCalled();
  });

  it('/users/1 (DELETE) - deve bloquear usuário sem permissão de exclusão', async () => {
    const admin = createAdmin();

    admin.profile.permissions[0].canDelete = false;

    prismaMock.user.findUnique.mockResolvedValue(admin);

    await request(app.getHttpServer())
      .delete('/users/1')
      .set('Authorization', `Bearer ${accessToken}`)
      .expect(403);

    expect(prismaMock.user.delete).not.toHaveBeenCalled();
  });

  // CRUD DE USUÁRIOS

  it('/users (GET) - deve listar os usuários', () => {
    const users = [
      { id: 1, name: 'Luan' },
      { id: 2, name: 'Vinicius' },
    ];

    prismaMock.user.findMany.mockResolvedValue(users);

    return request(app.getHttpServer())
      .get('/users')
      .set('Authorization', `Bearer ${accessToken}`)
      .expect(200)
      .expect(users);
  });

  it('/users/total (GET) - deve retornar o total', () => {
    prismaMock.user.count.mockResolvedValue(2);

    return request(app.getHttpServer())
      .get('/users/total')
      .set('Authorization', `Bearer ${accessToken}`)
      .expect(200)
      .expect({ total: 2 });
  });

  it('/users/1 (GET) - deve buscar um usuário', () => {
    prismaMock.user.findUnique
      .mockResolvedValueOnce(createAdmin())
      .mockResolvedValueOnce({
        id: 1,
        name: 'Luan',
      });

    return request(app.getHttpServer())
      .get('/users/1')
      .set('Authorization', `Bearer ${accessToken}`)
      .expect(200)
      .expect({ id: 1, name: 'Luan' });
  });

  it('/users (POST) - deve cadastrar um usuário', () => {
    const user = {
      id: 4,
      name: 'Pedro',
      email: createUserDto.email,
      active: false,
    };

    prismaMock.user.create.mockResolvedValue(user);

    return request(app.getHttpServer())
      .post('/users')
      .set('Authorization', `Bearer ${accessToken}`)
      .send(createUserDto)
      .expect(201)
      .expect(user);
  });

  it('/users (POST) - deve rejeitar um nome vazio', async () => {
    await request(app.getHttpServer())
      .post('/users')
      .set('Authorization', `Bearer ${accessToken}`)
      .send({
        ...createUserDto,
        name: '',
      })
      .expect(400);

    expect(prismaMock.user.create).not.toHaveBeenCalled();
  });

  it('/users (POST) - deve rejeitar propriedades extras', async () => {
    await request(app.getHttpServer())
      .post('/users')
      .set('Authorization', `Bearer ${accessToken}`)
      .send({
        ...createUserDto,
        admin: true,
      })
      .expect(400);

    expect(prismaMock.user.create).not.toHaveBeenCalled();
  });

  it('/users (POST) - deve rejeitar e-mail duplicado', () => {
    const error = new Prisma.PrismaClientKnownRequestError('E-mail duplicado', {
      code: 'P2002',
      clientVersion: '7.10.1',
    });

    prismaMock.user.create.mockRejectedValue(error);

    return request(app.getHttpServer())
      .post('/users')
      .set('Authorization', `Bearer ${accessToken}`)
      .send(createUserDto)
      .expect(409);
  });

  it('/users/999 (GET) - deve retornar usuário não encontrado', () => {
    prismaMock.user.findUnique
      .mockResolvedValueOnce(createAdmin())
      .mockResolvedValueOnce(null);

    return request(app.getHttpServer())
      .get('/users/999')
      .set('Authorization', `Bearer ${accessToken}`)
      .expect(404);
  });

  it('/users/1 (PATCH) - deve atualizar um usuário', () => {
    prismaMock.user.update.mockResolvedValue({
      id: 1,
      name: 'Luan Cruz',
    });

    return request(app.getHttpServer())
      .patch('/users/1')
      .set('Authorization', `Bearer ${accessToken}`)
      .send({ name: 'Luan Cruz' })
      .expect(200)
      .expect({ id: 1, name: 'Luan Cruz' });
  });

  it('/users/1 (DELETE) - deve excluir um usuário', () => {
    const user = {
      id: 1,
      name: 'Luan',
    };

    prismaMock.user.delete.mockResolvedValue(user);

    return request(app.getHttpServer())
      .delete('/users/1')
      .set('Authorization', `Bearer ${accessToken}`)
      .expect(200)
      .expect(user);
  });

  it('/users/abc (GET) - deve rejeitar um ID inválido', async () => {
    await request(app.getHttpServer())
      .get('/users/abc')
      .set('Authorization', `Bearer ${accessToken}`)
      .expect(400);

    expect(prismaMock.user.findUnique).toHaveBeenCalledTimes(1);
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
      .set('Authorization', `Bearer ${accessToken}`)
      .send({ name: 'Pedro' })
      .expect(404)
      .expect({
        message: 'Usuário ou referência não encontrada',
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
      .set('Authorization', `Bearer ${accessToken}`)
      .expect(404)
      .expect({
        message: 'Usuário ou referência não encontrada',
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
      .set('Authorization', `Bearer ${accessToken}`)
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

    return request(app.getHttpServer())
      .delete('/users/1')
      .set('Authorization', `Bearer ${accessToken}`)
      .expect(500)
      .expect({
        statusCode: 500,
        message: 'Internal server error',
      });
  });

  // DOCUMENTOS: integração HTTP com guards reais e banco/Storage simulados

  const pdf = Buffer.from('%PDF-1.4\nDocumento fictício de teste');
  const doc = {
    id: 1,
    title: 'Documento de teste',
    status: 'DRAFT',
    currentSectorId: 2,
    version: 0,
  };
  const accessFilter = {
    currentSector: {
      active: true,
      users: { some: { userId: 3, user: { active: true } } },
    },
  };

  it('/documents (GET) - deve rejeitar acesso sem token', async () => {
    await request(app.getHttpServer()).get('/documents').expect(401);
    expect(prismaMock.document.findMany).not.toHaveBeenCalled();
  });

  it('/documents (GET) - deve restringir a consulta ao setor do usuário', async () => {
    prismaMock.document.findMany.mockResolvedValue([doc]);
    await request(app.getHttpServer()).get('/documents')
      .set('Authorization', `Bearer ${accessToken}`).expect(200).expect([doc]);
    expect(prismaMock.document.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: accessFilter }),
    );
  });

  it('/documents (POST) - deve cadastrar PDF usando multipart', async () => {
    prismaMock.sector.findFirst.mockResolvedValue({ id: 2 });
    storageMock.upload.mockResolvedValue('teste.pdf');
    prismaMock.document.create.mockResolvedValue(doc);
    await request(app.getHttpServer()).post('/documents')
      .set('Authorization', `Bearer ${accessToken}`)
      .field('title', doc.title)
      .field('originSectorId', '2')
      .attach('file', pdf, { filename: 'teste.pdf', contentType: 'application/pdf' })
      .expect(201).expect(doc);
    expect(storageMock.upload).toHaveBeenCalledWith(pdf, 'application/pdf');
    expect(prismaMock.documentMovement.create).toHaveBeenCalledTimes(1);
  });

  it('/documents (POST) - deve impedir upload fora do setor', async () => {
    prismaMock.sector.findFirst.mockResolvedValue(null);
    await request(app.getHttpServer()).post('/documents')
      .set('Authorization', `Bearer ${accessToken}`)
      .field('title', doc.title)
      .field('originSectorId', '2')
      .attach('file', pdf, { filename: 'teste.pdf', contentType: 'application/pdf' })
      .expect(403);
    expect(storageMock.upload).not.toHaveBeenCalled();
    expect(prismaMock.document.create).not.toHaveBeenCalled();
  });

  it('/documents (POST) - deve rejeitar a falta do arquivo', async () => {
    await request(app.getHttpServer()).post('/documents')
      .set('Authorization', `Bearer ${accessToken}`)
      .field('title', doc.title)
      .field('originSectorId', '2')
      .expect(400);
    expect(storageMock.upload).not.toHaveBeenCalled();
  });

  it('/documents/1/download (GET) - deve negar link a outro setor', async () => {
    prismaMock.document.findFirst.mockResolvedValue(null);
    await request(app.getHttpServer()).get('/documents/1/download')
      .set('Authorization', `Bearer ${accessToken}`).expect(404);
    expect(prismaMock.document.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({ where: { id: 1, ...accessFilter } }),
    );
    expect(storageMock.createSignedUrl).not.toHaveBeenCalled();
  });

  it('/documents/1/download (GET) - deve gerar o link quando autorizado', async () => {
    prismaMock.document.findFirst.mockResolvedValue({ storagePath: 'teste.pdf', fileName: 'teste.pdf' });
    storageMock.createSignedUrl.mockResolvedValue('https://example.com/temporario');
    await request(app.getHttpServer()).get('/documents/1/download')
      .set('Authorization', `Bearer ${accessToken}`).expect(200)
      .expect({ url: 'https://example.com/temporario', expiresIn: 60, fileName: 'teste.pdf' });
  });

  it('/documents/1/history (GET) - deve bloquear histórico de outro setor', async () => {
    prismaMock.document.findFirst.mockResolvedValue(null);
    await request(app.getHttpServer()).get('/documents/1/history')
      .set('Authorization', `Bearer ${accessToken}`).expect(404);
    expect(prismaMock.document.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({ where: { id: 1, ...accessFilter } }),
    );
  });

  it('/documents/1/receive (POST) - deve rejeitar perfil sem edição', async () => {
    const actor = createAdmin();
    const permission = actor.profile.permissions.find(p => p.screen.key === 'documents');
    if (!permission) throw new Error('Permissão de teste ausente');
    permission.canEdit = false;
    prismaMock.user.findUnique.mockResolvedValue(actor);
    await request(app.getHttpServer()).post('/documents/1/receive')
      .set('Authorization', `Bearer ${accessToken}`).send({ version: 1 }).expect(403);
    expect(prismaMock.$transaction).not.toHaveBeenCalled();
  });

  it('/documents/1/send (POST) - deve impedir envio de documento de outro setor', async () => {
    prismaMock.document.findFirst.mockResolvedValue(null);
    await request(app.getHttpServer()).post('/documents/1/send')
      .set('Authorization', `Bearer ${accessToken}`).send({ version: 0, toSectorId: 3 }).expect(404);
    expect(prismaMock.document.updateMany).not.toHaveBeenCalled();
  });

  it('/documents/1/send (POST) - deve rejeitar versão desatualizada', async () => {
    prismaMock.document.findFirst.mockResolvedValue({ ...doc, version: 1 });
    await request(app.getHttpServer()).post('/documents/1/send')
      .set('Authorization', `Bearer ${accessToken}`).send({ version: 0, toSectorId: 3 }).expect(409);
    expect(prismaMock.document.updateMany).not.toHaveBeenCalled();
  });

  it('/documents/1/send (POST) - deve enviar e registrar o histórico', async () => {
    prismaMock.document.findFirst.mockResolvedValue(doc);
    prismaMock.sector.findFirst.mockResolvedValue({ id: 3 });
    prismaMock.document.updateMany.mockResolvedValue({ count: 1 });
    const moved = { ...doc, currentSectorId: 3, version: 1, status: 'PENDING_RECEIPT' };
    prismaMock.document.findUniqueOrThrow.mockResolvedValue(moved);
    await request(app.getHttpServer()).post('/documents/1/send')
      .set('Authorization', `Bearer ${accessToken}`).send({ version: 0, toSectorId: 3 }).expect(200).expect(moved);
    expect(prismaMock.documentMovement.create).toHaveBeenCalledWith({
      data: { documentId: 1, actorId: 3, fromSectorId: 2, toSectorId: 3, type: 'SENT', notes: null },
    });
  });

  it('/auth/me (GET) - deve retornar somente dados da sessão', async () => {
    const original = createAdmin();
    const { password: _password, profileId: _profileId, ...safe } = original;
    prismaMock.user.findUnique.mockResolvedValue(safe);
    await request(app.getHttpServer()).get('/auth/me')
      .set('Authorization', `Bearer ${accessToken}`).expect(200).expect(safe);
    expect(prismaMock.user.findUnique).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 3 },
        select: expect.not.objectContaining({ password: true }),
      }),
    );
  });

  afterEach(async () => {
    await app?.close();
  });

  afterAll(() => {
    if (originalJwtSecret === undefined) {
      delete process.env.JWT_SECRET;
    } else {
      process.env.JWT_SECRET = originalJwtSecret;
    }
  });
});
