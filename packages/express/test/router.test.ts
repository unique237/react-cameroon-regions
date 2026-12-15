import express from 'express';
import request from 'supertest';
import { cameroonRegions, openApiDocument, type CameroonRegionsOptions } from '../src';

const appWith = (options?: CameroonRegionsOptions) => {
  const app = express();
  app.use('/api', cameroonRegions(options));
  return app;
};
const app = appWith();

describe('regions', () => {
  it('lists the 10 regions with labels, sorted by name in the requested language', async () => {
    const en = await request(app).get('/api/regions').expect(200).expect('Content-Type', /json/);
    expect(en.body.data).toHaveLength(10);
    expect(en.body.data[0]).toMatchObject({ id: 'CM001', label: 'Adamawa', name: { en: 'Adamawa', fr: 'Adamaoua' } });
    expect(en.headers['content-language']).toBe('en');

    const fr = await request(app).get('/api/regions?lang=fr').expect(200);
    const labels = fr.body.data.map((r: { label: string }) => r.label);
    expect(labels).toContain('Extrême-Nord');
    expect(labels).toEqual([...labels].sort((a, b) => a.localeCompare(b, 'fr')));
    expect(fr.headers['content-language']).toBe('fr');
  });

  it('finds a region by P-code, ISO code, slug or name', async () => {
    for (const key of ['CM005', 'CM-LT', 'littoral', 'Littoral']) {
      const res = await request(app).get(`/api/regions/${encodeURIComponent(key)}`).expect(200);
      expect(res.body.data).toMatchObject({ id: 'CM005', iso: 'CM-LT', label: 'Littoral', path: [] });
    }
  });

  it('answers 404 with a JSON error for an unknown region', async () => {
    const res = await request(app).get('/api/regions/CM099').expect(404);
    expect(res.body.error).toMatchObject({ status: 404, code: 'not_found' });
    expect(res.headers['cache-control']).toBe('no-store');
    await request(app).get('/api/regions/CM099/divisions').expect(404);
  });

  it('lists the divisions and subdivisions of a region', async () => {
    const divs = await request(app).get('/api/regions/CM002/divisions').expect(200);
    expect(divs.body.data.map((d: { id: string }) => d.id)).toContain('CM002007');
    expect(divs.body.data.every((d: { regionId: string }) => d.regionId === 'CM002')).toBe(true);

    const subs = await request(app).get('/api/regions/centre/subdivisions').expect(200);
    expect(subs.body.data.length).toBeGreaterThan(50);
    expect(subs.body.data.every((s: { regionId: string }) => s.regionId === 'CM002')).toBe(true);
  });
});

describe('divisions, subdivisions, localities', () => {
  it('lists every division and subdivision', async () => {
    expect((await request(app).get('/api/divisions').expect(200)).body.data).toHaveLength(58);
    expect((await request(app).get('/api/subdivisions').expect(200)).body.data).toHaveLength(360);
  });

  it('returns a division with its path, and its subdivisions', async () => {
    const d = await request(app).get('/api/divisions/CM002007').expect(200);
    expect(d.body.data).toMatchObject({ id: 'CM002007', label: 'Mfoundi', path: ['Centre'] });
    const subs = await request(app).get('/api/divisions/CM002007/subdivisions').expect(200);
    expect(subs.body.data.map((s: { label: string }) => s.label)).toEqual([
      'Yaoundé I',
      'Yaoundé II',
      'Yaoundé III',
      'Yaoundé IV',
      'Yaoundé V',
      'Yaoundé VI',
      'Yaoundé VII',
    ]);
    await request(app).get('/api/divisions/CM002999').expect(404);
  });

  it('returns a subdivision and its localities', async () => {
    const s = await request(app).get('/api/subdivisions/CM002007001?lang=fr').expect(200);
    expect(s.body.data).toMatchObject({ id: 'CM002007001', label: 'Yaoundé I', path: ['Centre', 'Mfoundi'] });
    const locs = await request(app).get('/api/subdivisions/CM002007001/localities').expect(200);
    expect(locs.body.data.map((l: { label: string }) => l.label)).toContain('Bastos');
    await request(app).get('/api/subdivisions/CM002007999/localities').expect(404);
  });

  it('returns the localities of a rural subdivision, with their type', async () => {
    const res = await request(app).get('/api/subdivisions/CM010006002/localities').expect(200);
    expect(res.body.data.length).toBeGreaterThan(0);
    expect(res.body.data[0]).toHaveProperty('type');
  });

  it('returns a locality with its full path', async () => {
    const res = await request(app).get('/api/localities/CM002007001-001').expect(200);
    expect(res.body.data).toMatchObject({ label: 'Bastos', path: ['Centre', 'Mfoundi', 'Yaoundé I'] });
    await request(app).get('/api/localities/CM002007001-999').expect(404);
  });
});

