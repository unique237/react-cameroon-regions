import { meta } from 'cameroon-regions';

export interface OpenApiOptions {
  /**
   * Server URL written into the document. Default "." (relative to where the document
   * is served, so it works wherever the router is mounted).
   */
  serverUrl?: string;
  /** Largest `limit` accepted by /search. Default 100. */
  maxSearchLimit?: number;
}

const ref = (name: string) => ({ $ref: `#/components/schemas/${name}` });
const listOf = (name: string) => ({
  type: 'object',
  required: ['data'],
  properties: { data: { type: 'array', items: ref(name) } },
});
const one = (name: string) => ({ type: 'object', required: ['data'], properties: { data: ref(name) } });

const json = (schema: object, description = 'OK') => ({
  description,
  headers: {
    ETag: { schema: { type: 'string' }, description: 'Send it back in If-None-Match to get a 304 when nothing changed.' },
    'Cache-Control': { schema: { type: 'string' } },
  },
  content: { 'application/json': { schema } },
});
const notModified = { description: 'Not modified (the If-None-Match ETag is current)' };
const error = (description: string) => ({ description, content: { 'application/json': { schema: ref('Error') } } });

const langParam = { $ref: '#/components/parameters/lang' };
const idParam = (description: string, example: string) => ({
  name: 'id',
  in: 'path',
  required: true,
  description,
  schema: { type: 'string' },
  example,
});

const listOp = (summary: string, schema: string, tag: string, params: object[] = []) => ({
  get: {
    summary,
    tags: [tag],
    parameters: [...params, langParam],
    responses: { 200: json(listOf(schema)), 304: notModified, 400: error('Invalid lang'), 404: error('Unknown parent') },
  },
});
const itemOp = (summary: string, schema: string, tag: string, params: object[]) => ({
  get: {
    summary,
    tags: [tag],
    parameters: [...params, langParam],
    responses: { 200: json(one(schema)), 304: notModified, 400: error('Invalid lang'), 404: error('Not found') },
  },
});

const regionId = idParam('P-code (CM002), ISO 3166-2 code (CM-CE), slug (far-north) or name in English or French', 'CM002');
const divisionId = idParam('Division P-code', 'CM002007');
const subdivisionId = idParam('Subdivision P-code', 'CM002007001');
const cityId = idParam('City id (slug)', 'yaounde');
const localityId = idParam('Locality id (<subdivisionId>-<nnn>)', 'CM002007001-001');

