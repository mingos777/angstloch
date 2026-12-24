/** What the town-wall mask of `layBuildings` holds for a tile: nothing, a town wall, or a gate in one. `openYards` is told of the hedges of `layHedges` as well. */
export const TownWallTile = { None: 0, Wall: 1, Gate: 2, Hedge: 3 } as const;