describe('search', () => {
  it('finds units without accents, best match first', async () => {
    const res = await request(app).get('/api/search?q=yaounde%201').expect(200);
    expect(res.body.data[0]).toMatchObject({ level: 'subdivision', id: 'CM002007001', label: 'Yaoundé I', path: ['Centre', 'Mfoundi'] });
    expect(res.body.data[0].item.id).toBe('CM002007001');
  });

  it('filters by level, limit and within', async () => {
    const res = await request(app).get('/api/search?q=bastos&level=locality&within=CM002007&limit=3').expect(200);
    expect(res.body.data.length).toBeGreaterThan(0);
    expect(res.body.data.length).toBeLessThanOrEqual(3);
    expect(res.body.data.every((r: { level: string; id: string }) => r.level === 'locality' && r.id.startsWith('CM002007'))).toBe(true);
  });

  it('accepts several levels', async () => {
    const res = await request(app).get('/api/search?q=douala&level=division,subdivision').expect(200);
    expect(new Set(res.body.data.map((r: { level: string }) => r.level))).toEqual(new Set(['subdivision']));
  });

  it.each([
    ['/api/search', /q is required/],
    ['/api/search?q=%20', /q is required/],
    ['/api/search?q=a&level=city', /level/],
    ['/api/search?q=a&limit=0', /limit/],
    ['/api/search?q=a&limit=101', /limit/],
    ['/api/search?q=a&limit=abc', /limit/],
    ['/api/search?q=a&within=nowhere', /within/],
    ['/api/regions?lang=de', /lang/],
  ])('rejects %s with 400', async (url, message) => {
    const res = await request(app).get(url).expect(400);
    expect(res.body.error.code).toBe('bad_request');
    expect(res.body.error.message).toMatch(message);
  });
});

describe('caching', () => {
  it('sends an ETag and Cache-Control, and answers 304 when the ETag matches', async () => {
    const first = await request(app).get('/api/regions').expect(200);
    const etag = first.headers.etag;
    expect(etag).toMatch(/^W\/".+"$/);
    expect(first.headers['cache-control']).toBe('public, max-age=86400');

    const again = await request(app).get('/api/regions').set('If-None-Match', etag).expect(304);
    expect(again.text).toBe('');
    await request(app).get('/api/regions').set('If-None-Match', 'W/"other", ' + etag).expect(304);
  });

  it('gives each language its own ETag', async () => {
    const en = await request(app).get('/api/regions?lang=en');
    const fr = await request(app).get('/api/regions?lang=fr');
    expect(en.headers.etag).not.toBe(fr.headers.etag);
    await request(app).get('/api/regions?lang=fr').set('If-None-Match', en.headers.etag).expect(200);
  });

  it('can change or drop Cache-Control', async () => {
    const custom = await request(appWith({ cacheControl: 'public, max-age=60' })).get('/api/regions');
    expect(custom.headers['cache-control']).toBe('public, max-age=60');
    const none = await request(appWith({ cacheControl: false })).get('/api/regions');
    expect(none.headers['cache-control']).toBeUndefined();
    expect(none.headers.etag).toBeDefined();
  });
});

describe('options', () => {
  it('uses defaultLang when the request has no lang', async () => {
    const res = await request(appWith({ defaultLang: 'fr' })).get('/api/regions/CM004').expect(200);
    expect(res.body.data.label).toBe('Extrême-Nord');
  });

  it('rejects an invalid defaultLang', () => {
    expect(() => cameroonRegions({ defaultLang: 'de' as 'en' })).toThrow(TypeError);
  });

  it('adds CORS headers and answers preflight requests when cors is set', async () => {
    const open = appWith({ cors: true });
    const res = await request(open).get('/api/regions').expect(200);
    expect(res.headers['access-control-allow-origin']).toBe('*');
    expect(res.headers['access-control-expose-headers']).toContain('ETag');
    const pre = await request(open).options('/api/regions').expect(204);
    expect(pre.headers['access-control-allow-methods']).toContain('GET');

    const one = await request(appWith({ cors: 'https://example.cm' })).get('/api/regions');
    expect(one.headers['access-control-allow-origin']).toBe('https://example.cm');
    expect(one.headers.vary).toContain('Origin');

    const off = await request(app).get('/api/regions');
    expect(off.headers['access-control-allow-origin']).toBeUndefined();
  });

  it('honours maxSearchLimit', async () => {
    await request(appWith({ maxSearchLimit: 5 })).get('/api/search?q=a&limit=6').expect(400);
    await request(appWith({ maxSearchLimit: 5 })).get('/api/search?q=a&limit=5').expect(200);
  });

  it('lets unknown paths fall through to the host app', async () => {
    const host = express();
    host.use('/api', cameroonRegions());
    host.use((_req, res) => {
      res.status(404).send('host 404');
    });
    const res = await request(host).get('/api/nope').expect(404);
    expect(res.text).toBe('host 404');
  });
});

