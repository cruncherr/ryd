import * as migration_20261112_141416_start from './20261112_141416_start';
import * as migration_20261126_220512_konfigurator from './20261126_220512_konfigurator';
import * as migration_20261126_235533_toptextil from './20261126_235533_toptextil';
import * as migration_20261128_041758_edycje from './20261128_041758_edycje';
import * as migration_20261228_001631_sklep from './20261228_001631_sklep';
import * as migration_20261228_041957_opinie from './20261228_041957_opinie';
import * as migration_20261228_061504_odstapienie from './20261228_061504_odstapienie';
import * as migration_20261228_082928_stale_wymiary from './20261228_082928_stale_wymiary';
import * as migration_20261228_181730_pelna_oferta from './20261228_181730_pelna_oferta';
import * as migration_20261229_233445_prawdziwe_meble from './20261229_233445_prawdziwe_meble';
import * as migration_20261229_235854_produkcja from './20261229_235854_produkcja';
import * as migration_20261230_001102_kalendarz_i_odwiedziny from './20261230_001102_kalendarz_i_odwiedziny';
import * as migration_20261230_003526_biuro from './20261230_003526_biuro';
import * as migration_20261230_010122_materace from './20261230_010122_materace';
import * as migration_20261230_013422_materace_wysokosc from './20261230_013422_materace_wysokosc';
import * as migration_20261231_171635_sklep_firma from './20261231_171635_sklep_firma';
import * as migration_20270101_030131_symbol_producenta from './20270101_030131_symbol_producenta';
import * as migration_20270101_071808_wymiary_orientacyjne_poczta from './20270101_071808_wymiary_orientacyjne_poczta';

export const migrations = [
  {
    up: migration_20261112_141416_start.up,
    down: migration_20261112_141416_start.down,
    name: '20261112_141416_start',
  },
  {
    up: migration_20261126_220512_konfigurator.up,
    down: migration_20261126_220512_konfigurator.down,
    name: '20261126_220512_konfigurator',
  },
  {
    up: migration_20261126_235533_toptextil.up,
    down: migration_20261126_235533_toptextil.down,
    name: '20261126_235533_toptextil',
  },
  {
    up: migration_20261128_041758_edycje.up,
    down: migration_20261128_041758_edycje.down,
    name: '20261128_041758_edycje',
  },
  {
    up: migration_20261228_001631_sklep.up,
    down: migration_20261228_001631_sklep.down,
    name: '20261228_001631_sklep',
  },
  {
    up: migration_20261228_041957_opinie.up,
    down: migration_20261228_041957_opinie.down,
    name: '20261228_041957_opinie',
  },
  {
    up: migration_20261228_061504_odstapienie.up,
    down: migration_20261228_061504_odstapienie.down,
    name: '20261228_061504_odstapienie',
  },
  {
    up: migration_20261228_082928_stale_wymiary.up,
    down: migration_20261228_082928_stale_wymiary.down,
    name: '20261228_082928_stale_wymiary',
  },
  {
    up: migration_20261228_181730_pelna_oferta.up,
    down: migration_20261228_181730_pelna_oferta.down,
    name: '20261228_181730_pelna_oferta',
  },
  {
    up: migration_20261229_233445_prawdziwe_meble.up,
    down: migration_20261229_233445_prawdziwe_meble.down,
    name: '20261229_233445_prawdziwe_meble',
  },
  {
    up: migration_20261229_235854_produkcja.up,
    down: migration_20261229_235854_produkcja.down,
    name: '20261229_235854_produkcja',
  },
  {
    up: migration_20261230_001102_kalendarz_i_odwiedziny.up,
    down: migration_20261230_001102_kalendarz_i_odwiedziny.down,
    name: '20261230_001102_kalendarz_i_odwiedziny',
  },
  {
    up: migration_20261230_003526_biuro.up,
    down: migration_20261230_003526_biuro.down,
    name: '20261230_003526_biuro',
  },
  {
    up: migration_20261230_010122_materace.up,
    down: migration_20261230_010122_materace.down,
    name: '20261230_010122_materace',
  },
  {
    up: migration_20261230_013422_materace_wysokosc.up,
    down: migration_20261230_013422_materace_wysokosc.down,
    name: '20261230_013422_materace_wysokosc',
  },
  {
    up: migration_20261231_171635_sklep_firma.up,
    down: migration_20261231_171635_sklep_firma.down,
    name: '20261231_171635_sklep_firma',
  },
  {
    up: migration_20270101_030131_symbol_producenta.up,
    down: migration_20270101_030131_symbol_producenta.down,
    name: '20270101_030131_symbol_producenta',
  },
  {
    up: migration_20270101_071808_wymiary_orientacyjne_poczta.up,
    down: migration_20270101_071808_wymiary_orientacyjne_poczta.down,
    name: '20270101_071808_wymiary_orientacyjne_poczta'
  },
];
