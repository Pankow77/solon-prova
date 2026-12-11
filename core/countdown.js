import rules from '../config/rules.json' with { type: 'json' };
import { applyDrops } from './lumen.js';
import { SCENES } from '../world/rooms.js';

/**
 * Avanzamento di scena (ogni turnsPerScene) e permanenza nella stanza (ogni N).
 * Se maturano insieme, il Lumen scende due volte. Non sale mai.
 */
export function advanceClock(state) {
  const turnsPerScene = rules.lumen.turnsPerScene;
  const stay = rules.lumen.turnsBeforeDrop;
  let turnsInScene = state.turnsInScene + 1;
  let turnsInRoom = state.turnsInRoom + 1;
  let sceneIndex = state.sceneIndex;
  let room = state.room;
  const sceneDone = turnsInScene >= turnsPerScene;
  const roomDone = turnsInRoom >= stay;
  let drops = 0;
  if (sceneDone) drops += 1;
  if (roomDone) drops += 1;
  let finishedScenes = false;
  if (sceneDone) {
    if (sceneIndex >= SCENES.length - 1) {
      finishedScenes = true;
      turnsInScene = 0;
    } else {
      const nextRoom = SCENES[sceneIndex + 1];
      sceneIndex += 1;
      turnsInScene = 0;
      if (nextRoom !== room) turnsInRoom = 0;
      else if (roomDone) turnsInRoom = 0;
      room = nextRoom;
    }
  } else if (roomDone) {
    turnsInRoom = 0;
  }
  const lumen = applyDrops(state.lumen, drops);
  return {
    ...state,
    turnsInScene,
    turnsInRoom,
    sceneIndex,
    room,
    lumen,
    finishedScenes,
    clockDrops: drops,
  };
}
