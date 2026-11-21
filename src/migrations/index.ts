import * as migration_20261121_142711_initial from './20261121_142711_initial';

export const migrations = [
  {
    up: migration_20261121_142711_initial.up,
    down: migration_20261121_142711_initial.down,
    name: '20261121_142711_initial'
  },
];
