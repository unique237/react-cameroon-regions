import { render, screen, within, act, renderHook } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import {
  CameroonCascade,
  CameroonRegionsProvider,
  DivisionSelect,
  LanguageSelect,
  useLanguages,
  LocalitySelect,
  RegionSelect,
  SubdivisionSelect,
  useCascade,
  useDivisions,
  useRegions,
  type CascadeValue,
} from '../src';

const options = () => screen.getAllByRole('option').map((o) => o.textContent);

describe('RegionSelect', () => {
  it('opens, filters without accents and selects with the keyboard', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<RegionSelect onChange={onChange} />);
    const input = screen.getByRole('combobox', { name: 'Region' });
    await user.click(input);
    expect(options()).toHaveLength(10);
    await user.type(input, 'extreme');
    expect(options()).toEqual(['Far North']); // matched through the French name
    await user.keyboard('{Enter}');
    expect(onChange).toHaveBeenCalledWith('CM004', expect.objectContaining({ iso: 'CM-EN' }));
    expect(input).toHaveValue('Far North');
    expect(screen.queryByRole('option')).toBeNull();
  });

  it('renders French labels from the provider', async () => {
    const user = userEvent.setup();
    render(
      <CameroonRegionsProvider lang="fr">
        <RegionSelect />
      </CameroonRegionsProvider>,
    );
    const input = screen.getByRole('combobox', { name: 'Région' });
    expect(input).toHaveAttribute('placeholder', 'Choisir une région');
    await user.click(input);
    expect(options()).toContain('Extrême-Nord');
  });

  it('shows a no-results message', async () => {
    const user = userEvent.setup();
    render(<RegionSelect />);
    await user.type(screen.getByRole('combobox'), 'zzzz');
    expect(screen.getByText('No results')).toBeInTheDocument();
  });

  it('supports arrow keys, Escape and the clear button', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<RegionSelect defaultValue="CM002" onChange={onChange} />);
    const input = screen.getByRole('combobox');
    expect(input).toHaveValue('Centre');
    await user.click(input);
    await user.keyboard('{ArrowDown}{Enter}');
    expect(onChange).toHaveBeenLastCalledWith('CM003', expect.anything()); // East follows Centre
    await user.click(input);
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('option')).toBeNull();
    await user.click(screen.getByRole('button', { name: 'Clear selection' }));
    expect(onChange).toHaveBeenLastCalledWith(null, null);
    expect(input).toHaveValue('');
  });

  it('renders a native select and a hidden input for forms', async () => {
    const user = userEvent.setup();
    const { container } = render(
      <form>
        <RegionSelect searchable={false} name="region" />
      </form>,
    );
    const select = screen.getByRole('combobox');
    expect(select.tagName).toBe('SELECT');
    await user.selectOptions(select, 'CM005');
    expect(new FormData(container.querySelector('form')!).get('region')).toBe('CM005');
  });

  it('posts the id through a hidden input in searchable mode', () => {
    const { container } = render(
      <form>
        <RegionSelect name="region" defaultValue="CM010" />
      </form>,
    );
    expect(new FormData(container.querySelector('form')!).get('region')).toBe('CM010');
  });
});

describe('child selects', () => {
  it('disables a child select until its parent is chosen', () => {
    render(
      <>
        <DivisionSelect regionId={null} />
        <SubdivisionSelect divisionId={null} />
        <LocalitySelect subdivisionId={null} />
      </>,
    );
    for (const box of screen.getAllByRole('combobox')) expect(box).toBeDisabled();
  });

  it('lists only the children of the parent', async () => {
    const user = userEvent.setup();
    render(<DivisionSelect regionId="CM005" />);
    await user.click(screen.getByRole('combobox'));
    expect(options()).toEqual(['Mungo', 'Nkam', 'Sanaga-Maritime', 'Wouri']);
  });

  it('applies a filter', async () => {
    const user = userEvent.setup();
    render(<SubdivisionSelect divisionId="CM002007" filter={(s) => s.name.en.endsWith('I')} />);
    await user.click(screen.getByRole('combobox'));
    expect(options()).toEqual(['Yaoundé I', 'Yaoundé II', 'Yaoundé III', 'Yaoundé VI', 'Yaoundé VII']);
  });

  it('explains when a subdivision has no localities yet', () => {
    render(<LocalitySelect subdivisionId="CM010006099" />);
    expect(screen.getByRole('combobox')).toHaveAttribute('placeholder', 'No localities listed yet');
  });
});

