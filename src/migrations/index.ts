import * as migration_20261121_142711_initial from './20261121_142711_initial';
import * as migration_20261122_235514_posts_and_categories from './20261122_235514_posts_and_categories';
import * as migration_20261123_001602_post_images from './20261123_001602_post_images';
import * as migration_20261123_004042_category_order from './20261123_004042_category_order';
import * as migration_20261123_230016_category_old_addresses from './20261123_230016_category_old_addresses';
import * as migration_20261124_210727_blocks from './20261124_210727_blocks';
import * as migration_20261124_212447_block_location_from_map from './20261124_212447_block_location_from_map';
import * as migration_20261124_215648_widgets_and_readings from './20261124_215648_widgets_and_readings';
import * as migration_20261202_200907_staff_access_and_social_links from './20261202_200907_staff_access_and_social_links';
import * as migration_20261202_204220_reader_counts from './20261202_204220_reader_counts';
import * as migration_20261202_205438_posts_trash from './20261202_205438_posts_trash';
import * as migration_20261202_211810_category_description from './20261202_211810_category_description';
import * as migration_20261202_214959_blocks_trash from './20261202_214959_blocks_trash';
import * as migration_20261202_220302_email_login from './20261202_220302_email_login';
import * as migration_20261202_224030_post_form from './20261202_224030_post_form';
import * as migration_20261202_230723_image_wide_size from './20261202_230723_image_wide_size';

export const migrations = [
  {
    up: migration_20261121_142711_initial.up,
    down: migration_20261121_142711_initial.down,
    name: '20261121_142711_initial',
  },
  {
    up: migration_20261122_235514_posts_and_categories.up,
    down: migration_20261122_235514_posts_and_categories.down,
    name: '20261122_235514_posts_and_categories',
  },
  {
    up: migration_20261123_001602_post_images.up,
    down: migration_20261123_001602_post_images.down,
    name: '20261123_001602_post_images',
  },
  {
    up: migration_20261123_004042_category_order.up,
    down: migration_20261123_004042_category_order.down,
    name: '20261123_004042_category_order',
  },
  {
    up: migration_20261123_230016_category_old_addresses.up,
    down: migration_20261123_230016_category_old_addresses.down,
    name: '20261123_230016_category_old_addresses',
  },
  {
    up: migration_20261124_210727_blocks.up,
    down: migration_20261124_210727_blocks.down,
    name: '20261124_210727_blocks',
  },
  {
    up: migration_20261124_212447_block_location_from_map.up,
    down: migration_20261124_212447_block_location_from_map.down,
    name: '20261124_212447_block_location_from_map',
  },
  {
    up: migration_20261124_215648_widgets_and_readings.up,
    down: migration_20261124_215648_widgets_and_readings.down,
    name: '20261124_215648_widgets_and_readings',
  },
  {
    up: migration_20261202_200907_staff_access_and_social_links.up,
    down: migration_20261202_200907_staff_access_and_social_links.down,
    name: '20261202_200907_staff_access_and_social_links',
  },
  {
    up: migration_20261202_204220_reader_counts.up,
    down: migration_20261202_204220_reader_counts.down,
    name: '20261202_204220_reader_counts',
  },
  {
    up: migration_20261202_205438_posts_trash.up,
    down: migration_20261202_205438_posts_trash.down,
    name: '20261202_205438_posts_trash',
  },
  {
    up: migration_20261202_211810_category_description.up,
    down: migration_20261202_211810_category_description.down,
    name: '20261202_211810_category_description',
  },
  {
    up: migration_20261202_214959_blocks_trash.up,
    down: migration_20261202_214959_blocks_trash.down,
    name: '20261202_214959_blocks_trash',
  },
  {
    up: migration_20261202_220302_email_login.up,
    down: migration_20261202_220302_email_login.down,
    name: '20261202_220302_email_login',
  },
  {
    up: migration_20261202_224030_post_form.up,
    down: migration_20261202_224030_post_form.down,
    name: '20261202_224030_post_form',
  },
  {
    up: migration_20261202_230723_image_wide_size.up,
    down: migration_20261202_230723_image_wide_size.down,
    name: '20261202_230723_image_wide_size'
  },
];
