import atlas0 from '../../public/assets/atlases/items-arthur.json' with { type: 'json' };
import atlas1 from '../../public/assets/atlases/items-general.json' with { type: 'json' };

export const itemAtlases = [
  { key: 'items-arthur', pool: 'arthur', path: 'atlases/items-arthur.png', atlas: atlas0 },
  { key: 'items-general', pool: 'general', path: 'atlases/items-general.png', atlas: atlas1 },
];
