import {
  getLanguage,
  getLanguageLabel,
  getLanguages,
  searchLanguages,
  data,
  formatAddress,
  getAncestors,
  getById,
  getCascadeValue,
  getDivision,
  getDivisions,
  getLevel,
  getLocalities,
  getName,
  getRegion,
  getRegions,
  getSubdivision,
  getSubdivisions,
  getCities,
  getCity,
  getCityOf,
  getSubdivisionsOfRegion,
  hasLocalities,
  meta,
  normalize,
  search,
  toOptions,
} from '../src';

describe('dataset', () => {
  it('has the official totals', () => {
    expect(data.regions).toHaveLength(10);
    expect(data.divisions).toHaveLength(58);
    expect(data.subdivisions).toHaveLength(360);
    expect(data.localities.length).toBeGreaterThan(1000);
    expect(meta.counts.subdivisions).toBe(360);
  });

  it('has the expected number of divisions per region', () => {
    const perRegion = Object.fromEntries(getRegions().map((r) => [r.name.en, getDivisions(r.id).length]));
    expect(perRegion).toEqual({
      Adamawa: 5,
      Centre: 10,
      East: 4,
      'Far North': 6,
      Littoral: 4,
      North: 4,
      'North-West': 7,
      West: 8,
      South: 4,
      'South-West': 6,
    });
  });

  it('links every unit to an existing parent', () => {
    for (const d of data.divisions) expect(getById(d.regionId)).toBeDefined();
    for (const s of data.subdivisions) expect(getDivision(s.divisionId)?.regionId).toBe(s.regionId);
    for (const l of data.localities) expect(getSubdivision(l.subdivisionId)).toBeDefined();
  });

  it('has unique ids across all levels', () => {
    const all = [...data.regions, ...data.divisions, ...data.subdivisions, ...data.localities].map((u) => u.id);
    expect(new Set(all).size).toBe(all.length);
  });

  it('names every unit in both languages', () => {
    for (const u of [...data.regions, ...data.divisions, ...data.subdivisions, ...data.localities]) {
      expect(u.name.en.trim()).not.toBe('');
      expect(u.name.fr.trim()).not.toBe('');
    }
  });
});

describe('regions', () => {
  it('sorts by the requested language', () => {
    expect(getRegions('en')[0].name.en).toBe('Adamawa');
    expect(getRegions('fr').map((r) => r.name.fr)).toContain('Extrême-Nord');
    const fr = getRegions('fr').map((r) => r.name.fr);
    expect(fr).toEqual([...fr].sort((a, b) => a.localeCompare(b, 'fr')));
  });

  it('finds a region by P-code, ISO, slug or name', () => {
    expect(getRegion('CM002')?.capital).toBe('Yaoundé');
    expect(getRegion('CM-LT')?.capital).toBe('Douala');
    expect(getRegion('far-north')?.name.fr).toBe('Extrême-Nord');
    expect(getRegion('extreme nord')?.iso).toBe('CM-EN');
    expect(getRegion('Sud-Ouest')?.capital).toBe('Buea');
    expect(getRegion('nowhere')).toBeUndefined();
  });

  it('has the ten regional capitals', () => {
    expect(getRegions().map((r) => r.capital).sort()).toEqual(
      ['Bafoussam', 'Bamenda', 'Bertoua', 'Buea', 'Douala', 'Ebolowa', 'Garoua', 'Maroua', 'Ngaoundéré', 'Yaoundé'].sort(),
    );
  });
});

describe('divisions and subdivisions', () => {
  it('lists the divisions of a region', () => {
    const littoral = getDivisions('CM005').map((d) => d.name.fr);
    expect(littoral).toEqual(['Moungo', 'Nkam', 'Sanaga-Maritime', 'Wouri']);
    expect(getDivisions(null)).toEqual([]);
    expect(getDivisions()).toHaveLength(58);
  });

  it('lists the subdivisions of Mfoundi (Yaoundé I–VII)', () => {
    expect(getSubdivisions('CM002007').map((s) => s.name.fr)).toEqual([
      'Yaoundé I',
      'Yaoundé II',
      'Yaoundé III',
      'Yaoundé IV',
      'Yaoundé V',
      'Yaoundé VI',
      'Yaoundé VII',
    ]);
  });

  it('lists the subdivisions of Wouri (Douala I–VI)', () => {
    expect(getSubdivisions('CM005004')).toHaveLength(6);
  });

  it('lists subdivisions for a whole region', () => {
    const total = getRegions().reduce((n, r) => n + getSubdivisionsOfRegion(r.id).length, 0);
    expect(total).toBe(360);
  });

  it('gives English names to anglophone units', () => {
    expect(getDivision('CM002001')?.name.en).toBe('Upper Sanaga');
    expect(getSubdivisions('CM010001').map((s) => s.name.en)).toContain('Buea');
  });
});