describe('meta and OpenAPI', () => {
  it('serves the dataset meta', async () => {
    const res = await request(app).get('/api/meta').expect(200);
    expect(res.body.data.counts).toMatchObject({ regions: 10, divisions: 58, subdivisions: 360 });
    expect(res.body.data.sources.map((s: { license: string }) => s.license)).toContain('CC BY-IGO 3.0');
  });

  it('serves an OpenAPI 3.1 document crediting the data sources', async () => {
    const res = await request(app).get('/api/openapi.json').expect(200);
    expect(res.body.openapi).toBe('3.1.0');
    expect(res.body.info.description).toMatch(/OCHA COD-AB/);
    expect(res.body.info.description).toMatch(/BUCREP/);
  });

  it('can turn the OpenAPI document off', async () => {
    await request(appWith({ openapi: false })).get('/api/openapi.json').expect(404);
  });

  it('documents exactly the routes the router serves', () => {
    const router = cameroonRegions() as unknown as { stack: { route?: { path: string } }[] };
    const served = router.stack
      .map((layer) => layer.route?.path)
      .filter((p): p is string => !!p)
      .map((p) => p.replace(/:(\w+)/g, '{$1}'))
      .sort();
    expect(Object.keys(openApiDocument().paths).sort()).toEqual(served);
  });

  it('resolves every $ref in the document', () => {
    const doc = openApiDocument();
    const refs = JSON.stringify(doc).match(/"#\/components\/[^"]+"/g) ?? [];
    for (const r of refs) {
      const [, , kind, name] = r.slice(1, -1).split('/');
      expect((doc.components as Record<string, Record<string, unknown>>)[kind]?.[name], r).toBeDefined();
    }
  });
});

describe('cities', () => {
  it('lists cities and returns one with its path and localities', async () => {
    const list = await request(app).get('/api/cities?lang=fr').expect(200);
    expect(list.body.data).toHaveLength(14);
    const one = await request(app).get('/api/cities/douala?lang=fr').expect(200);
    expect(one.body.data).toMatchObject({ label: 'Douala', path: ['Littoral', 'Wouri'] });
    expect(one.body.data.subdivisionIds).toHaveLength(6);
    const locs = await request(app).get('/api/cities/yaounde/localities').expect(200);
    expect(locs.body.data.some((l: { label: string }) => l.label === 'Bastos')).toBe(true);
    await request(app).get('/api/cities/paris').expect(404);
  });
});

describe('languages', () => {
  it('lists languages by scope and country, sorted in the requested language', async () => {
    const cm = await request(app).get('/api/languages?scope=cameroon&lang=fr').expect(200);
    const labels = cm.body.data.map((l: { label: string }) => l.label);
    expect(labels.length).toBeGreaterThan(280);
    expect(labels).toContain('Éwondo');
    expect(labels).toEqual([...labels].sort(new Intl.Collator('fr', { sensitivity: 'base' }).compare));
    const world = await request(app).get('/api/languages?scope=world').expect(200);
    expect(world.body.data).toHaveLength(184);
    const ng = await request(app).get('/api/languages?country=NG').expect(200);
    expect(ng.body.data.every((l: { countries: string[] }) => l.countries.includes('NG'))).toBe(true);
  });

  it('searches with q and returns one language by code or name', async () => {
    const found = await request(app).get('/api/languages?q=ghomala&limit=3').expect(200);
    expect(found.body.data[0].id).toBe('bbj');
    expect(found.body.data.length).toBeLessThanOrEqual(3);
    const sw = await request(app).get('/api/languages/sw?lang=fr').expect(200);
    expect(sw.body.data).toMatchObject({ id: 'swa', label: 'Swahili', nativeName: 'Kiswahili' });
    await request(app).get('/api/languages/Boulou').expect(200);
    await request(app).get('/api/languages/xyz').expect(404);
  });

  it('rejects bad parameters', async () => {
    await request(app).get('/api/languages?scope=europe').expect(400);
    await request(app).get('/api/languages?country=CMR').expect(400);
    await request(app).get('/api/languages?q=a&limit=0').expect(400);
  });
});
