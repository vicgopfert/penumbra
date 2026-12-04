import { Logger } from '@nestjs/common';
import { FakeIgdbServer } from '../../../test/support/fake-igdb-server';
import { STEAM_ITEMS_PER_REQUEST, SteamStoreClient, SteamStoreError } from './steam-store.client';

const fast = { rateLimit: { requestsPerWindow: 100, windowMs: 1000, maxConcurrent: 1 } };

describe('SteamStoreClient', () => {
  let server: FakeIgdbServer;
  let apiUrl: string;

  const client = () => new SteamStoreClient({ apiUrl, retryBaseDelayMs: 10, ...fast });
  const inputOf = (endpoint: string) =>
    JSON.parse(new URL(endpoint, 'http://x/').searchParams.get('input_json')!) as {
      ids: { appid: number }[];
      data_request: {
        include_tag_count: number;
        include_reviews?: boolean;
        include_release?: boolean;
      };
    };

  beforeAll(() => {
    jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
  });

  beforeEach(async () => {
    server = new FakeIgdbServer();
    apiUrl = (await server.start()).apiUrl.replace(/\/v4$/, '');
  });

  afterEach(() => server.stop());

  it('lê os nomes das etiquetas no idioma pedido, sem espaços nas pontas', async () => {
    server.replyOnce({
      status: 200,
      body: {
        response: {
          tags: [
            { tagid: 1716, name: 'Roguelike' },
            { tagid: 4085, name: '2D ' },
          ],
        },
      },
    });

    const names = await client().tagNames('brazilian');

    expect([...names]).toEqual([
      [1716, 'Roguelike'],
      [4085, '2D'],
    ]);
    expect(server.requests[0]!.endpoint).toContain(
      'IStoreService/GetTagList/v1/?language=brazilian',
    );
  });

  it('pede as etiquetas em lotes, com até 20 por jogo, e deixa de fora o que a loja não achou', async () => {
    const appids = Array.from({ length: STEAM_ITEMS_PER_REQUEST + 2 }, (_, i) => 1000 + i);
    server.respond = ({ endpoint }) => ({
      status: 200,
      body: {
        response: {
          store_items: inputOf(endpoint).ids.map(({ appid }) =>
            appid === 1001
              ? { success: 2 }
              : appid === 1002
                ? { appid, success: 1, tags: [] }
                : { appid, success: 1, tags: [{ tagid: 1716, weight: appid }] },
          ),
        },
      },
    });

    const tags = await client().tagsOf(appids);

    expect(server.requests).toHaveLength(2);
    expect(inputOf(server.requests[0]!.endpoint).ids).toHaveLength(STEAM_ITEMS_PER_REQUEST);
    expect(inputOf(server.requests[0]!.endpoint).data_request.include_tag_count).toBe(20);
    expect(tags.size).toBe(appids.length - 2);
    expect(tags.get(1000)).toEqual([{ tagid: 1716, weight: 1000 }]);
    expect(tags.has(1001)).toBe(false);
    expect(tags.has(1002)).toBe(false);
  });

  it('traz o resumo das análises no mesmo lote, só com análises e no formato esperado', async () => {
    const summary = (review_count: unknown, percent_positive: unknown) => ({
      summary_filtered: { review_count, percent_positive },
    });
    server.respond = () => ({
      status: 200,
      body: {
        response: {
          store_items: [
            { appid: 1, success: 1, reviews: summary(230, 87) },
            { appid: 2, success: 1, reviews: summary(0, 0) },
            { appid: 3, success: 1, reviews: summary(15, 140) },
            { appid: 4, success: 1, reviews: {} },
            { appid: 5, success: 1 },
            { appid: 6, success: 2, reviews: summary(10, 50) },
          ],
        },
      },
    });

    const { tags, reviews } = await client().itemsOf([1, 2, 3, 4, 5, 6]);

    expect(inputOf(server.requests[0]!.endpoint).data_request).toEqual({
      include_tag_count: 20,
      include_reviews: true,
      include_release: true,
    });
    expect([...reviews]).toEqual([[1, { total: 230, percentPositive: 87 }]]);
    expect(tags.size).toBe(0);
  });

  it('lê o acesso antecipado aberto, que não conta quando a loja ainda diz "em breve"', async () => {
    server.respond = () => ({
      status: 200,
      body: {
        response: {
          store_items: [
            { appid: 1, success: 1, is_early_access: true, release: { is_early_access: true } },
            { appid: 2, success: 1, release: { is_early_access: true, is_coming_soon: true } },
            { appid: 3, success: 1, release: { is_coming_soon: true } },
            { appid: 4, success: 1 },
            { appid: 5, success: 1, is_early_access: 'sim', release: 'x' },
            { appid: 6, success: 2, is_early_access: true },
          ],
        },
      },
    });

    const { earlyAccess } = await client().itemsOf([1, 2, 3, 4, 5, 6]);

    expect([...earlyAccess]).toEqual([
      [1, true],
      [2, false],
      [3, false],
      [4, false],
      [5, false],
    ]);
  });

  it('tenta de novo depois de 429 ou 5xx, e desiste sem repetir num 4xx', async () => {
    server.replyOnce(
      { status: 429 },
      { status: 503 },
      { status: 200, body: { response: { tags: [] } } },
    );
    await expect(client().tagNames('english')).resolves.toEqual(new Map());
    expect(server.requests).toHaveLength(3);

    server.replyOnce({ status: 403 });
    await expect(client().tagNames('english')).rejects.toThrow(SteamStoreError);
    expect(server.requests).toHaveLength(4);
  });

  it('desiste depois do número máximo de tentativas', async () => {
    server.respond = () => ({ status: 500 });

    await expect(
      new SteamStoreClient({ apiUrl, retryBaseDelayMs: 1, maxAttempts: 2, ...fast }).tagNames(
        'english',
      ),
    ).rejects.toThrow('HTTP 500 após 2 tentativas');
  });
});
