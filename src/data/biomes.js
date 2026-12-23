// Places. The layer list describes what surrounds the area: mountains, hills, sea, forest.
// shape decides where land and water lie: see makeHeight() in gfx/terrain.js.
const sea = (c, p = 0.12) => ({ kind: 'sea', p, y: 0, c });
export const BIOMES = {
  tundra: {
    sky: ['#5d9bc6', '#a5cadb', '#e6ebe2'], water: '#4d8296', shape: 'coast',
    layers: [{ kind: 'mountains', p: 0.1, y: -30, amp: 200, c: '#7d8fa3', snow: 0.35, f: 0.0022 }, sea('#7fa9b8', 0.14), { kind: 'ice', p: 0.24, y: 0, c: '#dfeaf0' }, { kind: 'hills', p: 0.45, y: -26, amp: 90, c: '#93945f', dots: '#77804f' }],
    ground: ['#97924f', '#6f6a45', '#4f4a3a'], plants: [['tundraflowers', 7], ['cotton', 5], ['tussock', 4], ['dwarfwillow', 4], ['rock', 1.5]],
  },
  tundracliff: {
    sky: ['#6aa1c9', '#b2cdd8', '#ecebdd'], water: '#5b8491', shape: 'river',
    layers: [{ kind: 'hills', p: 0.12, y: -16, amp: 70, c: '#93a08a' }, { kind: 'hills', p: 0.3, y: -20, amp: 90, c: '#8c9360', dots: '#6f7c4c' }, { kind: 'cliffs', p: 0.5, y: -40, amp: 70, c: '#b39a70' }],
    ground: ['#8f9050', '#a98f62', '#7a6648'], plants: [['dwarfwillow', 7], ['cotton', 5], ['tussock', 4], ['tundraflowers', 6], ['rock', 0.6]],
  },
  ocean: {
    sky: ['#3f7fae', '#8fbad0', '#dbe6e4'], water: '#1f5f7d', shape: 'sea',
    layers: [sea('#4f8aa3', 0.08), sea('#3a7690', 0.22), sea('#2d6782', 0.45)],
    ground: ['#33525c', '#22404a', '#152d36'], plants: [], float: [['log', 0.35], ['buoy', 0.12]],
  },
  oceanwarm: {
    sky: ['#2f86bd', '#7fc3dc', '#e8efdf'], water: '#1b7f9c', shape: 'sea',
    layers: [sea('#4aa3bd', 0.08), sea('#3592b0', 0.22), sea('#26809f', 0.45)],
    ground: ['#3d6a70', '#2a525a', '#183840'], plants: [], float: [['log', 0.45]],
  },
  oceanwild: {
    sky: ['#54758c', '#92a9b3', '#d3d9d4'], water: '#2b5665', shape: 'sea', swell: 2.2, wind: 1.6,
    layers: [sea('#5f818c', 0.08), sea('#4b707c', 0.22), sea('#3b626f', 0.45)],
    ground: ['#33525c', '#22404a', '#152d36'], plants: [], float: [['log', 0.35]],
  },
  packice: {
    sky: ['#6aa6cf', '#b9d8e4', '#f4efe2'], water: '#2f6d86', shape: 'sea',
    layers: [{ kind: 'mountains', p: 0.06, y: -10, amp: 120, c: '#b4c7d6', snow: 0.0, f: 0.0024 }, sea('#6d9fb3', 0.1), { kind: 'ice', p: 0.2, y: 0, c: '#eef4f6', big: true }, sea('#4b879f', 0.34), { kind: 'ice', p: 0.48, y: 0, c: '#f3f7f8' }],
    ground: ['#33525c', '#22404a', '#152d36'], plants: [], float: [['floe', 1.5], ['berg', 0.35]],
  },
  mudflat: {
    sky: ['#6f9dba', '#b7ccd0', '#efe6d2'], water: '#6a8a8f', shape: 'flat',
    layers: [{ kind: 'hills', p: 0.1, y: -12, amp: 50, c: '#93a3a6' }, sea('#9db4b8', 0.18), { kind: 'flats', p: 0.36, y: 2, c: '#a5998a' }],
    ground: ['#9a8c7a', '#7a6d5e', '#574d44'], wet: true, plants: [['tussock', 1.2], ['driftwood', 0.35], ['post', 0.3]],
  },
  bay: {
    sky: ['#4f96c4', '#a3cedd', '#f2ead4'], water: '#3f8f9c', shape: 'flat',
    layers: [{ kind: 'hills', p: 0.08, y: -20, amp: 110, c: '#7d98a3' }, { kind: 'forest', p: 0.2, y: -14, amp: 40, c: '#6d8a6a', tree: 'round' }, sea('#6fa9b3', 0.28), { kind: 'flats', p: 0.42, y: 2, c: '#c0ab86' }],
    ground: ['#b8a27c', '#947f60', '#6b5b47'], wet: true, plants: [['tussock', 1.5], ['driftwood', 0.5], ['post', 0.3], ['rock', 0.5]],
  },
  maplewood: {
    sky: ['#5ea0cc', '#a9d0dd', '#f1ecd6'], water: '#4c7f82', shape: 'lake',
    layers: [{ kind: 'hills', p: 0.1, y: -24, amp: 120, c: '#7f9f9a' }, { kind: 'forest', p: 0.24, y: -30, amp: 60, c: '#648a5c', tree: 'mixed' }, { kind: 'forest', p: 0.48, y: -34, amp: 50, c: '#557d42', tree: 'round' }],
    ground: ['#7fa049', '#5f6f3c', '#4a4230'], plants: [['maple', 1.8], ['birch', 0.7], ['spruce', 0.7], ['bush', 1.6], ['grass', 9], ['poppies', 2], ['rock', 0.4], ['fence', 0.25]],
  },
  appalachia: {
    sky: ['#6fa2c4', '#b8cbd3', '#f0dfc4'], water: '#54777a', shape: 'river',
    layers: [{ kind: 'hills', p: 0.07, y: -80, amp: 190, c: '#8298b0' }, { kind: 'hills', p: 0.15, y: -50, amp: 160, c: '#6d8798' }, { kind: 'forest', p: 0.3, y: -40, amp: 90, c: '#7b8450', tree: 'round', autumn: true }, { kind: 'forest', p: 0.52, y: -30, amp: 60, c: '#8a7a40', tree: 'round', autumn: true }],
    ground: ['#8c9348', '#6d6238', '#4c4130'], plants: [['oak', 1.7, '#b8823a'], ['maple', 0.9], ['spruce', 0.6], ['bush', 2, '#9a8340'], ['grass', 8], ['rock', 0.9]],
  },
  dunecoast: {
    sky: ['#4a9ac8', '#a4d2dd', '#f4ead0'], water: '#3a8fa3', shape: 'coast',
    layers: [sea('#67adbd', 0.08), sea('#4d9db0', 0.2), { kind: 'dunes', p: 0.42, y: -8, amp: 56, c: '#d8c695', grass: '#9fa662' }],
    ground: ['#dfcc9c', '#c4ab7a', '#9a8059'], plants: [['tallgrass', 6, '#b3b069'], ['bush', 1.6, '#7f9455'], ['pine', 0.6], ['driftwood', 0.5], ['post', 0.3]],
  },
  oakscrub: {
    sky: ['#4f9fcb', '#a9d3da', '#f5e8ca'], water: '#4a93a0', shape: 'lake',
    layers: [sea('#79b3bd', 0.1), { kind: 'forest', p: 0.26, y: -14, amp: 30, c: '#7c9460', tree: 'round' }, { kind: 'village', p: 0.46, y: -16, c: '#dccfb8' }],
    ground: ['#a3a159', '#8a7a4a', '#665638'], plants: [['oak', 1.6, '#6c8648'], ['bush', 2.6, '#7c9450'], ['palm', 0.6], ['grass', 7, '#a5a456'], ['fence', 0.4], ['house', 0.18]],
  },
  tropicwood: {
    sky: ['#3f98c2', '#99d0d6', '#f7ecc9'], water: '#4c8f82', shape: 'river',
    layers: [{ kind: 'mountains', p: 0.08, y: -50, amp: 230, c: '#6f94a3', snow: 2, f: 0.0026 }, { kind: 'forest', p: 0.22, y: -40, amp: 80, c: '#5f8f62', tree: 'round' }, { kind: 'forest', p: 0.48, y: -30, amp: 60, c: '#4f8349', tree: 'palm' }],
    ground: ['#8a9c48', '#7a6a3f', '#54452f'], plants: [['kapok', 0.7, '#5a8c46'], ['palm', 1.1], ['broadleaf', 3], ['bush', 2.4, '#5d8f45'], ['grass', 6], ['acacia', 0.5, '#7f9a45']],
  },
  steppelake: {
    sky: ['#3f86bd', '#93bfd6', '#ece6d3'], water: '#3f7f9a', shape: 'lake',
    layers: [{ kind: 'mountains', p: 0.07, y: -40, amp: 200, c: '#8094a8', snow: 0.55, f: 0.002 }, { kind: 'hills', p: 0.2, y: -40, amp: 130, c: '#a29d6b' }, { kind: 'hills', p: 0.44, y: -24, amp: 80, c: '#a8a160', dots: '#8a8a52' }],
    ground: ['#a8a154', '#82784a', '#5c523c'], plants: [['grass', 11, '#a9a955'], ['tussock', 4], ['rock', 1.2], ['tundraflowers', 3], ['reeds', 1]],
  },
  plateau: {
    sky: ['#2766a8', '#74a9d0', '#e3e4d9'], water: '#2f77a0', shape: 'lake', thin: true,
    layers: [{ kind: 'mountains', p: 0.05, y: -60, amp: 300, c: '#7a90ab', snow: 0.2, f: 0.0019 }, { kind: 'mountains', p: 0.13, y: -30, amp: 170, c: '#8c8a86', snow: 0.62, f: 0.0026 }, { kind: 'hills', p: 0.36, y: -20, amp: 90, c: '#b09a6c' }],
    ground: ['#b8a268', '#8f7a54', '#665741'], plants: [['grass', 8, '#c0aa62'], ['tussock', 3], ['rock', 2]],
  },
  ricefield: {
    sky: ['#6fa6c4', '#bcd0cf', '#f6e4c0'], water: '#6a9490', shape: 'flat',
    layers: [{ kind: 'hills', p: 0.08, y: -14, amp: 60, c: '#96a8a3' }, { kind: 'forest', p: 0.22, y: -14, amp: 26, c: '#7c9668', tree: 'palm' }, sea('#a3bdb8', 0.32), { kind: 'flats', p: 0.46, y: 0, c: '#a5ac62' }],
    ground: ['#a3ac54', '#7d7447', '#57503a'], wet: true, plants: [['reeds', 2], ['grass', 9, '#a4b354'], ['palm', 0.6], ['post', 0.4]],
  },
  newengland: {
    sky: ['#5499c6', '#a5cddb', '#f0e9d6'], water: '#3d7c91', shape: 'lake',
    layers: [sea('#7aa9b7', 0.1), { kind: 'forest', p: 0.24, y: -14, amp: 30, c: '#6d8a68', tree: 'pine' }, { kind: 'reedband', p: 0.48, y: -6, c: '#a3a35c' }],
    ground: ['#8f9c50', '#8a7c55', '#5f5440'], plants: [['pine', 1.4], ['platform', 0.35], ['reeds', 2.4], ['tallgrass', 5, '#a9a75c'], ['bush', 1.4], ['rock', 0.6], ['house', 0.15]],
  },
  flats: {
    sky: ['#2f93cb', '#86d0e0', '#eef0da'], water: '#2fb0b4', shape: 'island',
    layers: [sea('#58bccb', 0.08), sea('#48c0c2', 0.24), { kind: 'forest', p: 0.42, y: -4, amp: 14, c: '#6f9c68', tree: 'palm' }],
    ground: ['#efe0b6', '#d8c08c', '#a88f66'], plants: [['palm', 1.8], ['mangrove', 1.6], ['bush', 1.4, '#7d9a55'], ['tallgrass', 3, '#b5b46c'], ['driftwood', 0.6]],
  },
  mangrovebay: {
    sky: ['#4597be', '#9dcfd4', '#f5ecd0'], water: '#4f8f84', shape: 'lake',
    layers: [{ kind: 'mountains', p: 0.08, y: -30, amp: 150, c: '#7898a3', snow: 2, f: 0.003 }, { kind: 'forest', p: 0.2, y: -16, amp: 40, c: '#5f8f66', tree: 'palm' }, sea('#6fa9a0', 0.34)],
    ground: ['#8c9450', '#6f6244', '#4a4032'], plants: [['mangrove', 3], ['palm', 1.2], ['bush', 2], ['grass', 6], ['post', 0.4]],
  },
  dryisland: {
    sky: ['#3a93c4', '#9ad2dc', '#fbe9c8'], water: '#2f9aa8', shape: 'island',
    layers: [sea('#57aebd', 0.08), sea('#439fb1', 0.26), { kind: 'cliffs', p: 0.44, y: -10, amp: 50, c: '#c0986c' }],
    ground: ['#cfa978', '#b0855c', '#7d5f47'], plants: [['cactus', 1.6], ['thorn', 3], ['rock', 2.4], ['stack', 0.2, '#a88060'], ['driftwood', 0.4]],
  },
  rainforest: {
    sky: ['#5fa0ab', '#a9cdbf', '#eeeccb'], water: '#7a7a4a', shape: 'river', mist: true,
    layers: [{ kind: 'forest', p: 0.1, y: -60, amp: 90, c: '#7fa391', tree: 'round' }, { kind: 'forest', p: 0.26, y: -50, amp: 80, c: '#5a8c66', tree: 'palm' }, { kind: 'forest', p: 0.5, y: -50, amp: 70, c: '#3f7449', tree: 'round' }],
    ground: ['#5f7c3a', '#6d5636', '#4a3a2a'], plants: [['kapok', 1.7], ['palm', 1.1], ['broadleaf', 5], ['bush', 2.4, '#4c8444'], ['grass', 4, '#5f8c3f']],
  },
  villagefield: {
    sky: ['#5a9fce', '#a7cfde', '#f3ecd6'], water: '#5f8a8c', shape: 'pond',
    layers: [{ kind: 'hills', p: 0.09, y: -20, amp: 80, c: '#8aa79c' }, { kind: 'fields', p: 0.24, y: -20, amp: 60, c: '#9fae62' }, { kind: 'village', p: 0.48, y: -20, c: '#e2d6bf' }],
    ground: ['#84a64c', '#6f7040', '#4c4433'], plants: [['house', 0.55], ['tower', 0.14], ['oak', 0.6], ['poplar', 0.6], ['willow', 0.3], ['fence', 0.5], ['grass', 9], ['poppies', 5], ['bush', 0.8]],
  },
  strait: {
    sky: ['#5c9cc6', '#b0ced6', '#f8e3c4'], water: '#3a7a92', shape: 'strait',
    layers: [{ kind: 'hills', p: 0.08, y: -30, amp: 110, c: '#8a9fa8' }, { kind: 'village', p: 0.22, y: -46, c: '#d8c8b4', dense: true }, sea('#5d98ab', 0.34)],
    ground: ['#a3a05c', '#94835a', '#6b5d47'], plants: [['house', 0.6], ['tower', 0.3], ['pine', 0.8], ['bush', 1.6, '#808c54'], ['grass', 6, '#a8a55c'], ['rock', 0.7]],
  },
  straitwild: {
    sky: ['#4a86ac', '#a3c3cc', '#f4e1c2'], water: '#33708a', shape: 'coast', wind: 1.4,
    layers: [{ kind: 'mountains', p: 0.07, y: -10, amp: 170, c: '#8296a6', snow: 2, f: 0.002 }, sea('#5d93a8', 0.16), { kind: 'hills', p: 0.4, y: -30, amp: 110, c: '#9a9a66', dots: '#76804f' }],
    ground: ['#a8a15c', '#927d56', '#6a5a44'], plants: [['holmoak', 0.9], ['bush', 3, '#7d8a50'], ['rock', 2], ['tallgrass', 5, '#bda963'], ['thorn', 1]],
  },
  valley: {
    sky: ['#5aa0c8', '#b3cfd0', '#f8e4bc'], water: '#568f92', shape: 'pond',
    layers: [{ kind: 'mountains', p: 0.08, y: -40, amp: 170, c: '#b09c8c', snow: 2, f: 0.0022 }, { kind: 'fields', p: 0.24, y: -18, amp: 40, c: '#b0aa62' }, { kind: 'forest', p: 0.48, y: -12, amp: 18, c: '#7f9458', tree: 'palm' }],
    ground: ['#b0a558', '#947c4e', '#6b573d'], plants: [['palm', 1.6], ['olive', 0.9], ['reeds', 1.4], ['grass', 7, '#b3ab58'], ['bush', 1.2, '#8a9450'], ['pylon', 0.16]],
  },
  desertcoast: {
    sky: ['#4f98c0', '#b9d2cc', '#fbdfb4'], water: '#2f98a6', shape: 'coast',
    layers: [{ kind: 'mountains', p: 0.08, y: -30, amp: 200, c: '#b58a78', snow: 2, f: 0.0026 }, sea('#5fb0b6', 0.16), { kind: 'dunes', p: 0.42, y: -10, amp: 70, c: '#d8ac74' }],
    ground: ['#ddb47c', '#c09060', '#8f6a4a'], plants: [['thorn', 1.8], ['rock', 2], ['palm', 0.5], ['tallgrass', 1, '#c9b070']],
  },
  saharacoast: {
    sky: ['#5f9cba', '#c9d2c0', '#fbdcac'], water: '#3a8c9c', shape: 'coast', wind: 1.2,
    layers: [{ kind: 'dunes', p: 0.1, y: -14, amp: 80, c: '#d2ac80' }, { kind: 'dunes', p: 0.26, y: -10, amp: 90, c: '#dcb079' }, { kind: 'dunes', p: 0.5, y: -8, amp: 90, c: '#e0b070' }],
    ground: ['#e4b878', '#c8955c', '#966b48'], plants: [['thorn', 1.2], ['rock', 1.2], ['tallgrass', 0.8, '#c9b070']],
  },
  savanna: {
    sky: ['#4f97c4', '#b3cfcc', '#fbe2b0'], water: '#6a8c80', shape: 'pond',
    layers: [{ kind: 'hills', p: 0.08, y: -10, amp: 60, c: '#a3a08c' }, { kind: 'savannaline', p: 0.24, y: -8, c: '#c3aa66' }, { kind: 'savannaline', p: 0.48, y: -8, c: '#c9a956', near: true }],
    ground: ['#cba952', '#a37a45', '#744f36'], plants: [['acacia', 1.5], ['termite', 0.6], ['tallgrass', 10, '#d0ae58'], ['bush', 1, '#94944e'], ['rock', 0.4], ['thorn', 0.8]],
  },
  greensavanna: {
    sky: ['#5a9fc0', '#b5d2c6', '#f4e6b8'], water: '#6f8f7a', shape: 'pond',
    layers: [{ kind: 'hills', p: 0.08, y: -10, amp: 60, c: '#93a58c' }, { kind: 'savannaline', p: 0.24, y: -8, c: '#a3ac60' }, { kind: 'savannaline', p: 0.48, y: -8, c: '#98a850', near: true }],
    ground: ['#9dab4c', '#8f7444', '#694b34'], plants: [['acacia', 1.2], ['baobab', 0.5], ['termite', 0.4], ['tallgrass', 8, '#a9b052'], ['bush', 1.6, '#7c9448'], ['palm', 0.3]],
  },
  woodland: {
    sky: ['#639fb8', '#b5d0c2', '#f6e6bc'], water: '#5f8674', shape: 'river',
    layers: [{ kind: 'hills', p: 0.08, y: -26, amp: 90, c: '#8aa394' }, { kind: 'forest', p: 0.24, y: -26, amp: 40, c: '#7a955a', tree: 'round' }, { kind: 'forest', p: 0.5, y: -24, amp: 40, c: '#6a8a48', tree: 'round' }],
    ground: ['#9ba04a', '#96643c', '#6b4530'], plants: [['oak', 1.4, '#6f9044'], ['baobab', 0.4], ['kapok', 0.4], ['palm', 0.5], ['tallgrass', 6, '#b3a852'], ['bush', 2, '#74924a'], ['termite', 0.5]],
  },
  floodplain: {
    sky: ['#5c9cc0', '#b0cfca', '#f8e2b2'], water: '#5c8878', shape: 'lake',
    layers: [{ kind: 'savannaline', p: 0.1, y: -6, c: '#a3aa74' }, sea('#8fb0a5', 0.2), { kind: 'reedband', p: 0.46, y: -6, c: '#98a052' }],
    ground: ['#a3a64c', '#8a7142', '#624a33'], plants: [['reeds', 4], ['acacia', 1], ['palm', 0.4], ['tallgrass', 7, '#aeac52'], ['termite', 0.5]],
  },
  reedfen: {
    sky: ['#6fa5c6', '#b3cfd6', '#f0ead6'], water: '#5a7f7c', shape: 'lake',
    layers: [{ kind: 'forest', p: 0.12, y: -10, amp: 24, c: '#84a08c', tree: 'round' }, { kind: 'reedband', p: 0.28, y: -10, c: '#a5a767' }, { kind: 'reedband', p: 0.5, y: -4, c: '#8f9b52' }],
    ground: ['#7f984a', '#625c3c', '#443d2f'], plants: [['reeds', 8], ['willow', 0.8], ['birch', 0.5], ['bush', 1.6], ['grass', 6], ['post', 0.4]],
  },
  povalley: {
    sky: ['#69a3c6', '#bccfcf', '#f8e6c0'], water: '#64887f', shape: 'river',
    layers: [{ kind: 'mountains', p: 0.06, y: -10, amp: 130, c: '#a3b0bd', snow: 0.5, f: 0.0026 }, { kind: 'fields', p: 0.22, y: -10, amp: 24, c: '#b5b068' }, { kind: 'village', p: 0.46, y: -12, c: '#e0cba8' }],
    ground: ['#a3a650', '#857348', '#5c4f38'], plants: [['poplar', 2.2], ['willow', 0.6], ['bush', 1.6], ['grass', 8, '#adac54'], ['poppies', 2], ['house', 0.2], ['fence', 0.3]],
  },
  dehesa: {
    sky: ['#5a9fcc', '#b0d0d8', '#f6e9c8'], water: '#5c8a8f', shape: 'pond',
    layers: [{ kind: 'mountains', p: 0.07, y: -30, amp: 160, c: '#8c9db0', snow: 0.7, f: 0.0024 }, { kind: 'fields', p: 0.22, y: -20, amp: 60, c: '#a8a75c' }, { kind: 'savannaline', p: 0.48, y: -10, c: '#a3a653', near: true, round: true }],
    ground: ['#a5a850', '#9a7a4c', '#6c5439'], plants: [['holmoak', 1.7], ['olive', 0.9], ['poppies', 5], ['grass', 7, '#adad55'], ['rock', 1], ['fence', 0.25], ['house', 0.12]],
  },
  sierra: {
    sky: ['#5a9ac8', '#b3cdd6', '#f8e5c4'], water: '#5c8a8f', shape: 'dry',
    layers: [{ kind: 'mountains', p: 0.07, y: -40, amp: 230, c: '#8a94aa', snow: 0.75, f: 0.0022 }, { kind: 'hills', p: 0.2, y: -30, amp: 110, c: '#a59a74', dots: '#7a8258' }, { kind: 'village', p: 0.46, y: -20, c: '#efe6d4' }],
    ground: ['#b3a35c', '#a07c50', '#70553d'], plants: [['holmoak', 1.6], ['olive', 1.6], ['house', 0.22], ['bush', 1.4, '#808a50'], ['tallgrass', 5, '#c4ae62'], ['rock', 1.4]],
  },
  arganwood: {
    sky: ['#5a9cc0', '#bed0ca', '#fae0b2'], water: '#3f8c9a', shape: 'coast',
    layers: [{ kind: 'mountains', p: 0.07, y: -30, amp: 200, c: '#a08c8c', snow: 0.8, f: 0.0024 }, sea('#69a9b3', 0.16), { kind: 'savannaline', p: 0.46, y: -10, c: '#c0a466', near: true, round: true }],
    ground: ['#c4a462', '#a87c50', '#765640'], plants: [['argan', 2.2], ['bush', 1.4, '#8a8a50'], ['tallgrass', 4, '#c9ae66'], ['rock', 1.6], ['thorn', 1]],
  },
  euphrates: {
    sky: ['#5b9bbf', '#bfd0c6', '#fbdfb0'], water: '#5a8a86', shape: 'river',
    layers: [{ kind: 'cliffs', p: 0.12, y: -30, amp: 70, c: '#cfab84' }, { kind: 'dunes', p: 0.26, y: -10, amp: 50, c: '#d4b07c' }, { kind: 'forest', p: 0.48, y: -8, amp: 14, c: '#84945a', tree: 'palm' }],
    ground: ['#c9ab6a', '#aa8458', '#785d43'], plants: [['palm', 1.8], ['reeds', 1.4], ['thorn', 1], ['pylon', 0.2], ['tallgrass', 2, '#c0ab68'], ['rock', 0.8], ['house', 0.15]],
  },
  redseacoast: {
    sky: ['#4a97c0', '#b0d2cf', '#fbe2b8'], water: '#239aa6', shape: 'coast',
    layers: [{ kind: 'mountains', p: 0.08, y: -30, amp: 190, c: '#a98a84', snow: 2, f: 0.0028 }, sea('#4fb2ba', 0.18), { kind: 'dunes', p: 0.44, y: -8, amp: 50, c: '#dcb682' }],
    ground: ['#e0bd86', '#c29a6a', '#8f7050'], plants: [['mangrove', 1.6], ['thorn', 1.4], ['rock', 1.2], ['palm', 0.4]],
  },
  steppewater: {
    sky: ['#5c9ac2', '#b0ccd4', '#f3e4c8'], water: '#4d8391', shape: 'lake',
    layers: [{ kind: 'hills', p: 0.09, y: -16, amp: 80, c: '#98a392' }, { kind: 'fields', p: 0.24, y: -14, amp: 36, c: '#b8a564' }, { kind: 'reedband', p: 0.48, y: -6, c: '#b0a05a' }],
    ground: ['#b0a052', '#857347', '#5c4e38'], plants: [['reeds', 4], ['birch', 0.9, '#c4a83e'], ['tallgrass', 7, '#bfa85a'], ['bush', 1, '#a08a48'], ['post', 0.3]],
  },
  caspian: {
    sky: ['#5a96bb', '#adc9d0', '#f6e2c0'], water: '#4a8a94', shape: 'coast',
    layers: [{ kind: 'mountains', p: 0.06, y: -40, amp: 270, c: '#8c9cb0', snow: 0.4, f: 0.002 }, { kind: 'fields', p: 0.22, y: -12, amp: 24, c: '#b3a766' }, sea('#7fadb3', 0.4)],
    ground: ['#b3a65c', '#8f7c4f', '#63543d'], plants: [['reeds', 3], ['bush', 1.6, '#8c8c4e'], ['tallgrass', 6, '#bfa95c'], ['pylon', 0.2], ['poplar', 0.5], ['post', 0.3]],
  },
  tussockisle: {
    sky: ['#6699b4', '#adc6c8', '#e9e4d0'], water: '#2f6c7c', shape: 'coast',
    layers: [{ kind: 'mountains', p: 0.08, y: -10, amp: 150, c: '#8298a0', snow: 0.85, f: 0.0026 }, sea('#5f909c', 0.18), { kind: 'forest', p: 0.42, y: -40, amp: 90, c: '#5c7a4c', tree: 'round' }],
    ground: ['#8c8f48', '#6b5638', '#45382a'], plants: [['tussock', 10], ['burrow', 1], ['bush', 2, '#5f7a42'], ['oak', 0.7, '#5a7a44'], ['rock', 1.2], ['broadleaf', 1]],
  },
  coldcurrent: {
    sky: ['#6b8ea3', '#aebfc4', '#e2ddcf'], water: '#2a5f70', shape: 'sea', mist: true, swell: 1.3,
    layers: [{ kind: 'mountains', p: 0.05, y: -6, amp: 110, c: '#9fb0ba', snow: 0.5, f: 0.003 }, sea('#6a929f', 0.09), sea('#4c7d8c', 0.24), sea('#3a6c7c', 0.46)],
    ground: ['#33525c', '#22404a', '#152d36'], plants: [], float: [['buoy', 0.3], ['log', 0.4]],
  },
  highpass: {
    sky: ['#1d4f8f', '#5f97c4', '#d5dfe2'], water: '#2f77a0', shape: 'dry', thin: true,
    layers: [{ kind: 'mountains', p: 0.05, y: -40, amp: 420, c: '#6f88a8', snow: 0.05, f: 0.0019 }, { kind: 'mountains', p: 0.14, y: 0, amp: 340, c: '#5f7590', snow: 0.12, f: 0.0024 }, { kind: 'mountains', p: 0.3, y: 40, amp: 260, c: '#56677c', snow: 0.2, f: 0.003 }],
    ground: ['#e9eef1', '#8a929a', '#5a636c'], plants: [['rock', 2]],
  },
};
