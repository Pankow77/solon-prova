import { SCENE_ROOMS } from '../world/rooms.js';
import { latestAddressee } from '../voice/addressee.js';

const ROOMS = new Set(SCENE_ROOMS);

export function noiAvailable(state) {
  return state.flags.noiUsed === 0 && state.phase === 'ship' && ROOMS.has(state.room);
}

export function dopoNoiValue(state) {
  return latestAddressee(state);
}

export const noi = {
  id: 'noi',
  name: null,
  available: noiAvailable,
};
