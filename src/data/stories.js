// The life of each bird: nest, lessons, stops with their missions, and the flights between them.
// Facts (routes, neighbours, food, dangers) follow data/roster.json, which carries the sources.

// ---- missions
const eat = (f, n, t, d) => ({ k: 'eat', f: [].concat(f), n, t, d });
const friend = (id, t, d) => ({ k: 'friend', id, t, d });
const see = (n, t, d) => ({ k: 'see', n, t, d });
const follow = (id, t, d) => ({ k: 'follow', id, t, d });
const evade = (id, t, d, n = 2) => ({ k: 'evade', id, t, d, n });
const raid = (id, t, d) => ({ k: 'raid', id, t, d, n: 3 });
const storm = (t, d) => ({ k: 'storm', t, d });
const rings = (n, t, d, how = 'fly') => ({ k: 'rings', n, t, d, how });
const climb = (h, t, d) => ({ k: 'climb', h, t, d });
const fuel = (t, d) => ({ k: 'fuel', t, d });
const rest = (t, d) => ({ k: 'rest', t, d });

// ---- flights. over: [share of the way, terrain, colours of a biome]
const leg = (len, over, o) => ({ len, over, ...o });

export const ORDER = ['arctic-tern', 'ruby-throated-hummingbird', 'bar-headed-goose', 'osprey', 'white-stork', 'bar-tailed-godwit', 'common-cuckoo', 'tundra-peregrine', 'scops-owl', 'sooty-shearwater'];