describe('localities', () => {
  it('has quarters for Yaoundé and Douala', () => {
    expect(getLocalities('CM002007001').map((l) => l.name.fr)).toContain('Bastos');
    expect(getLocalities('CM005004001').length).toBeGreaterThan(10);
    expect(hasLocalities('CM002007001')).toBe(true);
  });

  it('has localities, with a type, for every subdivision', () => {
    expect(getSubdivisions().every((s) => hasLocalities(s.id))).toBe(true);
    expect(getLocalities().every((l) => ['town', 'quarter', 'village', 'area'].includes(l.type!))).toBe(true);
    expect(getLocalities().length).toBe(17943);
  });

  it('returns [] where none are listed', () => {
    expect(hasLocalities('CM010006099')).toBe(false);
    expect(getLocalities('CM010006099')).toEqual([]);
    expect(getLocalities(null)).toEqual([]);
  });

  it('includes the census towns and rural areas as localities', () => {
    const names = getLocalities('CM001001002').map((l) => `${l.name.fr} (${l.type})`);
    expect(names).toContain('Tibati Ville (town)');
    expect(names).toContain('Lamidat de Tibati (area)');
    expect(names).toContain('Tomi 1 (quarter)');
  });
});

describe('hierarchy helpers', () => {
  it('detects the level of an id', () => {
    expect(getLevel('CM002')).toBe('region');
    expect(getLevel('CM002007')).toBe('division');
    expect(getLevel('CM002007001')).toBe('subdivision');
    expect(getLevel('CM002007001-001')).toBe('locality');
    expect(getLevel('foo')).toBeUndefined();
  });

  it('returns ancestors outermost first', () => {
    expect(getAncestors('CM002007001').map((u) => u.name.fr)).toEqual(['Centre', 'Mfoundi']);
    expect(getAncestors('CM002')).toEqual([]);
  });

  it('builds a cascade value from any id', () => {
    expect(getCascadeValue('CM002007001-001')).toEqual({
      regionId: 'CM002',
      divisionId: 'CM002007',
      subdivisionId: 'CM002007001',
      localityId: 'CM002007001-001',
    });
    expect(getCascadeValue('CM005')).toEqual({ regionId: 'CM005', divisionId: null, subdivisionId: null, localityId: null });
    expect(getCascadeValue('nope').regionId).toBeNull();
  });

  it('formats an address', () => {
    expect(formatAddress('CM002007001', 'fr')).toBe('Yaoundé I, Mfoundi, Centre');
    expect(formatAddress('CM004001', 'en')).toBe('Diamaré, Far North');
  });

  it('maps units to options', () => {
    expect(toOptions(getRegions('fr'), 'fr')[0]).toEqual({ value: 'CM001', label: 'Adamaoua' });
    expect(getName(getRegion('CM004')!, 'fr')).toBe('Extrême-Nord');
  });
});

describe('search', () => {
  it('normalizes accents and punctuation', () => {
    expect(normalize("  Ngaoundéré-I  ")).toBe('ngaoundere i');
    expect(normalize("Nyong-et-So'o")).toBe('nyong et so o');
  });

  it('finds subdivisions without accents', () => {
    const r = search('yaounde i', { levels: ['subdivision'] });
    expect(r[0].name).toBe('Yaoundé I');
    expect(r[0].path).toEqual(['Centre', 'Mfoundi']);
  });

  it('matches aliases (old names and other spellings)', () => {
    expect(search('pete-bandjoun', { levels: ['subdivision'] })[0].item.name.fr).toBe('Poumougne');
    expect(search('Buea')[0].level).toBe('subdivision');
  });

  it('ranks higher levels first on ties and respects the limit', () => {
    const r = search('centre', { limit: 5 });
    expect(r[0].level).toBe('region');
    expect(r.length).toBeLessThanOrEqual(5);
  });

  it('searches within a parent', () => {
    const r = search('bastos', { within: 'CM002007' });
    expect(r.every((x) => x.id.startsWith('CM002007'))).toBe(true);
    expect(r[0].level).toBe('locality');
  });

  it('returns [] for an empty query', () => {
    expect(search('   ')).toEqual([]);
  });
});

