import {
  generateCave,
  generateDigDungeon,
  generateForest,
  generateMaze,
  generateMine,
  generateNoiseCave,
  generateRoomDungeon,
  generateSwamp,
  generateTown,
} from '../src';

/** The presets by name, for the examples of the docs. */
export const DOC_GENERATORS = {
  generateCave,
  generateDigDungeon,
  generateForest,
  generateMaze,
  generateMine,
  generateNoiseCave,
  generateRoomDungeon,
  generateSwamp,
  generateTown,
} as const;
