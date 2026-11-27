// Decorations that can be bought with Shells. `stage` = growth stage that unlocks it.
// layer: land (on the island) | sea (on the water) | sky
// size: thumbnail framing (s / m / l / xl)
export const GROUPS = ['植物', '岩と道', '家具と道具', '建物', '動物', '空と海'];

export const ITEMS = [
  { id: 'grass', name: '草むら', price: 5, stage: 0, layer: 'land', group: '植物', size: 's' },
  { id: 'flower_pink', name: '花（もも色）', price: 10, stage: 0, layer: 'land', group: '植物', size: 's' },
  { id: 'flower_yellow', name: '花（きいろ）', price: 10, stage: 0, layer: 'land', group: '植物', size: 's' },
  { id: 'flower_violet', name: '花（すみれ色）', price: 10, stage: 1, layer: 'land', group: '植物', size: 's' },
  { id: 'bush', name: '茂み', price: 15, stage: 1, layer: 'land', group: '植物', size: 's' },
  { id: 'sapling', name: '若木', price: 20, stage: 1, layer: 'land', group: '植物', size: 'm' },
  { id: 'tree_round', name: '丸い木', price: 40, stage: 2, layer: 'land', group: '植物', size: 'l' },
  { id: 'tree_pine', name: '針葉樹', price: 40, stage: 2, layer: 'land', group: '植物', size: 'l' },
  { id: 'tree_fruit', name: '実のなる木', price: 70, stage: 3, layer: 'land', group: '植物', size: 'l' },
  { id: 'tree_blossom', name: '花咲く木', price: 90, stage: 4, layer: 'land', group: '植物', size: 'l' },
  { id: 'rock', name: '岩', price: 15, stage: 0, layer: 'land', group: '岩と道', size: 's' },
  { id: 'rock_big', name: '大きな岩', price: 30, stage: 2, layer: 'land', group: '岩と道', size: 'm' },
  { id: 'path', name: '飛び石の小道', price: 8, stage: 1, layer: 'land', group: '岩と道', size: 's' },
  { id: 'fence', name: '木の柵', price: 20, stage: 2, layer: 'land', group: '岩と道', size: 'm' },
  { id: 'bench', name: 'ベンチ', price: 80, stage: 1, layer: 'land', group: '家具と道具', size: 'm' },
  { id: 'lantern', name: 'ランタン', price: 60, stage: 2, layer: 'land', group: '家具と道具', size: 'm' },
  { id: 'garden', name: '小さな畑', price: 90, stage: 2, layer: 'land', group: '家具と道具', size: 'm' },
  { id: 'table', name: 'テーブルと椅子', price: 100, stage: 3, layer: 'land', group: '家具と道具', size: 'm' },
  { id: 'campfire', name: '焚き火', price: 120, stage: 3, layer: 'land', group: '家具と道具', size: 'm' },
  { id: 'hut', name: '小屋', price: 300, stage: 3, layer: 'land', group: '建物', size: 'l' },
  { id: 'well', name: '井戸', price: 200, stage: 4, layer: 'land', group: '建物', size: 'm' },
  { id: 'house', name: '家', price: 600, stage: 5, layer: 'land', group: '建物', size: 'xl' },
  { id: 'windmill', name: '風車', price: 500, stage: 5, layer: 'land', group: '建物', size: 'xl' },
  { id: 'lighthouse', name: '灯台', price: 800, stage: 6, layer: 'land', group: '建物', size: 'xl' },
  { id: 'rabbit', name: 'うさぎ', price: 150, stage: 3, layer: 'land', group: '動物', size: 's' },
  { id: 'cat', name: 'ねこ', price: 180, stage: 4, layer: 'land', group: '動物', size: 's' },
  { id: 'deer', name: 'しか', price: 250, stage: 6, layer: 'land', group: '動物', size: 'm' },
  { id: 'duck', name: 'かも', price: 120, stage: 4, layer: 'sea', group: '動物', size: 's' },
  { id: 'cloud', name: '雲', price: 30, stage: 0, layer: 'sky', group: '空と海', size: 'l' },
  { id: 'bird', name: '鳥', price: 50, stage: 2, layer: 'sky', group: '空と海', size: 's' },
  { id: 'lily', name: '睡蓮', price: 25, stage: 1, layer: 'sea', group: '空と海', size: 's' },
  { id: 'boat', name: '小舟', price: 150, stage: 2, layer: 'sea', group: '空と海', size: 'm' },
  { id: 'pier', name: '桟橋', price: 200, stage: 3, layer: 'sea', group: '空と海', size: 'l' },
];
export const itemById = (id) => ITEMS.find((i) => i.id === id);
