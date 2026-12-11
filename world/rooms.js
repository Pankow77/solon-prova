export const SCENES = [
  'ponte',
  'medico',
  'medico',
  'condotto',
  'condotto',
  'plancia',
  'medico',
  'reattore',
  'reattore',
  'reattore',
];

export const ROOMS = ['terminale', 'ponte', 'medico', 'condotto', 'plancia', 'reattore', 'camera'];

export const SCENE_ROOMS = ['ponte', 'medico', 'condotto', 'plancia', 'reattore'];

/** Stessa nave: cambia solo il trattamento. */
export const TREATMENT = {
  terminale: 'room-terminale',
  ponte: 'room-ponte',
  medico: 'room-medico',
  condotto: 'room-condotto',
  plancia: 'room-plancia',
  reattore: 'room-reattore',
  camera: 'room-camera',
};
