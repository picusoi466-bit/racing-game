// Cliffside Grand Prix — game configuration.
// Every tunable number for the race lives here so the other modules stay
// focused on one job each. No code in this file depends on the DOM.

export const GAME_CONFIG = {
  title: 'Cliffside Grand Prix',
  trackName: 'Tebing Biru Circuit',
  lapsToWin: 3,
  racerCount: 6,
  // World size in track units (1 unit ~ 1 screen pixel at zoom 1).
  worldWidth: 6080,
  worldHeight: 4160,
  roadHalfWidth: 82,
  // Car body size, drawn nose-first along its heading.
  carLength: 48,
  carWidth: 26,
  // Physics (units per second, per second-squared).
  maxSpeed: 620,
  offTrackMaxSpeed: 240,
  acceleration: 460,
  braking: 780,
  reverseMaxSpeed: 160,
  // Steering: radians per second at full lock, scaled by speed.
  steerRate: 2.2,
  grip: 6.5,
  driftGrip: 2.2,
  // Camera.
  cameraZoom: 0.92,
  // Skid marks kept per car.
  maxSkidSegments: 220,
};

// The six racers. The player is always index 0. Each opponent has its own
// colour, silhouette style and pace so the field is easy to tell apart.
export const RACER_DEFS = [
  { name: 'YOU', color: '#ffd23d', dark: '#b8860b', style: 'dart', topSpeed: 620, skill: 1.0 },
  { name: 'MARINA', color: '#ff4d6d', dark: '#a11d33', style: 'wing', topSpeed: 606, skill: 0.97 },
  { name: 'KELVIN', color: '#3da5ff', dark: '#145a9e', style: 'box', topSpeed: 612, skill: 0.98 },
  { name: 'SARI', color: '#37d67a', dark: '#127a3d', style: 'dart', topSpeed: 598, skill: 0.95 },
  { name: 'ORIN', color: '#ff8c2e', dark: '#a34d00', style: 'wing', topSpeed: 616, skill: 0.99 },
  { name: 'LUNA', color: '#b26bff', dark: '#5e2ea6', style: 'box', topSpeed: 592, skill: 0.93 },
];

// Keyboard + mouse bindings shown on the title screen and in the HUD.
export const CONTROLS_TEXT = [
  'ARROWS / WASD — steer, accelerate, brake',
  'SPACE — handbrake drift',
  'CLICK a car — focus camera on it',
  'R — restart race   M — mute',
];
