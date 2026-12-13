import { render, screen, within, act, renderHook } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import {
  CameroonCascade,
  CameroonRegionsProvider,
  DivisionSelect,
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
    render(<LocalitySelect subdivisionId="CM001001001" />);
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
