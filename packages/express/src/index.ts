/**
 * express-cameroon-regions: an Express router that serves Cameroon's administrative
 * divisions (from the `cameroon-regions` package) as a read-only, bilingual REST API.
 *
 *   import express from 'express';
 *   import { cameroonRegions } from 'express-cameroon-regions';
 *   app.use('/api/cameroon', cameroonRegions());
 *
 * Data: OCHA COD-AB Cameroon (CC BY-IGO 3.0), BUCREP RGPH 2005, and for languages Glottolog (CC BY 4.0),
 * ISO 639-3 (SIL), Unicode CLDR and Wikidata; see data/SOURCES.md.
 */
import { createHash } from 'node:crypto';
import express from 'express';
import type { NextFunction, Request, Response, Router } from 'express';
import {
  getAncestors,
  getDivision,
  getDivisions,
  getLevel,
  getCities,
  getCity,
  getLanguage,
  getLanguageLabel,
  getLanguages,
  getLocalities,
  getLocality,
  getName,
  getRegion,
  getRegions,
  getSubdivision,
  getSubdivisions,
  getSubdivisionsOfRegion,
  meta,
  search,
  searchLanguages,
  type AnyUnit,
  type Lang,
  type Language,
  type LanguageScope,
  type Level,
} from 'cameroon-regions';
import { openApiDocument } from './openapi';

export { openApiDocument, type OpenApiOptions } from './openapi';

export interface CameroonRegionsOptions {
  /** Language used when a request has no `?lang=`. Default "en". */
  defaultLang?: Lang;
  /**
   * `Cache-Control` header for successful responses, or `false` to leave it unset.
   * Default "public, max-age=86400" (the data changes a few times a year at most).
   * Every response also has an ETag, so clients can revalidate cheaply.
   */
  cacheControl?: string | false;
  /**
   * Adds CORS headers so browsers on other origins can call the API.
   * `true` allows any origin ("*"); a string sets that exact origin. Default false.
   * For finer control, leave this off and use the `cors` package in front of the router.
   */
  cors?: boolean | string;
  /** Largest `limit` accepted by /search. Default 100. */
  maxSearchLimit?: number;
  /** Serve the OpenAPI 3.1 document at /openapi.json. Default true. */
  openapi?: boolean;
}

const LANGS: readonly Lang[] = ['en', 'fr'];
const LEVELS: readonly Level[] = ['region', 'division', 'subdivision', 'locality'];
const SCOPES: readonly LanguageScope[] = ['cameroon', 'africa', 'world'];

/** Thrown inside handlers; turned into a JSON error response. */
class HttpError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
  ) {
    super(message);
  }
}

const badRequest = (message: string) => new HttpError(400, 'bad_request', message);
const notFound = (message: string) => new HttpError(404, 'not_found', message);

/** A single query parameter as a string (the first one if repeated). */
function param(req: Request, name: string): string | undefined {
  const v = req.query[name];
  const first = Array.isArray(v) ? v[0] : v;
  return typeof first === 'string' ? first : undefined;
}

/** Each unit in a response carries `label`: its name in the requested language. */
const withLabel = <T extends { name: { en: string; fr: string } }>(unit: T, lang: Lang) => ({ ...unit, label: getName(unit, lang) });

/** A single unit also carries `path`: the names of its parents, outermost first. */
const detailed = <T extends AnyUnit>(unit: T, lang: Lang) => ({
  ...withLabel(unit, lang),
  path: getAncestors(unit.id).map((a) => getName(a, lang)),
});

/**
 * Creates the router. Mount it wherever you like:
 * `app.use('/api/cameroon', cameroonRegions({ defaultLang: 'fr', cors: true }))`.
 *
 * Routes (all GET, all accept `?lang=en|fr`):
 * /regions, /regions/:id, /regions/:id/divisions, /regions/:id/subdivisions,
 * /divisions, /divisions/:id, /divisions/:id/subdivisions,
 * /subdivisions, /subdivisions/:id, /subdivisions/:id/localities,
 * /localities/:id, /search?q=&level=&limit=&within=,
 * /languages?scope=&country=&q=&limit=, /languages/:id, /meta, /openapi.json
 */