describe('CameroonCascade', () => {
  it('walks region > division > subdivision > locality and resets children', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<CameroonCascade onChange={onChange} />);
    const [region, division, subdivision, locality] = screen.getAllByRole('combobox');
    expect(division).toBeDisabled();

    await user.click(region);
    await user.type(region, 'centre');
    await user.keyboard('{Enter}');
    expect(division).toBeEnabled();

    await user.click(division);
    await user.type(division, 'mfoundi');
    await user.keyboard('{Enter}');
    await user.click(subdivision);
    await user.type(subdivision, 'yaounde i');
    await user.keyboard('{Enter}');
    await user.click(locality);
    await user.type(locality, 'bastos');
    await user.keyboard('{Enter}');

    const last = onChange.mock.calls.at(-1)![0] as CascadeValue;
    expect(last.regionId).toBe('CM002');
    expect(last.divisionId).toBe('CM002007');
    expect(last.subdivisionId).toBe('CM002007001');
    expect(last.localityId).toMatch(/^CM002007001-\d{3}$/);

    // Changing the region clears every level below.
    await user.click(screen.getAllByRole('button', { name: 'Clear selection' })[0]);
    await user.click(region);
    await user.type(region, 'littoral');
    await user.keyboard('{Enter}');
    expect(onChange).toHaveBeenLastCalledWith(
      { regionId: 'CM005', divisionId: null, subdivisionId: null, localityId: null },
      'region',
    );
    expect(division).toHaveValue('');
    expect(subdivision).toBeDisabled();
  });

  it('works controlled and with a reduced depth and labels', async () => {
    const user = userEvent.setup();
    function Form() {
      const [value, setValue] = useState<Partial<CascadeValue>>({ regionId: 'CM008', divisionId: 'CM008006' });
      return (
        <>
          <CameroonCascade value={value} onChange={setValue} depth="subdivision" lang="fr" />
          <output>{value.subdivisionId ?? 'none'}</output>
        </>
      );
    }
    render(<Form />);
    expect(screen.getAllByRole('combobox')).toHaveLength(3);
    expect(screen.getByText('Département')).toBeInTheDocument();
    const sub = screen.getByRole('combobox', { name: 'Arrondissement' });
    await user.click(sub);
    expect(within(screen.getByRole('listbox')).getAllByRole('option').map((o) => o.textContent)).toEqual([
      'Bafoussam I',
      'Bafoussam II',
      'Bafoussam III',
    ]);
    await user.keyboard('{ArrowDown}{Enter}');
    expect(screen.getByText('CM008006002')).toBeInTheDocument();
  });

  it('renders hidden inputs with the given names', () => {
    const { container } = render(
      <form>
        <CameroonCascade defaultValue={{ regionId: 'CM002', divisionId: 'CM002007' }} names={{ region: 'r', division: 'd', subdivision: 's' }} />
      </form>,
    );
    const fd = new FormData(container.querySelector('form')!);
    expect(fd.get('r')).toBe('CM002');
    expect(fd.get('d')).toBe('CM002007');
    expect(fd.get('s')).toBe('');
  });
});

describe('cities and free text', () => {
  it('offers the whole city right before its numbered subdivisions', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<SubdivisionSelect divisionId="CM002007" includeCities onChange={onChange} />);
    await user.click(screen.getByRole('combobox'));
    expect(options().slice(0, 3)).toEqual(['Yaoundé (whole city)', 'Yaoundé I', 'Yaoundé II']);
    await user.click(screen.getByRole('option', { name: 'Yaoundé (whole city)' }));
    expect(onChange).toHaveBeenCalledWith('yaounde', null);
  });

  it('lists the localities of a whole city with their subdivision', async () => {
    const user = userEvent.setup();
    render(<LocalitySelect subdivisionId="yaounde" />);
    const input = screen.getByRole('combobox');
    await user.click(input);
    await user.type(input, 'bastos');
    expect(options()[0]).toBe('Bastos (Yaoundé I)');
  });

  it('lets people type a locality that is not listed', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<LocalitySelect subdivisionId="CM002007001" allowCustom name="locality" onChange={onChange} />);
    const input = screen.getByRole('combobox');
    await user.click(input);
    await user.type(input, 'Carrefour  Nouveau');
    expect(options().at(-1)).toBe('Use “Carrefour Nouveau”');
    await user.keyboard('{End}{Enter}');
    expect(onChange).toHaveBeenLastCalledWith(null, null, 'Carrefour Nouveau');
    expect(input).toHaveValue('Carrefour Nouveau');
    expect(document.querySelector('input[type=hidden]')).toHaveValue('Carrefour Nouveau');
    // An exact match is not offered twice.
    await user.click(screen.getByRole('button', { name: 'Clear selection' }));
    expect(onChange).toHaveBeenLastCalledWith(null, null);
    await user.click(input);
    await user.type(input, 'bastos');
    expect(options()).not.toContain('Use “bastos”');
  });

  it('cascade: a city, then a quarter, sets the real subdivision; free text goes to customLocality', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<CameroonCascade includeCities allowCustomLocality defaultValue={{ regionId: 'CM002', divisionId: 'CM002007' }} onChange={onChange} />);
    const [, , subdivision, locality] = screen.getAllByRole('combobox');
    await user.click(subdivision);
    await user.click(screen.getByRole('option', { name: 'Yaoundé (whole city)' }));
    expect(onChange).toHaveBeenLastCalledWith(
      { regionId: 'CM002', divisionId: 'CM002007', subdivisionId: 'yaounde', localityId: null },
      'subdivision',
    );
    await user.click(locality);
    await user.type(locality, 'bastos');
    await user.keyboard('{Enter}');
    let last = onChange.mock.calls.at(-1)![0] as CascadeValue;
    expect(last.subdivisionId).toBe('CM002007001');
    expect(subdivision).toHaveValue('Yaoundé I');
    expect(locality).toHaveValue('Bastos');

    await user.click(locality);
    await user.type(locality, 'Chez Mama Rose');
    await user.keyboard('{End}{Enter}');
    last = onChange.mock.calls.at(-1)![0] as CascadeValue;
    expect(last).toMatchObject({ subdivisionId: 'CM002007001', localityId: null, customLocality: 'Chez Mama Rose' });
    expect(locality).toHaveValue('Chez Mama Rose');
  });
});