/** The OpenAPI 3.1 description of the routes served by `cameroonRegions()`. */
export function openApiDocument(options: OpenApiOptions = {}) {
  const { serverUrl = '.', maxSearchLimit = 100 } = options;
  const credit = meta.sources.map((s) => `- ${s.name} (${s.license}): ${s.use}`).join('\n');

  const name = {
    type: 'object',
    required: ['en', 'fr'],
    properties: { en: { type: 'string' }, fr: { type: 'string' } },
  };
  const coordinates = {
    type: 'object',
    required: ['lat', 'lng'],
    properties: { lat: { type: 'number' }, lng: { type: 'number' } },
  };
  const unit = (required: string[], properties: object) => ({
    type: 'object',
    required: ['id', 'name', 'label', ...required],
    properties: {
      id: { type: 'string' },
      name,
      label: { type: 'string', description: 'Name in the requested language' },
      path: {
        type: 'array',
        items: { type: 'string' },
        description: 'Names of the parent units, outermost first (single-item endpoints only)',
      },
      coordinates,
      aliases: { type: 'array', items: { type: 'string' } },
      ...properties,
    },
  });

  return {
    openapi: '3.1.0',
    info: {
      title: 'Cameroon administrative divisions',
      version: meta.dataVersion,
      description:
        "Cameroon's 10 regions, 58 divisions (départements), 360 subdivisions (arrondissements) and their localities, in English and French. " +
        'Served by express-cameroon-regions. `info.version` is the data version.\n\n' +
        'Region, division and subdivision ids are OCHA COD-AB P-codes; a child id starts with its parent id. Ids are permanent.\n\n' +
        'Data sources (keep this credit when you redistribute the data):\n' +
        credit,
      license: { name: 'Code: MIT. Data: CC BY-IGO 3.0 (OCHA COD-AB), BUCREP RGPH 2005, CC BY 4.0 (Glottolog) and the other sources in data/SOURCES.md.' },
    },
    servers: [{ url: serverUrl }],
    tags: [
      { name: 'Regions' },
      { name: 'Divisions' },
      { name: 'Subdivisions' },
      { name: 'Cities' },
      { name: 'Localities' },
      { name: 'Search' },
      { name: 'Languages' },
      { name: 'Dataset' },
    ],
    paths: {
      '/regions': listOp('All 10 regions, sorted by name', 'Region', 'Regions'),
      '/regions/{id}': itemOp('One region', 'Region', 'Regions', [regionId]),
      '/regions/{id}/divisions': listOp('Divisions of a region', 'Division', 'Regions', [regionId]),
      '/regions/{id}/subdivisions': listOp('Every subdivision of a region', 'Subdivision', 'Regions', [regionId]),
      '/divisions': listOp('All 58 divisions, sorted by name', 'Division', 'Divisions'),
      '/divisions/{id}': itemOp('One division', 'Division', 'Divisions', [divisionId]),
      '/divisions/{id}/subdivisions': listOp('Subdivisions of a division', 'Subdivision', 'Divisions', [divisionId]),
      '/subdivisions': listOp('All 360 subdivisions, sorted by name', 'Subdivision', 'Subdivisions'),
      '/subdivisions/{id}': itemOp('One subdivision', 'Subdivision', 'Subdivisions', [subdivisionId]),
      '/subdivisions/{id}/localities': listOp(
        'Localities of a subdivision: towns, quarters, villages and census areas (cantons, lamidats, groupements).',
        'Locality',
        'Subdivisions',
        [subdivisionId],
      ),
      '/cities': listOp('The 14 cities divided into several subdivisions (Yaoundé I–VII, Douala I–VI, …)', 'City', 'Cities'),
      '/cities/{id}': itemOp('One city, with its subdivision ids', 'City', 'Cities', [cityId]),
      '/cities/{id}/localities': listOp('Localities of every subdivision of a city', 'Locality', 'Cities', [cityId]),
      '/localities/{id}': itemOp('One locality', 'Locality', 'Localities', [localityId]),
      '/search': {
        get: {
          summary: 'Accent-insensitive search across both languages and known alternative spellings',
          tags: ['Search'],
          parameters: [
            { name: 'q', in: 'query', required: true, schema: { type: 'string', minLength: 1 }, example: 'yaounde 1' },
            {
              name: 'level',
              in: 'query',
              description: 'Comma-separated levels to search. Default: all.',
              schema: { type: 'string' },
              example: 'subdivision,locality',
            },
            {
              name: 'limit',
              in: 'query',
              schema: { type: 'integer', minimum: 1, maximum: maxSearchLimit, default: 20 },
            },
            {
              name: 'within',
              in: 'query',
              description: 'Only return units inside this region, division or subdivision id',
              schema: { type: 'string' },
              example: 'CM002007',
            },
            langParam,
          ],
          responses: { 200: json(listOf('SearchResult')), 304: notModified, 400: error('Invalid parameter') },
        },
      },
      '/languages': {
        get: {
          summary: 'Languages, sorted by name: every language of Cameroon, widely spoken African languages and the ISO 639-1 world languages',
          tags: ['Languages'],
          parameters: [
            {
              name: 'scope',
              in: 'query',
              description: 'Comma-separated lists: cameroon, africa, world. Default: all languages.',
              schema: { type: 'string' },
              example: 'cameroon',
            },
            { name: 'country', in: 'query', description: 'ISO 3166-1 alpha-2 country code', schema: { type: 'string' }, example: 'CM' },
            { name: 'q', in: 'query', description: 'Search names, native names, aliases and codes; results are then ranked', schema: { type: 'string' } },
            {
              name: 'limit',
              in: 'query',
              description: 'Maximum results when q is set',
              schema: { type: 'integer', minimum: 1, maximum: maxSearchLimit, default: 20 },
            },
            langParam,
          ],
          responses: { 200: json(listOf('Language')), 304: notModified, 400: error('Invalid parameter') },
        },
      },
      '/languages/{id}': itemOp('One language, by ISO 639-3 code, ISO 639-1 code or name', 'Language', 'Languages', [
        idParam('ISO 639-3 code (ewo), ISO 639-1 code (fr), language tag (fr-CM) or name', 'ewo'),
      ]),
      '/meta': {
        get: {
          summary: 'Dataset version, counts and sources',
          tags: ['Dataset'],
          responses: { 200: json(one('Meta')), 304: notModified },
        },
      },
      '/openapi.json': {
        get: {
          summary: 'This document',
          tags: ['Dataset'],
          responses: { 200: { description: 'OpenAPI 3.1 document', content: { 'application/json': {} } } },
        },
      },
    },
    components: {
      parameters: {
        lang: {
          name: 'lang',
          in: 'query',
          description: 'Language of `label`, `path` and sorting',
          schema: { type: 'string', enum: ['en', 'fr'], default: 'en' },
        },
      },
      schemas: {
        Region: unit(['iso', 'slug', 'capital'], {
          id: { type: 'string', pattern: '^CM\\d{3}$', examples: ['CM002'] },
          iso: { type: 'string', description: 'ISO 3166-2 code', examples: ['CM-CE'] },
          slug: { type: 'string' },
          capital: { type: 'string' },
          capitalCoordinates: coordinates,
        }),
        Division: unit(['regionId', 'slug'], {
          id: { type: 'string', pattern: '^CM\\d{6}$', examples: ['CM002007'] },
          regionId: { type: 'string' },
          slug: { type: 'string' },
          capital: { type: 'string', description: 'Headquarters town (chef-lieu)' },
        }),
        Subdivision: unit(['divisionId', 'regionId', 'slug'], {
          id: { type: 'string', pattern: '^CM\\d{9}$', examples: ['CM002007001'] },
          divisionId: { type: 'string' },
          regionId: { type: 'string' },
          slug: { type: 'string' },
        }),
        City: unit(['regionId', 'divisionId', 'subdivisionIds'], {
          id: { type: 'string', pattern: '^[a-z0-9]+(-[a-z0-9]+)*$', examples: ['yaounde'] },
          regionId: { type: 'string' },
          divisionId: { type: 'string' },
          subdivisionIds: { type: 'array', items: { type: 'string' }, examples: [['CM002007001', 'CM002007002']] },
        }),
        Locality: unit(['subdivisionId'], {
          id: { type: 'string', pattern: '^CM\\d{9}-\\d{3,}$', examples: ['CM002007001-001'] },
          subdivisionId: { type: 'string' },
          type: { type: 'string', enum: ['quarter', 'village', 'town', 'area'] },
        }),
        Language: {
          type: 'object',
          required: ['id', 'name', 'label', 'scopes'],
          properties: {
            id: { type: 'string', pattern: '^[a-z]{3}$', description: 'ISO 639-3 code', examples: ['ewo'] },
            iso6391: { type: 'string', description: 'ISO 639-1 code, when there is one', examples: ['sw'] },
            name,
            label: { type: 'string', description: 'Name in the requested language' },
            nativeName: { type: 'string', description: 'The language’s own name', examples: ['Kiswahili'] },
            scopes: { type: 'array', items: { type: 'string', enum: ['cameroon', 'africa', 'world'] } },
            countries: { type: 'array', items: { type: 'string' }, description: 'ISO 3166-1 alpha-2 codes', examples: [['CM']] },
            glottocode: { type: 'string', examples: ['ewon1239'] },
            aliases: { type: 'array', items: { type: 'string' } },
          },
        },
        SearchResult: {
          type: 'object',
          required: ['level', 'id', 'label', 'path', 'score', 'item'],
          properties: {
            level: { type: 'string', enum: ['region', 'division', 'subdivision', 'locality'] },
            id: { type: 'string' },
            label: { type: 'string' },
            path: { type: 'array', items: { type: 'string' } },
            score: { type: 'number' },
            item: { type: 'object', description: 'The matching Region, Division, Subdivision or Locality (without label)' },
          },
        },
        Meta: {
          type: 'object',
          properties: {
            dataVersion: { type: 'string' },
            updated: { type: 'string', format: 'date' },
            counts: { type: 'object', additionalProperties: { type: 'integer' } },
            sources: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  name: { type: 'string' },
                  use: { type: 'string' },
                  license: { type: 'string' },
                  url: { type: 'string' },
                },
              },
            },
          },
        },
        Error: {
          type: 'object',
          required: ['error'],
          properties: {
            error: {
              type: 'object',
              required: ['status', 'code', 'message'],
              properties: {
                status: { type: 'integer' },
                code: { type: 'string', enum: ['bad_request', 'not_found'] },
                message: { type: 'string' },
              },
            },
          },
        },
      },
    },
  };
}
