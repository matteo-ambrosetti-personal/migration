// How each species moves. Speeds are world units a second (a bird is about 0.6 units long).
// flap: wingbeats a second as drawn. glide: 0 beats all the time, 1 soars. sink: height lost a second when gliding.
export const FLY = {
  arcticTern: { cruise: 11, fast: 17, climb: 6, sink: 0.9, turn: 2.3, dive: 24, flap: 3.1, glide: 0.35, hover: 1, walk: 1.6, plunge: 1, world: 1.35 },
  rubyThroat: { cruise: 10, fast: 17, climb: 8, sink: 1.6, turn: 4.2, dive: 19, flap: 17, glide: 0, hover: 1, walk: 0, back: 1, world: 2.5 },
  barHeaded: { cruise: 13, fast: 18, climb: 5, sink: 2, turn: 1.5, dive: 20, flap: 3.6, glide: 0, hover: 0, walk: 1.8, swim: 1, world: 1 },
  osprey: { cruise: 11, fast: 16, climb: 5, sink: 0.8, turn: 1.7, dive: 25, flap: 2.4, glide: 0.6, hover: 0.7, walk: 1, plunge: 1, feet: 1, world: 1 },
  whiteStork: { cruise: 11, fast: 15, climb: 3.4, sink: 0.55, turn: 1.3, dive: 18, flap: 1.8, glide: 1, hover: 0, walk: 2, soar: 1, world: 0.9 },
  godwit: { cruise: 14, fast: 20, climb: 6, sink: 1.8, turn: 2, dive: 23, flap: 5, glide: 0, hover: 0, walk: 1.9, world: 1.25 },
  cuckoo: { cruise: 12, fast: 18, climb: 5.4, sink: 1.7, turn: 2.2, dive: 22, flap: 4.6, glide: 0.1, hover: 0, walk: 1.1, world: 1.45 },
  peregrine: { cruise: 14, fast: 21, climb: 6.4, sink: 0.9, turn: 1.9, dive: 48, flap: 4, glide: 0.45, hover: 0, walk: 1, soar: 0.7, stoop: 1, world: 1.2 },
  scops: { cruise: 9, fast: 14, climb: 5, sink: 1.2, turn: 2.6, dive: 17, flap: 4.2, glide: 0.3, hover: 0.3, walk: 0.9, quiet: 1, world: 1.6 },
  shearwater: { cruise: 13, fast: 19, climb: 3.6, sink: 0.5, turn: 1.8, dive: 22, flap: 3.6, glide: 0.85, hover: 0, walk: 0.7, swim: 1, under: 1, wave: 1, world: 1.15 },
};