describe('hooks', () => {
  it('useRegions and useDivisions follow the language', () => {
    const { result, rerender } = renderHook(({ lang }) => ({ r: useRegions(lang), d: useDivisions('CM002', lang) }), {
      initialProps: { lang: 'en' as 'en' | 'fr' },
    });
    expect(result.current.d.map((d) => d.name.en)).toContain('Upper Sanaga');
    rerender({ lang: 'fr' });
    expect(result.current.r.map((r) => r.name.fr)).toContain('Nord-Ouest');
  });

  it('useCascade clears lower levels and can be set from one id', () => {
    const { result } = renderHook(() => useCascade());
    act(() => result.current.setFromId('CM002007001-001'));
    expect(result.current.value.localityId).toBe('CM002007001-001');
    expect(result.current.localities.length).toBeGreaterThan(0);
    act(() => result.current.setDivision('CM002003'));
    expect(result.current.value).toEqual({ regionId: 'CM002', divisionId: 'CM002003', subdivisionId: null, localityId: null });
    expect(result.current.subdivisions.map((s) => s.name.fr)).toContain('Bafia');
    act(() => result.current.reset());
    expect(result.current.value.regionId).toBeNull();
  });
});

describe('LanguageSelect', () => {
  it('lists Cameroonian languages alphabetically in the display language', async () => {
    const user = userEvent.setup();
    render(<LanguageSelect scope="cameroon" lang="fr" />);
    expect(screen.getByRole('combobox')).toHaveAccessibleName('Langue');
    await user.click(screen.getByRole('combobox'));
    const labels = options();
    expect(labels.length).toBeGreaterThan(280);
    expect(labels).toEqual([...labels].sort(new Intl.Collator('fr', { sensitivity: 'base' }).compare));
    expect(labels).toContain('Éwondo');
    expect(labels).toContain('Anglais');
  });

  it('finds a language by its other names and codes, and reports the ISO 639-3 code', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<LanguageSelect onChange={onChange} display="both" />);
    const input = screen.getByRole('combobox');
    await user.click(input);
    await user.type(input, 'kiswahili');
    expect(options()[0]).toBe('Swahili (Kiswahili)');
    await user.keyboard('{Enter}');
    expect(onChange).toHaveBeenCalledWith('swa', expect.objectContaining({ iso6391: 'sw' }));
    await user.clear(input);
    await user.type(input, 'boulou');
    expect(options()[0]).toBe('Bulu');
  });

  it('accepts ISO 639-1 values, shows preferred languages first and allows free text', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    const { rerender } = render(<LanguageSelect value="fr" preferred={['fra', 'eng']} allowCustom onChange={onChange} />);
    const input = screen.getByRole('combobox');
    expect(input).toHaveValue('French');
    rerender(<LanguageSelect value={null} preferred={['fra', 'eng']} allowCustom onChange={onChange} />);
    await user.click(input);
    expect(options().slice(0, 2)).toEqual(['French', 'English']);
    await user.type(input, 'Camfranglais');
    await user.keyboard('{End}{Enter}');
    expect(onChange).toHaveBeenLastCalledWith(null, null, 'Camfranglais');
  });

  it('useLanguages filters by scope and country', () => {
    const { result } = renderHook(() => useLanguages({ scope: 'world', lang: 'fr' }));
    expect(result.current).toHaveLength(184);
    expect(result.current[0].name.fr).toBe('Abkhaze');
    const ng = renderHook(() => useLanguages({ country: 'NG' })).result.current;
    expect(ng.some((l) => l.id === 'yor')).toBe(true);
  });
});
