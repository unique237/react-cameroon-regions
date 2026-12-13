import type { Lang, Level } from 'cameroon-regions';

export interface Messages {
  label: Record<Level, string>;
  placeholder: Record<Level, string>;
  noResults: string;
  noLocalities: string;
  clear: string;
  toggle: string;
}

export const messages: Record<Lang, Messages> = {
  en: {
    label: { region: 'Region', division: 'Division', subdivision: 'Subdivision', locality: 'Locality' },
    placeholder: {
      region: 'Select a region',
      division: 'Select a division',
      subdivision: 'Select a subdivision',
      locality: 'Select a locality',
    },
    noResults: 'No results',
    noLocalities: 'No localities listed yet',
    clear: 'Clear selection',
    toggle: 'Show options',
  },
  fr: {
    label: { region: 'Région', division: 'Département', subdivision: 'Arrondissement', locality: 'Quartier / village' },
    placeholder: {
      region: 'Choisir une région',
      division: 'Choisir un département',
      subdivision: 'Choisir un arrondissement',
      locality: 'Choisir une localité',
    },
    noResults: 'Aucun résultat',
    noLocalities: 'Aucune localité répertoriée pour le moment',
    clear: 'Effacer la sélection',
    toggle: 'Afficher les options',
  },
};
