/** Echo previsto dal progetto, funzione non documentata: in attesa di specifica. */

function emptySlot(id) {
  return {
    id,
    enabled: false,
    name: null,
    rooms: [],
    onScene() {
      return null;
    },
    onInput() {
      return null;
    },
  };
}

export const slot3 = emptySlot('slot3');
export const slot4 = emptySlot('slot4');
export const slot5 = emptySlot('slot5');