describe('cities', () => {
  it('lists the 14 cities divided into subdivisions', () => {
    expect(getCities()).toHaveLength(14);
    expect(getCities('CM002007').map((c) => c.name.fr)).toEqual(['Yaoundé']);
    expect(getCities(null)).toEqual([]);
    expect(getCity('douala')?.subdivisionIds).toHaveLength(6);
    expect(getCityOf('CM002007003')?.id).toBe('yaounde');
    expect(getCityOf('CM001001001')).toBeUndefined();
  });

  it('returns the localities of every subdivision of a city', () => {
    const all = getLocalities('yaounde');
    const sum = getCity('yaounde')!.subdivisionIds.reduce((n, id) => n + getLocalities(id).length, 0);
    expect(all).toHaveLength(sum);
    expect(all.some((l) => l.name.fr === 'Bastos')).toBe(true);
    expect(hasLocalities('yaounde')).toBe(true);
  });

  it('works with getCascadeValue and formatAddress', () => {
    expect(getCascadeValue('yaounde')).toEqual({ regionId: 'CM002', divisionId: 'CM002007', subdivisionId: 'yaounde', localityId: null });
    expect(formatAddress('douala', 'fr')).toBe('Douala, Wouri, Littoral');
  });
});

describe('languages', () => {
  it('lists Cameroonian, African and world languages, sorted by name', () => {
    const all = getLanguages();
    expect(all.length).toBeGreaterThan(550);
    const cm = getLanguages({ scope: 'cameroon' });
    expect(cm.length).toBeGreaterThan(280);
    for (const id of ['ewo', 'bum', 'dua', 'bas', 'bbj', 'fub', 'wes', 'eng', 'fra']) expect(cm.some((l) => l.id === id)).toBe(true);
    expect(getLanguages({ scope: 'world' })).toHaveLength(184);
    const fr = getLanguages({ lang: 'fr', scope: 'cameroon' }).map((l) => l.name.fr);
    expect(fr).toEqual([...fr].sort(new Intl.Collator('fr', { sensitivity: 'base' }).compare));
  });

  it('filters by several scopes and by country', () => {
    const africa = getLanguages({ scope: 'africa' });
    expect(africa.some((l) => l.id === 'yor')).toBe(true);
    expect(africa.some((l) => l.id === 'eng')).toBe(false);
    const both = getLanguages({ scope: ['cameroon', 'world'] });
    expect(both.some((l) => l.id === 'deu') && both.some((l) => l.id === 'ewo')).toBe(true);
    const ng = getLanguages({ country: 'ng' });
    expect(ng.every((l) => l.countries?.includes('NG'))).toBe(true);
    expect(ng.some((l) => l.id === 'hau')).toBe(true);
  });

  it('finds a language by code, language tag or name', () => {
    expect(getLanguage('ewo')?.name.fr).toBe('Éwondo');
    expect(getLanguage('sw')?.id).toBe('swa');
    expect(getLanguage('fr-CM')?.id).toBe('fra');
    expect(getLanguage('Boulou')?.id).toBe('bum');
    expect(getLanguage('Kiswahili')?.id).toBe('swa');
    expect(getLanguage('ga')?.name.en).toBe('Irish');
    expect(getLanguage('Ga')?.id).toBe('gaa');
    expect(getLanguage('xx-unknown')).toBeUndefined();
    expect(getLanguage(null)).toBeUndefined();
  });

  it('builds labels with the native name', () => {
    const sw = getLanguage('sw')!;
    expect(getLanguageLabel(sw)).toBe('Swahili');
    expect(getLanguageLabel(sw, 'en', 'native')).toBe('Kiswahili');
    expect(getLanguageLabel(sw, 'fr', 'both')).toBe('Swahili (Kiswahili)');
    expect(getLanguageLabel(getLanguage('ewo')!, 'en', 'both')).toBe('Ewondo');
  });

  it('searches names, aliases and codes without accents', () => {
    expect(searchLanguages('ghomala')[0].id).toBe('bbj');
    expect(searchLanguages('ewondo')[0].id).toBe('ewo');
    expect(searchLanguages('yor')[0].id).toBe('yor');
    expect(searchLanguages('arab', { scope: 'cameroon' }).map((l) => l.id)).toContain('shu');
    expect(searchLanguages('  ')).toEqual([]);
  });
});
