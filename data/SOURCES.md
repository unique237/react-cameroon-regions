# Data sources

| Data | Source | Licence |
| --- | --- | --- |
| Regions, divisions, subdivisions: names, OCHA P-codes, centroids, alternative spellings | **OCHA COD-AB Cameroon** (Institut National de Cartographie / UN OCHA), https://data.humdata.org/dataset/cod-ab-cmr | CC BY-IGO 3.0 |
| Localities (quarters and villages) of major-city subdivisions | **BUCREP, 3e Recensement Général de la Population et de l'Habitat (RGPH) 2005, Répertoire actualisé des villages du Cameroun**, https://ins-cameroun.cm/ | Government publication; facts republished with attribution |
| Machine-readable extraction of the two sources above | [cameroon-locations](https://github.com/jeremyosih/cameroon-locations) (MIT), v0.1.0 | MIT |
| ISO 3166-2 region codes | ISO 3166-2:CM | Facts |
| Regional capitals and division headquarters (chefs-lieux), capital coordinates, English names of divisions | Compiled by the maintainers from official usage | MIT |

## Credit line

When you display or redistribute the data, keep a credit such as:

> Administrative units: OCHA COD-AB Cameroon (INC / OCHA), CC BY-IGO 3.0. Localities: BUCREP RGPH 2005. Via cameroon-regions.

## How v1 was built

`scripts/build_from_sources.py` is the one-off script that produced data v1.0.0 from the extracts (first as a single `cameroon.json`, since split into one file per level with identical content). It is kept for transparency only: from now on, edit the files in `data/` directly and run `node data/scripts/validate.mjs`.

Processing applied:
- Names in French come from OCHA COD-AB (official spelling, accents kept). "Lekié" is corrected to "Lékié".
- English names: OCHA's English names for regions and for the anglophone subdivisions (Buea, Limbe I–III); divisions follow official English usage ("-et-" → "and", Haut(e)- → "Upper", Océan → Ocean, Vallée-du-Ntem → Ntem Valley, Moungo → Mungo). Other subdivision names are identical in both languages.
- Aliases: alternative spellings and former names from OCHA and geoBoundaries (for example Poumougne / Pete-Bandjoun, Nyakokombo / Kobdombo).
- Localities: the BUCREP lists of every subdivision of 20 major cities, converted from UPPER CASE to title case, deduplicated per subdivision. They are listed in the same order as the census and numbered `-001`, `-002`, …

## Known limitations

- Localities come from the 2005 census list: new quarters created since then are missing, and some names follow the census spelling rather than everyday usage. Corrections are welcome.
- Locality names are the same in English and French (they are proper names). Where an established English or French form exists, add it in a pull request.
- Centroids are the geometric centre of each area, not the position of the town hall.