export const STORIES = {
  'arctic-tern': {
    look: 'arcticTern', ring: '#e2362a', npc: 'tern', call: 'tern', chickCall: 'ternChick', tag: 'Pole to pole and back',
    nest: { kind: 'scrape', rear: 'fed', sibs: 1, meal: 'small fish', model: 'smallfish', egg: ['#a89a6a', '#3e3324'] },
    beg: [[0, 0.3], [0.7, 0.3], [1.4, 0.3], [2.1, 0.3]],
    voice: [[[0, 0.55]], [[0, 0.3], [0.7, 0.55]], [[0, 0.3], [0.6, 0.3], [1.2, 0.7]]],
    f: { type: 'repel', name: 'Mob', r: 12, t: 'You scream and dive at the hunter.' },
    fx: [{ mods: { reach: 1.35 }, t: 'Your plunges catch fish from further away.' }, { f: { type: 'repel', name: 'Colony strike', r: 24, t: 'You dive screaming at its head until it gives up.' }, t: 'F now drives hunters off from twice as far.' }, { flag: 'lane', t: 'Wind lanes carry you faster.' }, { mods: { energy: 1.3 }, t: 'Your food lasts longer.' }],
    stops: [
      { b: 'tundra', tod: 0.36, n: ['tern', 'tern', 'sabinesGull', 'eider'], f: [['capelin', 7], ['krill', 3], ['flies', 3]], note: 'July. The sun does not set here. Every tern on this island shouts at once, and one of them is yours.', m: [
        see(4, 'Learn your island', 'Fly to the four gold lights and learn where the shore, the ridge and the open water lie.'),
        friend('sabinesGull', 'Meet the neighbour', "A Sabine's gull nests beside the terns for safety. Land near it and call with Q when it answers."),
        eat(['capelin'], 4, 'Fish for yourself', 'Hover with S above the dark shapes in the sea, then dive with Shift.'),
        raid('arcticFox', 'Fox at the colony', 'An Arctic fox is walking to the nests. Fly straight at it. The whole colony does the same.')] },
      { b: 'ocean', tod: 0.44, n: ['corys', 'sabinesGull', 'skua'], f: [['capelin', 8], ['krill', 6]], hunters: ['skua'], note: 'Terns rest here for about 25 days. Cold and warm currents meet, and the sea is full of food.', m: [
        eat(['krill'], 14, 'Skim the surface', 'Fly low over the pink clouds of krill and pick them from the water.'),
        friend('corys', 'A bigger traveller', "A Cory's shearwater circles over the fish. Fly beside it and call."),
        evade('skua', 'The pirate', 'A long-tailed skua wants your food. When it dives, turn hard with A or D.')] },
      { b: 'oceanwarm', tod: 0.5, n: ['booby', 'tern', 'tern'], f: [['capelin', 5], ['flies', 2]], note: 'Hot, still air. This is where the flock splits: some terns follow Brazil, yours follows Africa.', m: [
        eat(['capelin'], 3, 'Thin water', 'Tropical water is clear and poor. Find the few schools there are.'),
        storm('Squall', 'A squall line is coming. Stay below the wind, close to the waves, until it has passed.'),
        fuel('Choose Africa', 'Eat until you carry enough fat for the long way south.')] },
      { b: 'oceanwild', tod: 0.62, n: ['albatross', 'corys', 'tern'], f: [['capelin', 7], ['krill', 5]], hunters: ['skua'], note: 'Forty degrees south. The wind never stops, and an albatross has not moved its wings for an hour.', m: [
        friend('albatross', 'The great glider', 'Fly beside the wandering albatross and call to it.'),
        rings(6, 'Ride the west wind', 'Pass through the rings low over the waves, where the wind lifts you.'),
        eat(['capelin', 'krill'], 8, 'Feed on the move', 'Take fish or krill. Do not stop for long.')] },
      { b: 'packice', tod: 0.32, n: ['penguin', 'penguin', 'tern', 'skua'], f: [['krill', 9], ['capelin', 4]], hunters: ['seal', 'skua'], note: 'Your second summer this year. Nobody on Earth sees more daylight than you.', m: [
        eat(['krill'], 22, 'Krill at the ice edge', 'Skim the swarms between the floes.'),
        friend('penguin', 'The bird that swims', 'An Adelie penguin floats by. Come down to the water near it and call.'),
        evade('seal', 'Under the ice', 'A leopard seal hunts here. If bubbles rise below you, climb.', 1),
        rest('Moult on the ice', 'Your worn feathers must be replaced. Rest on a floe while the new ones grow.')] },
    ],
    legs: [
      leg(1500, [[0.12, 'land', 'tundra'], [0.88, 'sea', 'ocean']], { haz: ['storm', 'raptor:skua'], flock: 1, t: 'Along Greenland and out to sea' }),
      leg(1500, [[1, 'sea', 'oceanwarm']], { haz: ['calm', 'storm'], flock: 1, t: 'Down the middle of the Atlantic' }),
      leg(1800, [[1, 'sea', 'oceanwild']], { haz: ['storm', 'raptor:skua', 'storm'], flock: 1, t: 'Past Africa' }),
      leg(1700, [[0.7, 'sea', 'oceanwild'], [0.3, 'ice', 'packice']], { haz: ['storm', 'storm'], flock: 1, t: 'Into the Southern Ocean' })],
    home: leg(2100, [[0.85, 'sea', 'ocean'], [0.15, 'land', 'tundra']], { haz: ['storm', 'raptor:skua'], flock: 1, t: 'Home on the wind, in about 40 days' }),
    end: 'You have flown about 71,000 km in one year. No animal is known to travel further. If you live to be thirty, you will cover the distance to the Moon and back almost three times.',
  },

  'ruby-throated-hummingbird': {
    look: 'rubyThroat', ring: '#d81f3c', npc: 'hummer', call: 'squeak', chickCall: 'hummerChick', tag: 'Three grams against a gulf',
    nest: { kind: 'cup', rear: 'fed', sibs: 1, meal: 'nectar and gnats', model: 'gnat', egg: ['#f6f3ea', null] },
    beg: [[0, 0.2], [0.5, 0.2], [1, 0.2], [1.5, 0.2], [2, 0.2]],
    voice: [[[0, 0.18], [0.35, 0.18], [0.7, 0.18]], [[0, 0.18], [0.35, 0.18], [0.9, 0.18], [1.25, 0.18]], [[0, 0.18], [0.3, 0.18], [0.6, 0.18], [1.2, 0.18], [1.5, 0.18]]],
    f: { type: 'dart', name: 'Dart', t: 'You are somewhere else already.' },
    fx: [{ flag: 'quickHold', t: 'You drink from flowers twice as fast.' }, { flag: 'torpor', t: 'When your energy is almost gone, your body cools and burns a third of it.' }, { mods: { fat: 40 }, t: 'You can store far more fat before a flight.' }, { flag: 'guard', f: { type: 'repel', name: 'Flower guard', r: 16, t: 'You chase the rival from your flowers.' }, t: 'F chases others away, and your flowers refill faster.' }],
    stops: [
      { b: 'maplewood', tod: 0.38, n: ['chickadee', 'chickadee', 'blueJay', 'wren'], f: [['jewelweed', 11], ['gnats', 5], ['spider', 4]], note: 'July. The nest was the size of half a walnut. Now the wood edge is yours, one flower at a time.', m: [
        see(4, 'Learn the wood edge', 'Visit the four gold lights. Remember where the flowers grow.'),
        eat(['jewelweed'], 4, 'Drink nectar', 'Fly up to an orange jewelweed, stop with S, and hold E to drink.'),
        friend('chickadee', 'The gossip of the wood', 'A chickadee knows every danger first. Hover near it and call when it answers.'),
        eat(['gnats'], 8, 'Meat with the sugar', 'Nectar is not enough. Fly through the clouds of gnats.'),
        evade('sharpShinned', 'The hawk in the leaves', 'A sharp-shinned hawk hunts small birds. Turn hard, or press F to dart away.')] },
      { b: 'appalachia', tod: 0.33, n: ['wren', 'wren', 'hummer'], f: [['cardinal', 9], ['jewelweed', 5], ['gnats', 4]], note: 'Mid-September in Tennessee. The leaves are turning, and the nights are cold enough to kill you.', m: [
        eat(['cardinal', 'jewelweed'], 5, 'Red for you', 'Cardinal flowers are made for your bill. Few insects can reach the nectar.'),
        friend('wren', 'A loud small bird', 'A Carolina wren sings from low branches. Find it and answer.'),
        rest('Survive a frosty night', 'Find the marked branch before the cold comes. You will let your body cool until morning.')] },
      { b: 'dunecoast', tod: 0.42, n: ['catbird', 'hummer', 'merlin'], f: [['salvia', 9], ['gnats', 4], ['spider', 4]], hunters: ['merlin'], note: 'Early October. The land ends here. Old birds may cross the Gulf, but most young ones follow the shore, and so will you.', m: [
        eat(['salvia'], 5, 'Coastal flowers', 'Drink from the flowers behind the dunes.'),
        friend('catbird', 'Another traveller', 'A grey catbird is waiting for the wind too. Call to it.'),
        evade('merlin', 'Falcon on the beach', 'Merlins wait where tired birds gather. Stay near the bushes.'),
        fuel('Double your weight', 'Drink until you are as round as you can be. You need it for the coast ahead.')] },
      { b: 'oakscrub', tod: 0.45, n: ['buffHummer', 'greenJay', 'buffHummer'], f: [['turkscap', 9], ['gnats', 4]], hunters: ['cat'], note: 'Corpus Christi, Texas. Gardens, feeders and more hummingbirds than you have ever seen.', m: [
        eat(['turkscap'], 5, "Turk's cap", 'Red flowers that never quite open. Your tongue fits.'),
        evade('cat', 'The quiet cat', 'A house cat watches the low flowers. When it rushes, go up.', 1),
        friend('greenJay', 'A tropical face', 'The green jay lives here all year. Ask it about the road south.')] },
      { b: 'tropicwood', tod: 0.4, n: ['oropendola', 'hummer'], f: [['heliconia', 9], ['gnats', 5]], hunters: ['batFalcon'], note: 'Veracruz. Millions of hawks pass overhead on the same road, squeezed between mountains and sea.', m: [
        eat(['heliconia'], 5, 'Tropical flowers', 'Drink from the big orange flowers by the river.'),
        storm('Wind from the north', 'A cold storm sweeps down the coast. Shelter in a bush or on a low branch until it has blown out.'),
        evade('batFalcon', 'Hunter at dusk', 'A bat falcon is faster than you in a straight line. Do not fly straight.')] },
      { b: 'tropicwood', seed: 77, tod: 0.42, n: ['cinnamonHummer', 'hummer', 'magpie'], f: [['heliconia', 11], ['gnats', 5], ['spider', 5]], hunters: ['batFalcon'], note: 'Guanacaste, Costa Rica. Dry forest, trees full of flowers, and three months of summer.', m: [
        eat(['heliconia'], 6, 'Your winter garden', 'Drink from six flowers and make this patch yours.'),
        friend('cinnamonHummer', 'The rival next door', 'A cinnamon hummingbird owns the next tree. Better to know each other.'),
        eat(['spider'], 2, 'Spider hunt', 'Pick two spiders from the ground plants. You will also need their silk one day.'),
        rest('The long winter', 'Rest at the marked branch. When you wake, the days will be growing longer.')] },
    ],
    legs: [
      leg(1200, [[1, 'land', 'maplewood']], { haz: ['raptor:sharpShinned', 'storm'], t: 'South over the forests' }),
      leg(1300, [[0.5, 'mount', 'appalachia'], [0.5, 'land', 'oakscrub']], { haz: ['storm', 'raptor:merlin'], t: 'Down from the mountains to the Gulf' }),
      leg(1400, [[1, 'coast', 'dunecoast']], { haz: ['storm', 'raptor:merlin'], t: 'Along the Gulf shore' }),
      leg(1400, [[0.6, 'coast', 'oakscrub'], [0.4, 'coast', 'tropicwood']], { haz: ['storm', 'raptor:batFalcon'], t: 'Through Mexico' }),
      leg(1300, [[1, 'mount', 'tropicwood']], { haz: ['raptor:batFalcon', 'storm'], t: 'Across the Isthmus' })],
    home: leg(2200, [[0.12, 'land', 'tropicwood'], [0.6, 'sea', 'oceanwarm'], [0.28, 'land', 'maplewood']], { haz: ['storm', 'storm'], night: 1, t: 'Spring: 800 km of open sea in one night and a day' }),
    end: 'Three grams of bird, a sea crossed without stopping, and the same jewelweed by the same lake.',
  },

  'bar-headed-goose': {
    look: 'barHeaded', ring: '#f08a24', npc: 'goose', call: 'honk', chickCall: 'gosling', tag: 'Over the roof of the world',
    nest: { kind: 'ground', rear: 'walk', sibs: 3, meal: 'young grass', food: 'grass', egg: ['#f1ede2', null] },
    voice: [[[0, 0.4], [0.7, 0.4]], [[0, 0.4], [0.7, 0.4], [1.4, 0.7]], [[0, 0.3], [0.5, 0.3], [1.2, 0.4], [1.8, 0.7]]],
    f: { type: 'repel', name: 'Hiss and charge', r: 11, t: 'You spread your wings and hiss. It backs away.' },
    fx: [{ flag: 'thin', t: 'High, thin air no longer tires you.' }, { flag: 'lane', t: 'You read the valleys: air currents carry you faster.' }, { mods: { climb: 1.25 }, t: 'You climb a quarter faster.' }, { flag: 'draft', t: 'Flying in the family line saves much more strength.' }],
    stops: [
      { b: 'steppelake', tod: 0.38, n: ['goose', 'goose', 'demoiselle', 'shelduck'], f: [['grass', 11], ['waterplants', 5]], herd: 'yak', note: 'Mongolia in June. The lake is an old lava flow. You could swim on your first day.', m: [
        see(4, 'Around the lake', 'Visit the four gold lights around the volcano lake.'),
        eat(['grass', 'waterplants'], 6, 'Graze for yourself', 'Walk onto a bright patch and hold E. A goose eats most of the day.'),
        friend('demoiselle', 'The smallest crane', 'Demoiselle cranes will cross the Himalaya too. Walk up to one and call.'),
        raid('fox', 'Fox at the nests', 'A red fox is walking to the late nests. Fly at it, as your parents did.'),
        evade('goldenEagle', 'Shadow on the grass', 'A golden eagle has chosen you. Turn hard, or land on the water.')] },
      { b: 'plateau', tod: 0.3, n: ['blackNeckedCrane', 'gull', 'goose'], f: [['sedge', 11]], herd: 'antelope', hunters: ['wolf'], note: 'Hala Lake, 4,000 metres up. The air is thin and the grass is short, but nobody disturbs you.', m: [
        eat(['sedge'], 6, 'Alpine sedges', 'Graze the sedges along the shore.'),
        friend('blackNeckedCrane', 'Crane of the plateau', 'The black-necked crane is the only crane that lives this high.'),
        evade('wolf', 'Wolf on the shore', 'Geese sleep near water for a reason. If it runs, take off.', 1),
        climb(60, 'Thin air', 'Climb to the gold light. Beat steadily, glide when your breath runs low.')] },
      { b: 'plateau', seed: 41, tod: 0.55, n: ['blackNeckedCrane', 'shelduck', 'goose'], f: [['sedge', 6], ['grain', 9]], herd: 'yak', hunters: ['dog'], note: 'The Dangqu River in October. Barley has been cut, and ice grows at the edge of the water.', m: [
        eat(['grain'], 6, 'After the harvest', 'Pick up fallen barley between the stubble.'),
        evade('dog', 'Stray dogs', 'Dogs roam the wetland. Do not let them get close.', 1),
        rest('A freezing night', 'Join the flock at the marked place. Close together, you lose less heat.')] },
      { b: 'steppewater', tod: 0.64, n: ['blackNeckedCrane', 'buzzard', 'goose'], f: [['grain', 6], ['grass', 7]], herd: 'kiang', note: 'Duoqing Lake. Behind it stands the Himalaya, white from end to end.', m: [
        fuel('Fat for the wall', 'There is nothing to eat on the other side of the ridge until you are over it. Fill up.'),
        storm('Blizzard', 'Snow comes over the pass. Get down on the ground beside the rocks or bushes and wait.'),
        rest('Wait for the cold', 'Geese cross at night, when cold air is dense and gives more lift. Sleep until then.')] },
      { b: 'ricefield', tod: 0.36, n: ['flamingo', 'duck', 'duck', 'goose'], f: [['rice', 9], ['waterplants', 7]], hunters: ['fishingCat'], note: 'Chilika Lake, India. Warm mud, flamingos, dolphins. The mountains feel like a dream.', m: [
        eat(['rice', 'waterplants'], 7, 'Rice', 'Glean the fields and dabble at the edge of the lagoon.'),
        friend('flamingo', 'Pink company', 'Walk up to a flamingo and call.'),
        evade('fishingCat', 'The cat that swims', 'A fishing cat waits at the waterline.', 1),
        rest('Winter on the lagoon', 'Rest with the flock. In March the wind turns.')] },
    ],
    legs: [
      leg(1500, [[0.55, 'land', 'steppelake'], [0.45, 'desert', 'plateau']], { haz: ['storm', 'raptor:goldenEagle'], flock: 1, t: 'Over the Gobi' }),
      leg(1500, [[1, 'mount', 'plateau']], { haz: ['storm', 'raptor:goldenEagle'], flock: 1, thin: 1, t: 'Across the plateau' }),
      leg(1100, [[1, 'mount', 'plateau']], { haz: ['storm'], flock: 1, thin: 1, t: 'Along the river valleys' }),
      leg(2100, [[0.12, 'mount', 'plateau'], [0.5, 'himalaya', 'highpass'], [0.38, 'land', 'ricefield']], { haz: ['storm', 'storm'], flock: 1, thin: 1, night: 1, t: 'The Himalaya, by night' })],
    home: leg(2200, [[0.2, 'land', 'ricefield'], [0.4, 'himalaya', 'highpass'], [0.4, 'land', 'steppelake']], { haz: ['storm', 'raptor:goldenEagle'], flock: 1, thin: 1, t: 'Back over the mountains' }),
    end: 'People need weeks to get used to air this thin. You crossed in one night, with your family beside you.',
  },

  osprey: {
    look: 'osprey', ring: '#3f8fd0', npc: 'osprey', call: 'osprey', chickCall: 'ospreyChick', tag: 'Alone across the Caribbean',
    nest: { kind: 'platform', rear: 'fed', sibs: 2, meal: 'menhaden', model: 'menhaden', egg: ['#eadfc8', '#7c3a22'] },
    beg: [[0, 0.4], [0.8, 0.4], [1.6, 0.4], [2.4, 0.4]],
    voice: [[[0, 0.25], [0.45, 0.25], [0.9, 0.25]], [[0, 0.25], [0.45, 0.25], [0.9, 0.25], [1.35, 0.5]], [[0, 0.25], [0.4, 0.25], [0.8, 0.25], [1.2, 0.25], [1.7, 0.6]]],
    f: { type: 'repel', name: 'Talons out', r: 13, t: 'You swing your talons forward. It thinks again.' },
    fx: [{ mods: { reach: 1.4 }, t: 'Your grab reaches further.' }, { flag: 'grip', t: 'Fish no longer slip out of your feet.' }, { flag: 'refract', t: 'A ring now shows where the fish really is.' }, { flag: 'shake', t: 'A plunge no longer costs you breath.' }],
    stops: [
      { b: 'newengland', tod: 0.38, n: ['osprey', 'gull', 'plover', 'blueHeron'], f: [['menhaden', 8]], note: "Martha's Vineyard. Your parents still bring fish, a little less each day.", m: [
        see(4, 'Learn the pond', 'Fly to the four gold lights around the salt pond.'),
        eat(['menhaden'], 1, 'Your first fish', 'Go up, hover with S over a dark shape, dive with Shift. Then carry the fish to a perch with E and eat.'),
        friend('blueHeron', 'The other fisher', 'A great blue heron fishes by standing still. Land near it and call.'),
        eat(['menhaden'], 2, 'Again', 'Penelope, the real bird this story follows, had about a month to practise.'),
        evade('hornedOwl', 'Owl at dusk', 'A great horned owl takes young ospreys. Do not let it get behind you.')] },
      { b: 'dunecoast', tod: 0.4, n: ['pelican', 'pelican', 'tern'], f: [['menhaden', 5], ['mullet', 6]], hunters: ['baldEagle'], note: 'The Outer Banks. You left alone. Your parents and brothers left alone too, on other days.', m: [
        eat(['mullet', 'menhaden'], 3, 'Fish the lagoon', 'The water behind the dunes is calm and shallow.'),
        evade('baldEagle', 'The thief', 'A bald eagle would rather steal than fish. Outfly it.'),
        friend('pelican', 'Another diver', 'Brown pelicans plunge too, bill first. Come close and call.')] },
      { b: 'flats', tod: 0.46, n: ['frigatebird', 'frigatebird', 'gull'], f: [['bonefish', 9]], hunters: ['frigatebird', 'shark'], note: 'The Bahamas. Water so clear that you can count the fish, and so can everyone else.', m: [
        eat(['bonefish'], 3, 'Bonefish', 'They are pale over pale sand. Look for the shadow.'),
        evade('frigatebird', 'Pirates of the air', 'Frigatebirds cannot land on water, so they rob those who can.'),
        storm('Hurricane edge', 'The outer bands of a hurricane reach the island. Shelter low in the bushes.')] },
      { b: 'mangrovebay', tod: 0.4, n: ['parrot', 'pelican'], f: [['mullet', 9]], note: 'Samana Bay, Dominican Republic. Ahead of you lie 800 km of sea without an island.', m: [
        eat(['mullet'], 2, 'Mullet in the mangroves', 'Hunt between the roots, where the water is brown.'),
        friend('parrot', 'The noisy local', 'A Hispaniolan parrot calls from the trees.'),
        fuel('Before the long night', 'Eat until you are heavy. The next flight goes through the night.')] },
      { b: 'dryisland', tod: 0.28, n: ['booby', 'booby', 'pelican'], f: [['reeffish', 8]], note: 'A dry little island off Venezuela. You made it. You are very tired.', m: [
        rest('Sleep first', 'Find the marked perch and sleep.'),
        eat(['reeffish'], 2, 'Reef fish', 'Bright fish over dark coral.'),
        friend('booby', 'The one that stays', 'Brown boobies live here all year.')] },
      { b: 'rainforest', tod: 0.42, n: ['macaw', 'macaw', 'osprey'], f: [['riverfish', 9]], hunters: ['caiman'], note: 'The Itany River in French Guiana. Penelope stayed for about 18 months. So will you.', m: [
        eat(['riverfish'], 3, 'River fish', 'The water is dark. Fish near the surface are all you will see.'),
        evade('caiman', 'Black caiman', 'It waits under low-flying birds. If bubbles rise, climb.', 1),
        friend('macaw', 'Scarlet macaw', 'Find the macaws in the tall trees and call.'),
        rest('Eighteen months', 'Rest above the river. You will leave as an adult.')] },
    ],
    legs: [
      leg(1300, [[1, 'coast', 'newengland']], { haz: ['raptor:baldEagle', 'storm'], t: 'Down the Atlantic coast' }),
      leg(1500, [[0.3, 'coast', 'dunecoast'], [0.7, 'sea', 'oceanwarm']], { haz: ['storm', 'storm'], t: 'Out to the islands' }),
      leg(1200, [[1, 'sea', 'oceanwarm']], { haz: ['storm', 'raptor:frigatebird'], t: 'Island to island' }),
      leg(1800, [[1, 'sea', 'oceanwarm']], { haz: ['storm', 'calm', 'storm'], night: 1, t: 'A night over the Caribbean' }),
      leg(1300, [[0.25, 'sea', 'oceanwarm'], [0.75, 'land', 'rainforest']], { haz: ['storm'], t: 'Into the rainforest' })],
    home: leg(2100, [[0.2, 'land', 'rainforest'], [0.5, 'sea', 'oceanwarm'], [0.3, 'coast', 'newengland']], { haz: ['storm', 'raptor:baldEagle'], t: 'North, in your second spring' }),
    end: 'Nobody showed you the way. You found a river you had never seen, and then you found your way back.',
  },

  'white-stork': {
    look: 'whiteStork', ring: '#1f8f5a', npc: 'stork', call: 'clack', chickCall: 'storkChick', tag: 'On rising air to the Serengeti',
    nest: { kind: 'roof', rear: 'fed', sibs: 2, meal: 'earthworms and frogs', model: 'worm', egg: ['#f3f0e8', null] },
    beg: [[0, 0.7], [1.2, 0.7], [2.4, 0.7]],
    voice: [[[0, 0.8]], [[0, 0.5], [0.8, 0.8]], [[0, 0.4], [0.7, 0.4], [1.4, 1]]],
    f: { type: 'repel', name: 'Bill stab', r: 11, t: 'You stab at it with your bill.' },
    fx: [{ mods: { lift: 1.35 }, t: 'Thermals carry you up faster.' }, { flag: 'thermsee', t: 'You see thermals from far away.' }, { mods: { reach: 1.4 }, t: 'Your bill strikes from further away.' }, { f: { type: 'repel', name: 'Clatter', r: 24, t: 'You throw back your head and clatter. It leaves.' }, t: 'F now scares hunters from twice as far.' }],
    stops: [
      { b: 'villagefield', tod: 0.38, n: ['stork', 'crane', 'swallow', 'swallow'], f: [['earthworm', 8], ['frog', 6], ['vole', 5]], herd: 'cow', note: 'Loburg, a village in Germany. The nest on the roof weighs more than the family that owns the house.', m: [
        see(4, 'The village from above', 'Fly to the four gold lights over the meadows.'),
        eat(['earthworm', 'frog', 'vole'], 5, 'Stalk the meadow', 'Walk slowly with Shift held. Strike with E.'),
        friend('crane', 'Tall neighbour', 'A common crane feeds in the wet field. Walk up and clatter.'),
        { k: 'thermal', h: 45, t: 'Rising air', d: 'Your wings are too big for flapping. Find the turning dust over warm ground and circle inside it to the gold light.' },
        raid('marten', 'Thief on the roof', 'A stone marten is after the last eggs of the village. Fly at it.')] },
      { b: 'strait', tod: 0.44, n: ['blackStork', 'stork', 'buzzard'], f: [['grasshopper', 9], ['frog', 4]], hunters: ['seaEagle'], note: 'The Bosphorus. In one good week, hundreds of thousands of soaring birds cross here, because it is narrow.', m: [
        eat(['grasshopper'], 5, 'Grasshoppers on the hill', 'Walk the dry slope and strike.'),
        friend('blackStork', 'The shy cousin', 'Black storks avoid villages. Approach on foot and clatter.'),
        { k: 'thermal', h: 55, t: 'Height before water', d: 'There is no lift over the sea. Gain height over the hills first.' }] },
      { b: 'valley', tod: 0.4, n: ['whitePelican', 'stork', 'stork'], f: [['frog', 6], ['locust', 6], ['vole', 4]], note: "The Bet She'an Valley. Half a million storks pass here twice a year. Pylons stand between the ponds.", m: [
        eat(['frog', 'locust', 'vole'], 5, 'Between the ponds', 'Take frogs, locusts or voles.'),
        friend('whitePelican', 'Big wings', 'White pelicans use the same thermals as you.'),
        rings(6, 'Mind the wires', 'Power lines kill more storks here than any animal. Pass through the rings, above or below the lines.')] },
      { b: 'redseacoast', tod: 0.34, n: ['steppeBuzzard', 'stork', 'stork'], f: [['locust', 4]], note: 'El Tor, Sinai. Sand, salt and the last thermals before the Red Sea.', m: [
        eat(['locust'], 2, 'Almost nothing', 'There is very little here. Two locusts are a feast.'),
        storm('Sandstorm', 'Sand comes off the desert. Sit down in the lee of a rock or bush and wait.'),
        { k: 'thermal', h: 70, t: 'The last thermal', d: 'Climb as high as you can. Every metre is a longer glide over the sea.' }] },
      { b: 'savanna', tod: 0.36, n: ['marabou', 'stork', 'stork'], f: [['locust', 11], ['caterpillar', 6]], hunters: ['jackal'], note: 'Sudan after the rains. Locusts rise from the grass with every step.', m: [
        eat(['locust'], 7, 'Locust hunt', 'Walk through the grass. Farmers like you here.'),
        friend('marabou', 'The undertaker', 'Marabou storks look grim and mean no harm.'),
        evade('jackal', 'Jackal in the grass', 'If it runs, take off.', 1),
        fuel('Fat for the south', 'Eat until you are ready for the last stretch.')] },
      { b: 'savanna', seed: 55, tod: 0.4, n: ['crownedCrane', 'stork', 'stork'], f: [['armyworm', 9], ['frog', 5], ['grasshopper', 6]], herd: 'wildebeest', hunters: ['martialEagle', 'lion'], note: 'The Serengeti. Wildebeest to the horizon, and insects at their feet. Princess, the stork this story follows, came here again and again.', m: [
        eat(['armyworm', 'grasshopper'], 7, 'With the herd', 'Walk near the wildebeest and take what they stir up.'),
        friend('crownedCrane', 'Golden crown', 'A grey crowned crane dances here. Call to it.'),
        evade('martialEagle', "Africa's largest eagle", 'Do not stay in the open when it circles.'),
        rest('Three months of summer', 'Rest at the marked tree. In February, the north pulls again.')] },
    ],
    legs: [
      leg(1500, [[1, 'land', 'villagefield']], { haz: ['wires', 'storm'], therm: 1, flock: 1, t: 'Across Poland and the Balkans' }),
      leg(1500, [[0.25, 'sea', 'strait'], [0.75, 'land', 'valley']], { haz: ['raptor:seaEagle', 'wires'], therm: 1, flock: 1, t: 'Over Turkey and Syria' }),
      leg(1200, [[1, 'desert', 'redseacoast']], { haz: ['wires', 'storm'], therm: 1, flock: 1, t: 'Down to Sinai' }),
      leg(1600, [[0.3, 'sea', 'redseacoast'], [0.7, 'desert', 'saharacoast']], { haz: ['storm'], therm: 1, flock: 1, t: 'The Red Sea and the Nile' }),
      leg(1500, [[1, 'land', 'savanna']], { haz: ['raptor:martialEagle', 'storm'], therm: 1, flock: 1, t: 'Along the Rift Valley' })],
    home: leg(2100, [[0.3, 'land', 'savanna'], [0.35, 'desert', 'redseacoast'], [0.35, 'land', 'villagefield']], { haz: ['wires', 'storm'], therm: 1, flock: 1, t: 'Back along the Nile' }),
    end: 'On the roof in Loburg, someone looks up and hears clattering. Spring has arrived, and it is you.',
  },

  'bar-tailed-godwit': {
    look: 'godwit', ring: '#e8c02a', npc: 'godwit', call: 'godwit', chickCall: 'godwitChick', tag: 'Eleven days without landing',
    nest: { kind: 'ground', rear: 'walk', sibs: 3, meal: 'insects', food: 'sawfly', egg: ['#8a8c5a', '#4a3c28'] },
    voice: [[[0, 0.25], [0.45, 0.45]], [[0, 0.25], [0.45, 0.45], [1.2, 0.25], [1.65, 0.45]], [[0, 0.25], [0.4, 0.25], [0.8, 0.45], [1.5, 0.25], [1.9, 0.45]]],
    f: { type: 'repel', name: 'Noisy mobbing', r: 13, t: 'You fly at it, calling without a pause.' },
    fx: [{ flag: 'mudsee', t: 'You feel prey in the mud from further away.' }, { mods: { fat: 45 }, t: 'You carry far more fat.' }, { mods: { energy: 1.35 }, t: 'Your body burns food more slowly.' }, { flag: 'lane', t: 'You choose the best wind: lanes carry you faster.' }],
    order: [0, 2, 1, 3],
    stops: [
      { b: 'tundra', seed: 21, tod: 0.35, n: ['ptarmigan', 'godwit', 'goldenPlover'], f: [['sawfly', 11], ['snail', 5]], herd: 'muskox', note: 'Near Nome, Alaska. Your parents will leave before you do. That is normal for godwits.', m: [
        see(4, 'Learn the ridge', 'Fly to the four gold lights over the tundra.'),
        eat(['sawfly', 'snail'], 5, 'Pick your own insects', 'Walk and take sawflies and snails with E.'),
        friend('ptarmigan', 'The one that stays', 'Willow ptarmigans spend the winter here in white. Walk up and call.'),
        raid('arcticFox', 'Fox on the ridge', 'An Arctic fox searches for the last chicks. Fly at it, and be loud.'),
        evade('skua', 'Long-tailed skua', 'It hunts young waders. Turn when it dives.')] },
      { b: 'mudflat', tod: 0.6, n: ['dunlin', 'dunlin', 'emperorGoose', 'godwit'], f: [['clam', 16], ['ragworm', 16]], hunters: ['peregrine'], note: 'The Kuskokwim Delta. Six weeks to turn mud into fat. After this there is no food until Tasmania.', m: [
        eat(['clam', 'ragworm'], 6, 'Feel for food', 'Walk on the mud. The pulse gets faster near prey. Probe with E when it turns gold.'),
        friend('emperorGoose', 'Goose of the Bering Sea', 'Emperor geese share the flats with you.'),
        evade('peregrine', 'Falcon over the flats', 'When a thousand waders take off at once, look up.'),
        fuel('Become half fat', 'More than half of your weight will be fat. Eat until the bar is full.'),
        rest('Wait for the wind', 'A storm in the north gives a tailwind. Rest until the evening it arrives.')] },
      { b: 'bay', tod: 0.32, n: ['oystercatcher', 'oystercatcher', 'godwit'], f: [['ragworm', 16], ['crab', 7]], hunters: ['dog'], note: 'Tasmania. The real bird B6 flew 13,560 km in 11 days at four months old. So did you.', m: [
        eat(['ragworm', 'crab'], 5, 'First meal in eleven days', 'Your gut has shrunk. Start with small things.'),
        friend('oystercatcher', 'Loud and orange', 'The pied oystercatcher owns this beach.'),
        evade('dog', 'Dog on the beach', 'Every chase costs fat you cannot spare.', 1),
        rest('The southern summer', 'Young godwits stay south for a few years. Rest until you are grown.')] },
      { b: 'mudflat', seed: 63, tod: 0.4, n: ['curlew', 'curlew', 'dunlin', 'godwit'], f: [['clam', 18], ['ragworm', 12]], hunters: ['peregrine'], note: 'Yalu Jiang on the Yellow Sea. Every godwit on the way north needs this one mudflat.', m: [
        eat(['clam'], 6, 'Small clams, many of them', 'Swallow them whole.'),
        friend('curlew', 'The longest bill', 'The Far Eastern curlew depends on these flats as well.'),
        evade('peregrine', 'Again the falcon', 'It follows the waders north.'),
        fuel('Refuel', 'Forty days of eating, then the Bering Sea.')] },
    ],
    legs: [
      leg(1000, [[1, 'coast', 'tundra']], { haz: ['raptor:skua', 'storm'], flock: 1, t: 'Down the coast to the flats' }),
      leg(3300, [[1, 'sea', 'ocean']], { haz: ['storm', 'storm', 'calm', 'storm', 'calm', 'storm'], flock: 1, days: 11, t: 'The Pacific, in one flight' }),
      leg(2000, [[0.85, 'sea', 'oceanwarm'], [0.15, 'coast', 'bay']], { haz: ['storm', 'calm', 'storm'], flock: 1, days: 7, t: 'North to the Yellow Sea' })],
    home: leg(1800, [[0.8, 'sea', 'ocean'], [0.2, 'land', 'tundra']], { haz: ['storm', 'raptor:peregrine'], flock: 1, t: 'The last ocean' }),
    end: 'About 30,000 km in a circle around the largest ocean, and you stopped only twice.',
  },

  'common-cuckoo': {
    look: 'cuckoo', ring: '#7d5bd0', npc: 'cuckoo', call: 'cuckoo', chickCall: 'cuckooChick', tag: 'Raised by strangers, guided by nobody',
    nest: { kind: 'reedcup', rear: 'fed', sibs: 0, evict: 3, parent: 'reedWarbler', meal: 'insects', model: 'beetle', egg: ['#a9b58c', '#4a4a36'], other: ['#b9c49a', '#55553c'] },
    beg: [[0, 0.16], [0.36, 0.16], [0.72, 0.16], [1.08, 0.16], [1.44, 0.16], [1.8, 0.16]],
    voice: [[[0, 0.35], [0.7, 0.45]], [[0, 0.35], [0.7, 0.45], [1.7, 0.35], [2.4, 0.45]], [[0, 0.3], [0.5, 0.3], [1, 0.45], [1.9, 0.35], [2.5, 0.5]]],
    f: { type: 'dart', name: 'Dash', t: 'You dash away, fast and low.' },
    fx: [{ flag: 'quickfriend', t: 'You sound right to everyone. One fewer answer makes a friend.' }, { f: { type: 'repel', name: 'Hawk disguise', r: 18, t: 'Barred like a sparrowhawk, you make them doubt.' }, t: 'F now frightens hunters away.' }, { flag: 'hairy', t: 'Hairy caterpillars give you half as much energy again.' }, { flag: 'lane', t: 'You feel the way in the dark: wind lanes carry you faster.' }],
    stops: [
      { b: 'reedfen', tod: 0.38, n: ['reedWarbler', 'bittern', 'reedWarbler'], f: [['caterpillar', 9], ['flies', 3], ['beetle', 5]], hunters: ['harrier'], note: 'Wicken Fen, England. The reed warblers still feed you, although you are eight times their weight.', m: [
        see(4, 'Beyond the reeds', 'Fly to the four gold lights across the fen.'),
        eat(['caterpillar'], 4, 'Food nobody wants', 'Hairy caterpillars sting other birds. Watch from a perch, drop, and take them with E.'),
        friend('bittern', 'The hidden boomer', 'A bittern stands somewhere in the reeds. Find it and call.'),
        evade('harrier', 'Marsh harrier', 'It flies low over the reeds. Hide in them, or turn.')] },
      { b: 'povalley', tod: 0.42, n: ['beeEater', 'beeEater', 'hoopoe'], f: [['caterpillar', 6], ['grasshopper', 9]], hunters: ['sparrowhawk'], note: 'The Po Valley in August. You left alone, at night, and turned left at the Alps without being told.', m: [
        eat(['grasshopper', 'caterpillar'], 6, 'Fatten up in Italy', 'Grasshoppers in the dry grass, caterpillars in the poplars.'),
        friend('beeEater', 'All the colours', 'Bee-eaters gather to leave for Africa too.'),
        evade('sparrowhawk', 'The one you imitate', 'The sparrowhawk is not fooled.'),
        fuel('Before the desert', 'The Mediterranean and the Sahara come next, without a stop.')] },
      { b: 'greensavanna', tod: 0.35, n: ['roller', 'crownedCrane'], f: [['caterpillar', 8], ['locust', 8]], hunters: ['lanner'], note: 'South of Lake Chad. Two nights ago there was only sand below you.', m: [
        eat(['locust', 'caterpillar'], 6, 'After the sand', 'The rains have made everything green and full of insects.'),
        friend('roller', 'Blue acrobat', 'An Abyssinian roller watches from a branch.'),
        evade('lanner', 'Lanner falcon', 'It hunts tired birds at the edge of the desert.')] },
      { b: 'rainforest', seed: 31, tod: 0.4, n: ['greyParrot', 'turaco', 'greyParrot'], f: [['caterpillar', 10], ['beetle', 8]], herd: 'elephant', note: 'The Congo. Nobody knew cuckoos wintered here until one carried a transmitter in 2011.', m: [
        eat(['caterpillar', 'beetle'], 6, 'Forest food', 'Caterpillars fall from the canopy after rain.'),
        friend('greyParrot', 'The mimic', 'A grey parrot will repeat anything you say.'),
        storm('Thunder over the forest', 'Shelter on a branch or in the leaves until the storm has passed.'),
        rest('Winter that is not winter', 'Rest at the marked branch until February.')] },
      { b: 'greensavanna', seed: 88, tod: 0.62, n: ['turaco', 'turaco', 'roller'], f: [['caterpillar', 8], ['termite', 9]], note: 'Ghana. The first rains wake the termites. This stop decides who gets home.', m: [
        eat(['termite', 'caterpillar'], 7, 'Termites after rain', 'Look around the red mounds.'),
        friend('turaco', 'Violet turaco', 'It glides between the big trees.'),
        fuel('For the desert again', 'Birds that leave too thin do not arrive.')] },
      { b: 'dehesa', tod: 0.36, n: ['magpie', 'magpie', 'cuckoo'], f: [['caterpillar', 9], ['beetle', 6]], note: 'Southern Spain in April. You can hear other cuckoos. You know the word.', m: [
        eat(['caterpillar', 'beetle'], 5, 'Oak caterpillars', 'The oaks are full of them.'),
        friend('cuckoo', 'Someone like you', 'The first cuckoo you have ever met. Answer in time.'),
        storm('Hail', 'Spring storms kill cuckoos here. Get under cover.')] },
    ],
    legs: [
      leg(1300, [[0.15, 'sea', 'ocean'], [0.85, 'land', 'villagefield']], { haz: ['storm'], night: 1, t: 'Over France and the Alps' }),
      leg(2300, [[0.3, 'sea', 'oceanwarm'], [0.62, 'desert', 'saharacoast'], [0.08, 'land', 'savanna']], { haz: ['storm', 'raptor:lanner', 'calm'], night: 1, days: 3, t: 'The sea and the Sahara' }),
      leg(1200, [[0.5, 'land', 'greensavanna'], [0.5, 'land', 'rainforest']], { haz: ['storm'], night: 1, t: 'Into the forest' }),
      leg(1200, [[0.5, 'land', 'rainforest'], [0.5, 'land', 'greensavanna']], { haz: ['storm', 'raptor:lanner'], night: 1, t: 'West along the Gulf of Guinea' }),
      leg(2200, [[0.1, 'land', 'savanna'], [0.75, 'desert', 'saharacoast'], [0.15, 'sea', 'strait']], { haz: ['storm', 'calm', 'storm'], night: 1, days: 3, t: 'The Sahara again, northward' })],
    home: leg(1400, [[0.75, 'land', 'dehesa'], [0.1, 'sea', 'ocean'], [0.15, 'land', 'reedfen']], { haz: ['storm', 'raptor:sparrowhawk'], night: 1, t: 'The last nights' }),
    end: 'You never met your parents. Yet you flew their route, and you say the word they would have said.',
  },

  'tundra-peregrine': {
    look: 'peregrine', ring: '#c7d43a', npc: 'peregrine', call: 'falcon', chickCall: 'falconChick', tag: 'The fastest animal on Earth',
    nest: { kind: 'cliff', rear: 'fed', sibs: 2, meal: 'waders', model: 'worm', egg: ['#c98a5c', '#7a3318'] },
    beg: [[0, 0.6], [1.1, 0.6], [2.2, 0.6]],
    voice: [[[0, 0.18], [0.36, 0.18], [0.72, 0.18]], [[0, 0.18], [0.36, 0.18], [0.72, 0.18], [1.08, 0.18], [1.6, 0.4]], [[0, 0.18], [0.32, 0.18], [0.64, 0.18], [0.96, 0.18], [1.28, 0.18], [1.8, 0.5]]],
    f: { type: 'repel', name: 'Attack dive', r: 14, t: 'You dive at it with a loud kak-kak-kak.' },
    fx: [{ mods: { dive: 1.18 }, t: 'Your stoop is faster.' }, { mods: { reach: 1.45 }, t: 'Your strike hits from further away.' }, { flag: 'sight', t: 'You mark prey from anywhere in the area.' }, { mods: { energy: 1.25 }, t: 'You waste nothing: food lasts longer.' }],
    stops: [
      { b: 'tundracliff', tod: 0.36, n: ['buzzard', 'pipit', 'pipit'], f: [['waders', 3], ['ptarmigan', 2], ['songbirds', 2]], herd: 'reindeer', note: 'The Yamal Peninsula in Arctic Russia. From the river cliff you can see the whole world, and it is flat.', m: [
        see(4, 'Patrol the river', 'Fly to the four gold lights along the cliffs.'),
        rings(5, 'The stoop', 'Climb with Space, then hold Shift and fall through the rings.', 'dive'),
        eat(['waders', 'ptarmigan', 'songbirds'], 1, 'First kill', 'Get well above a flock, hold Shift and steer into it. You must be fast when you hit.'),
        friend('buzzard', 'Neighbour on the cliff', 'A rough-legged buzzard nests on the same bank. Fly near and call.'),
        raid('arcticFox', 'Fox on the cliff', 'An Arctic fox climbs towards a late nest. Dive at it.')] },
      { b: 'steppewater', seed: 12, tod: 0.45, n: ['crane', 'crane', 'duck'], f: [['ducks', 3], ['waders', 3]], hunters: ['seaEagle'], note: 'Lakes south of the Urals. Half of Siberia stops here to drink.', m: [
        eat(['ducks', 'waders'], 2, 'Surprise on open water', 'Ducks are heavy and fast. Come out of the sun.'),
        evade('seaEagle', 'Larger than you', 'A white-tailed eagle takes prey from falcons. Do not argue.'),
        friend('crane', 'Voices in the fog', 'Common cranes gather by the thousand. Come close and call.')] },
      { b: 'caspian', tod: 0.6, n: ['whitePelican', 'flamingo', 'harrier'], f: [['starlings', 4], ['doves', 3]], note: 'The Caspian coast. A narrow road between mountains and sea, and every bird uses it.', m: [
        eat(['starlings', 'doves'], 2, 'The murmuration', 'Thousands turn as one. Pick a single bird and do not look at the rest.'),
        { k: 'trap', t: "The trapper's dove", d: 'A tethered dove on the ground is bait: falcon trappers sell birds like you. Stay out of the red circle and leave through the gold lights.' },
        friend('flamingo', 'Pink shallows', 'Flamingos do not fear falcons much. Land and call.')] },
      { b: 'euphrates', tod: 0.4, n: ['piedKingfisher', 'francolin'], f: [['doves', 5]], note: 'The Euphrates. Heat, dust and pylons. You do not mean to stay.', m: [
        eat(['doves'], 1, 'Doves over the river', 'They come to drink in the morning.'),
        friend('piedKingfisher', 'The hoverer', 'A pied kingfisher works the river bank.'),
        rings(6, 'Between the pylons', 'Pass through the rings and watch for the wires.')] },
      { b: 'redseacoast', seed: 19, tod: 0.38, n: ['crabPlover', 'crabPlover', 'gull'], f: [['songbirds', 4], ['waders', 3]], note: 'The Red Sea near Yanbu. Tired songbirds arrive with the light, and falcons wait for them.', m: [
        eat(['songbirds', 'waders'], 2, 'Dawn at the coast', 'Strike over the water, where there is no cover.'),
        friend('crabPlover', 'Black and white', 'Crab-plovers dig burrows in the sand to nest.'),
        fuel('Before the crossing', 'One more meal, then the sea and the Nile swamps.')] },
      { b: 'floodplain', tod: 0.37, n: ['shoebill', 'crownedCrane'], f: [['doves', 4], ['starlings', 3], ['waders', 3]], herd: 'kob', hunters: ['martialEagle'], note: 'Jonglei, South Sudan. Six months of warmth, a million antelopes, and doves at every pool.', m: [
        eat(['doves', 'starlings', 'waders'], 3, 'Master of the plain', 'Hunt over the pools.'),
        friend('shoebill', 'The statue', 'A shoebill can stand still for hours. Land nearby and call.'),
        evade('martialEagle', 'The one above you', 'Even you have something to fear.'),
        rest('Half a year of summer', 'Rest at the marked tree until April.')] },
    ],
    legs: [
      leg(1400, [[0.5, 'land', 'tundracliff'], [0.5, 'land', 'woodland']], { haz: ['storm', 'raptor:goldenEagle'], therm: 1, t: 'Along the Ob and the Urals' }),
      leg(1400, [[1, 'land', 'steppewater']], { haz: ['storm', 'wires'], therm: 1, t: 'Over the steppe' }),
      leg(1400, [[0.55, 'mount', 'caspian'], [0.45, 'desert', 'euphrates']], { haz: ['wires', 'storm'], therm: 1, t: 'Past the Caucasus' }),
      leg(1400, [[1, 'desert', 'redseacoast']], { haz: ['storm', 'wires'], therm: 1, t: 'Across Arabia' }),
      leg(1400, [[0.3, 'sea', 'redseacoast'], [0.4, 'desert', 'saharacoast'], [0.3, 'land', 'floodplain']], { haz: ['storm', 'raptor:lanner'], therm: 1, t: 'The Red Sea and the Nile' })],
    home: leg(2100, [[0.35, 'desert', 'euphrates'], [0.4, 'land', 'steppewater'], [0.25, 'land', 'tundracliff']], { haz: ['storm', 'raptor:goldenEagle'], therm: 1, t: 'North with the melting snow' }),
    end: 'You are the fastest animal on Earth, and still it took you a year to come back to the same ledge.',
  },

  'scops-owl': {
    look: 'scops', ring: '#36b3a8', npc: 'scops', call: 'scops', chickCall: 'scopsChick', tag: 'A pocket-sized owl over the Sahara', night: 1,
    nest: { kind: 'hole', rear: 'fed', sibs: 2, meal: 'grasshoppers and moths', model: 'grasshopper', egg: ['#f7f5ee', null] },
    beg: [[0, 0.4], [0.9, 0.4], [1.8, 0.4], [2.7, 0.4]],
    voice: [[[0, 0.5]], [[0, 0.5], [1.4, 0.5]], [[0, 0.5], [1.2, 0.5], [2.4, 0.5]]],
    f: { type: 'repel', name: 'Alarm call', r: 10, t: 'One piercing call, and it hesitates.' },
    fx: [{ flag: 'sight', t: 'You hear insects in the dark: food is marked from far away.' }, { f: { type: 'hide', name: 'Become a branch', t: 'You stretch thin and sway like a broken branch. Hold still.' }, t: 'Press F while perched or standing: nothing can find you until you move.' }, { mods: { quiet: 0.5 }, t: 'Prey notices you much later.' }, { flag: 'quickfriend', t: 'You answer in perfect time. One fewer reply makes a friend.' }],
    stops: [
      { b: 'sierra', tod: 0.86, n: ['littleOwl', 'scops', 'nightjar'], f: [['grasshopper', 11], ['moths', 4], ['centipede', 5]], note: 'Sierra de Baza, Spain. You live by night. By day you are a piece of bark.', m: [
        see(4, 'The hills by moonlight', 'Fly to the four gold lights among the old oaks.'),
        eat(['grasshopper', 'centipede'], 5, 'Listen, then drop', 'Fly down onto an insect and take it with E. Walk softly with Shift.'),
        friend('littleOwl', 'Yellow eyes', 'A little owl lives in the old wall. Answer its call in time.'),
        eat(['moths'], 4, 'Moths on the wing', 'Fly through the pale moths between the trees.'),
        evade('tawnyOwl', 'Tawny owl', 'It eats small owls. You are a small owl.')] },
      { b: 'straitwild', tod: 0.9, n: ['nightjar', 'gull'], f: [['moths', 5], ['cricket', 8]], hunters: ['gull'], note: 'Tarifa, on the Strait of Gibraltar. Africa is 14 km away. The lights over there are Morocco.', m: [
        eat(['moths', 'cricket'], 5, 'Moths before the crossing', 'Hunt along the scrub.'),
        friend('nightjar', 'Voice like an engine', 'A red-necked nightjar rests on the ground. Land beside it.'),
        evade('gull', 'Gull at dawn', 'Yellow-legged gulls catch small migrants over the water. Hide before it gets light.', 1)] },
      { b: 'arganwood', tod: 0.88, n: ['partridge', 'scops'], f: [['locust', 9], ['moths', 4]], hunters: ['barnOwl'], note: 'The Souss in Morocco. Argan trees, goats that climb them, and good hunting.', m: [
        eat(['locust', 'moths'], 6, 'Locusts under argan trees', 'Watch from a branch, then drop.'),
        friend('partridge', 'Asleep on the ground', 'A Barbary partridge. Call softly.'),
        evade('barnOwl', 'The white owl', 'Silent, like you, but bigger.')] },
      { b: 'saharacoast', tod: 0.84, n: ['flamingo', 'flamingo'], f: [['cricket', 5]], hunters: ['lanner'], note: 'The coast of Western Sahara. There is no tree for hundreds of kilometres.', m: [
        eat(['cricket'], 2, 'Almost no insects', 'Search the thorn bushes.'),
        { k: 'rest', cover: 1, t: 'Hide for the day', d: 'With no trees, you need a bush. Reach the marked one before dawn.' },
        storm('Sand in the wind', 'Stay down beside a bush until you can see again.')] },
      { b: 'savanna', seed: 33, tod: 0.88, n: ['africanScops', 'roller'], f: [['grasshopper', 11], ['cricket', 7], ['moths', 5]], hunters: ['genet'], note: 'Eastern Senegal. Grass, insects, and another scops owl with a slightly different voice.', m: [
        eat(['grasshopper', 'cricket'], 6, 'Rich grass', 'Two months of good hunting begin tonight.'),
        friend('africanScops', 'African cousin', 'Answer the African scops owl. It leaves shorter pauses.'),
        evade('genet', 'Genet in the tree', 'It climbs as well as a cat. Fly when it rushes.', 1)] },
      { b: 'greensavanna', seed: 44, tod: 0.9, n: ['turaco', 'scops'], f: [['grasshopper', 9], ['moths', 6], ['beetle', 7]], hunters: ['eagleOwl'], note: 'Guinea. Warm nights and tall trees until the north calls.', m: [
        eat(['grasshopper', 'moths', 'beetle'], 7, 'Winter hunting ground', 'Take whatever moves.'),
        evade('eagleOwl', 'Spotted eagle-owl', 'The largest owl you will meet, if you are lucky.'),
        friend('scops', 'A duet', 'Someone from Europe answers. Keep the rhythm.'),
        rest('Until February', 'Sleep at the marked branch. The next notes you sing will be at home.')] },
    ],
    legs: [
      leg(1100, [[0.8, 'land', 'dehesa'], [0.2, 'coast', 'straitwild']], { haz: ['raptor:tawnyOwl', 'storm'], night: 1, t: 'Down to the sea' }),
      leg(1200, [[0.3, 'sea', 'strait'], [0.7, 'mount', 'arganwood']], { haz: ['storm'], night: 1, t: 'Across the Strait' }),
      leg(1400, [[1, 'desert', 'saharacoast']], { haz: ['storm', 'raptor:barnOwl'], night: 1, t: 'Along the edge of the Sahara' }),
      leg(1700, [[0.8, 'desert', 'saharacoast'], [0.2, 'land', 'savanna']], { haz: ['storm', 'calm'], night: 1, t: 'The Sahara' }),
      leg(1100, [[1, 'land', 'greensavanna']], { haz: ['storm', 'raptor:eagleOwl'], night: 1, t: 'South to the forest' })],
    home: leg(2000, [[0.15, 'land', 'savanna'], [0.6, 'desert', 'saharacoast'], [0.25, 'land', 'dehesa']], { haz: ['storm', 'raptor:lanner', 'storm'], night: 1, t: 'Back over the sand' }),
    end: 'From the old oak comes one soft note, then a pause, then the same note again. You are home.',
  },

  'sooty-shearwater': {
    look: 'shearwater', ring: '#ff6f3c', npc: 'shearwater', call: 'croak', chickCall: 'shearChick', tag: 'A figure of eight across the Pacific',
    nest: { kind: 'burrow', rear: 'fed', sibs: 0, meal: 'fish oil and squid', model: 'squid', egg: ['#f3f1ea', null] },
    beg: [[0, 0.3], [0.6, 0.3], [1.2, 0.3], [2, 0.3], [2.6, 0.3]],
    voice: [[[0, 0.6]], [[0, 0.4], [0.7, 0.4], [1.4, 0.7]], [[0, 0.4], [0.7, 0.4], [1.4, 0.7], [2.5, 0.7]]],
    f: { type: 'repel', name: 'Sharp bill', r: 10, t: 'You bite. It lets go.' },
    fx: [{ flag: 'dive', t: 'You stay under water twice as long.' }, { mods: { sink: 0.6, energy: 1.2 }, t: 'You glide further on the wind from the waves.' }, { flag: 'sight', t: 'You smell food across the sea: it is marked from far away.' }, { mods: { quiet: 0.6, reach: 1.25 }, t: 'You move unseen, and snatch prey from further away.' }],
    stops: [
      { b: 'tussockisle', tod: 0.84, n: ['shearwater', 'yellowEyedPenguin', 'kakapo'], f: [['sardine', 5], ['deepkrill', 4], ['squid', 3]], note: 'Whenua Hou, New Zealand. Your parents left weeks ago. You were so fat that you had to starve before you could fly.', m: [
        see(4, 'Out of the dark', 'You have only known a burrow. Fly to the four gold lights over island and sea.'),
        { k: 'eat', f: ['sardine', 'squid', 'deepkrill'], n: 6, t: 'Fly under water', d: 'Land on the sea, press Shift, and swim with half-open wings. Come up with Space before your breath runs out.' },
        friend('kakapo', 'The parrot that cannot fly', 'A kakapo booms in the dark. Land near it and call.'),
        evade('skua', 'Skua before sunrise', 'Skuas wait for shearwaters that are late.')] },
      { b: 'oceanwild', seed: 9, tod: 0.4, n: ['albatross', 'shearwater', 'shearwater'], f: [['deepkrill', 6], ['squid', 5], ['krill', 4]], hunters: ['skua', 'seal'], note: 'The Southern Ocean. You sleep on the wing, eat under water and hardly beat your wings.', m: [
        eat(['deepkrill', 'krill'], 14, 'Krill below', 'Dive under the pink clouds and swim through them.'),
        rings(7, 'Wave gliding', 'Pass low through the rings. Glide, do not flap.'),
        friend('albatross', 'The master', 'The wandering albatross does the same with three-metre wings.')] },
      { b: 'oceanwarm', seed: 15, tod: 0.5, n: ['tropicbird', 'tern', 'shearwater'], f: [['squid', 3], ['anchovy', 2]], hunters: ['shark'], note: 'The equator. No wind, no food. You flew here in days, and you want to leave in hours.', m: [
        eat(['squid', 'anchovy'], 4, 'The empty sea', 'There are only a few schools. Look for shadows, and dive.'),
        friend('tropicbird', 'White streamers', 'A red-tailed tropicbird circles overhead.'),
        evade('shark', 'A fin', 'Do not rest on the water for long.', 1)] },
      { b: 'coldcurrent', tod: 0.38, n: ['laysan', 'shearwater', 'shearwater', 'shearwater'], f: [['sardine', 7], ['squid', 4], ['deepkrill', 5]], hunters: ['seaEagle'], note: 'Off Hokkaido. Cold water, endless fish, whales, and millions of shearwaters.', m: [
        eat(['sardine', 'squid'], 14, 'The great feast', 'Swim through the bait balls.'),
        { k: 'nets', t: 'The driftnet', d: 'A net hangs in the water like a wall. Come up and fly over the row of floats.' },
        friend('laysan', 'Laysan albatross', 'It nests in Hawaii and shops in Japan.'),
        evade('seaEagle', "Steller's sea eagle", 'Close to the coast, watch the sky.'),
        rest('Rest on the sea', 'Join the raft of birds at the gold light until September.')] },
    ],
    legs: [
      leg(1500, [[1, 'sea', 'oceanwild']], { haz: ['storm', 'raptor:skua', 'storm'], flock: 1, t: 'East on the Roaring Forties' }),
      leg(1900, [[0.4, 'sea', 'oceanwild'], [0.6, 'sea', 'oceanwarm']], { haz: ['storm', 'calm'], flock: 1, t: 'North to the equator' }),
      leg(1800, [[0.5, 'sea', 'oceanwarm'], [0.5, 'sea', 'coldcurrent']], { haz: ['calm', 'storm', 'storm'], flock: 1, t: 'To the edge of Japan' })],
    home: leg(2300, [[0.7, 'sea', 'oceanwarm'], [0.25, 'sea', 'oceanwild'], [0.05, 'land', 'tussockisle']], { haz: ['calm', 'storm', 'raptor:skua'], flock: 1, t: 'Straight home, against the trade winds' }),
    end: 'About 64,000 km in a year: two summers, one ocean, and the same hole in the ground, found in the dark.',
  },
};
