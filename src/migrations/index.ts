import * as migration_20261121_142711_initial from './20261121_142711_initial';
import * as migration_20261122_235514_posts_and_categories from './20261122_235514_posts_and_categories';

export const migrations = [
  {
    up: migration_20261121_142711_initial.up,
    down: migration_20261121_142711_initial.down,
    name: '20261121_142711_initial',
  },
  {
    up: migration_20261122_235514_posts_and_categories.up,
    down: migration_20261122_235514_posts_and_categories.down,
    name: '20261122_235514_posts_and_categories'
  },
];
