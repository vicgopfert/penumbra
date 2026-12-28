import { type INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import type { App } from 'supertest/types';
import { AppModule } from '../src/app.module';
import { configureApp } from '../src/configure-app';
import { PrismaService } from '../src/prisma/prisma.service';
import { ContentIndexRepository } from '../src/modules/recommendation/content-index.repository';
import { ContentIndexService } from '../src/modules/recommendation/content-index.service';

describe('GET /api/health e /api/health/details', () => {
  async function start(override?: Partial<ContentIndexRepository>) {
    const builder = Test.createTestingModule({ imports: [AppModule] });
    if (override) builder.overrideProvider(ContentIndexRepository).useValue(override);
    const app: INestApplication<App> = (await builder.compile()).createNestApplication();
    configureApp(app);
    await app.init();
    await app.get(ContentIndexService).settled();
    return app;
  }

  // A rota do health check do Render não consulta o banco, para o Neon poder suspender (B-149).
  it('responde que a API está no ar sem consultar o banco', async () => {
    const app = await start();
    try {
      const prisma = app.get(PrismaService);
      const query = jest.spyOn(prisma, '$queryRaw');
      const res = await request(app.getHttpServer()).get('/api/health').expect(200);

      expect(res.body).toEqual({ status: 'ok' });
      expect(query).not.toHaveBeenCalled();
    } finally {
      await app.close();
    }
  });

  it('nos detalhes, responde que a API, o banco e o índice estão no ar', async () => {
    const app = await start();
    try {
      const res = await request(app.getHttpServer()).get('/api/health/details').expect(200);

      expect(res.body).toMatchObject({
        status: 'ok',
        database: 'up',
        contentIndex: { status: 'ready' },
      });
    } finally {
      await app.close();
    }
  });

  // O Render só tira do ar uma instância que responde fora de 2xx e 3xx.
  it('com o índice em falha, os detalhes continuam respondendo 200, em degraded', async () => {
    const app = await start({ loadRows: () => Promise.reject(new Error('falha simulada')) });
    try {
      const res = await request(app.getHttpServer()).get('/api/health/details').expect(200);

      expect(res.body).toEqual({
        status: 'degraded',
        database: 'up',
        contentIndex: { status: 'failed' },
      });
    } finally {
      await app.close();
    }
  });
});