export function cameroonRegions(options: CameroonRegionsOptions = {}): Router {
  const {
    defaultLang = 'en',
    cacheControl = 'public, max-age=86400',
    cors = false,
    maxSearchLimit = 100,
    openapi = true,
  } = options;
  if (!LANGS.includes(defaultLang)) throw new TypeError(`defaultLang must be "en" or "fr", got "${defaultLang}"`);

  const router = express.Router();
  const corsOrigin = cors === true ? '*' : cors || undefined;

  if (corsOrigin) {
    router.use((req: Request, res: Response, next: NextFunction) => {
      res.setHeader('Access-Control-Allow-Origin', corsOrigin);
      res.setHeader('Access-Control-Expose-Headers', 'ETag, Content-Language');
      if (corsOrigin !== '*') res.append('Vary', 'Origin');
      if (req.method === 'OPTIONS') {
        res.setHeader('Access-Control-Allow-Methods', 'GET, HEAD, OPTIONS');
        res.setHeader('Access-Control-Allow-Headers', 'If-None-Match, Content-Type');
        res.setHeader('Access-Control-Max-Age', '86400');
        res.status(204).end();
        return;
      }
      next();
    });
  }

  const langOf = (req: Request): Lang => {
    const v = param(req, 'lang');
    if (v === undefined || v === '') return defaultLang;
    const l = v.toLowerCase();
    if (!LANGS.includes(l as Lang)) throw badRequest('lang must be "en" or "fr"');
    return l as Lang;
  };

  /** Sends JSON with an ETag and Cache-Control, answering 304 when the client copy is current. */
  const send = (req: Request, res: Response, body: unknown, lang?: Lang) => {
    const json = JSON.stringify(body);
    const etag = `W/"${createHash('sha1').update(json).digest('base64url')}"`;
    res.setHeader('ETag', etag);
    if (cacheControl) res.setHeader('Cache-Control', cacheControl);
    if (lang) res.setHeader('Content-Language', lang);
    const inm = req.headers['if-none-match'];
    if (inm && inm.split(',').some((t) => t.trim() === etag || t.trim() === '*')) {
      res.status(304).end();
      return;
    }
    res.status(200).type('application/json; charset=utf-8').send(json);
  };

  /** Wraps a handler that returns `{ data }` (and may throw HttpError). */
  const get = (path: string, handler: (req: Request, lang: Lang) => unknown) => {
    router.get(path, (req: Request, res: Response, next: NextFunction) => {
      try {
        const lang = langOf(req);
        send(req, res, { data: handler(req, lang) }, lang);
      } catch (e) {
        if (e instanceof HttpError) {
          res.setHeader('Cache-Control', 'no-store');
          res.status(e.status).json({ error: { status: e.status, code: e.code, message: e.message } });
        } else next(e);
      }
    });
  };

  const regionOr404 = (key: string) => {
    const r = getRegion(key);
    if (!r) throw notFound(`No region "${key}". Use a P-code (CM002), ISO code (CM-CE), slug or name.`);
    return r;
  };
  const divisionOr404 = (id: string) => {
    const d = getDivision(id);
    if (!d) throw notFound(`No division with id "${id}"`);
    return d;
  };
  const subdivisionOr404 = (id: string) => {
    const s = getSubdivision(id);
    if (!s) throw notFound(`No subdivision with id "${id}"`);
    return s;
  };

  // Regions
  get('/regions', (_req, lang) => getRegions(lang).map((r) => withLabel(r, lang)));
  get('/regions/:id', (req, lang) => detailed(regionOr404(String(req.params.id)), lang));
  get('/regions/:id/divisions', (req, lang) =>
    getDivisions(regionOr404(String(req.params.id)).id, lang).map((d) => withLabel(d, lang)),
  );
  get('/regions/:id/subdivisions', (req, lang) =>
    getSubdivisionsOfRegion(regionOr404(String(req.params.id)).id, lang).map((s) => withLabel(s, lang)),
  );

  // Divisions
  get('/divisions', (_req, lang) => getDivisions(undefined, lang).map((d) => withLabel(d, lang)));
  get('/divisions/:id', (req, lang) => detailed(divisionOr404(String(req.params.id)), lang));
  get('/divisions/:id/subdivisions', (req, lang) =>
    getSubdivisions(divisionOr404(String(req.params.id)).id, lang).map((s) => withLabel(s, lang)),
  );

  // Subdivisions
  get('/subdivisions', (_req, lang) => getSubdivisions(undefined, lang).map((s) => withLabel(s, lang)));
  get('/subdivisions/:id', (req, lang) => detailed(subdivisionOr404(String(req.params.id)), lang));
  get('/subdivisions/:id/localities', (req, lang) =>
    getLocalities(subdivisionOr404(String(req.params.id)).id, lang).map((l) => withLabel(l, lang)),
  );

  // Cities divided into several subdivisions (Yaoundé, Douala, …)
  const cityOr404 = (id: string) => {
    const c = getCity(id);
    if (!c) throw notFound(`No city with id "${id}". Cities: ${getCities().map((x) => x.id).join(', ')}`);
    return c;
  };
  get('/cities', (_req, lang) => getCities(undefined, lang).map((c) => withLabel(c, lang)));
  get('/cities/:id', (req, lang) => {
    const c = cityOr404(String(req.params.id));
    const path = [getRegion(c.regionId)!, getDivision(c.divisionId)!].map((u) => getName(u, lang));
    return { ...withLabel(c, lang), path };
  });
  get('/cities/:id/localities', (req, lang) =>
    getLocalities(cityOr404(String(req.params.id)).id, lang).map((l) => withLabel(l, lang)),
  );

  // Localities
  get('/localities/:id', (req, lang) => {
    const id = String(req.params.id);
    const l = getLocality(id);
    if (!l) throw notFound(`No locality with id "${id}"`);
    return detailed(l, lang);
  });

  // Search
  get('/search', (req, lang) => {
    const q = param(req, 'q')?.trim();
    if (!q) throw badRequest('q is required');

    let levels: Level[] | undefined;
    const levelParam = param(req, 'level');
    if (levelParam) {
      levels = levelParam.split(',').map((s) => s.trim()) as Level[];
      const bad = levels.find((l) => !LEVELS.includes(l));
      if (bad) throw badRequest(`level must be a comma-separated list of ${LEVELS.join(', ')} (got "${bad}")`);
    }

    let limit = 20;
    const limitParam = param(req, 'limit');
    if (limitParam !== undefined) {
      limit = Number(limitParam);
      if (!Number.isInteger(limit) || limit < 1 || limit > maxSearchLimit)
        throw badRequest(`limit must be an integer between 1 and ${maxSearchLimit}`);
    }

    const within = param(req, 'within') || undefined;
    if (within !== undefined) {
      const level = getLevel(within);
      if (level !== 'region' && level !== 'division' && level !== 'subdivision')
        throw badRequest('within must be a region, division or subdivision id (e.g. CM002 or CM002007)');
    }

    return search(q, { levels, lang, limit, within }).map((r) => ({
      level: r.level,
      id: r.id,
      label: r.name,
      path: r.path,
      score: r.score,
      item: r.item,
    }));
  });

  // Languages (independent of the administrative units)
  const limitOf = (req: Request, fallback: number) => {
    const v = param(req, 'limit');
    if (v === undefined) return fallback;
    const n = Number(v);
    if (!Number.isInteger(n) || n < 1 || n > maxSearchLimit) throw badRequest(`limit must be an integer between 1 and ${maxSearchLimit}`);
    return n;
  };
  const withLanguageLabel = (l: Language, lang: Lang) => ({ ...l, label: getLanguageLabel(l, lang) });
  get('/languages', (req, lang) => {
    let scope: LanguageScope[] | undefined;
    const scopeParam = param(req, 'scope');
    if (scopeParam) {
      scope = scopeParam.split(',').map((s) => s.trim()) as LanguageScope[];
      const bad = scope.find((s) => !SCOPES.includes(s));
      if (bad) throw badRequest(`scope must be a comma-separated list of ${SCOPES.join(', ')} (got "${bad}")`);
    }
    const country = param(req, 'country') || undefined;
    if (country !== undefined && !/^[a-z]{2}$/i.test(country)) throw badRequest('country must be an ISO 3166-1 alpha-2 code (e.g. CM)');
    const q = param(req, 'q')?.trim();
    const list = q
      ? searchLanguages(q, { lang, scope, country, limit: limitOf(req, 20) })
      : getLanguages({ lang, scope, country });
    return list.map((l) => withLanguageLabel(l, lang));
  });
  get('/languages/:id', (req, lang) => {
    const key = String(req.params.id);
    const l = getLanguage(key);
    if (!l) throw notFound(`No language "${key}". Use an ISO 639-3 code (ewo), ISO 639-1 code (fr) or a name.`);
    return withLanguageLabel(l, lang);
  });

  // Dataset information and API description
  get('/meta', () => meta);
  if (openapi) {
    router.get('/openapi.json', (req: Request, res: Response) => send(req, res, openApiDocument({ maxSearchLimit })));
  }

  return router;
}

export default cameroonRegions;
