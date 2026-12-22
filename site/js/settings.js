// Player settings, remembered in this browser.
export const DEFAULTS = {
  volume: 80, music: 80, effects: 80, sea: 80, mute: { volume: false, music: false, effects: false, sea: false },
  level: 'normal', deflect: 'normal', speed: '100', offset: 0, hints: true, moves: false, marks: 'normal', rumble: true,
  picture: 'auto', cam: 'normal', fov: 62, shake: true, flash: true, fps: false,
  invert: false, keys: { left: 'KeyA', right: 'KeyD', up: 'KeyW', down: 'KeyS', jump: 'Space', slash: 'KeyJ', parry: 'KeyK', ink: 'KeyL', pause: 'KeyP', mute: 'KeyM' }
};
const copy = () => JSON.parse(JSON.stringify(DEFAULTS)); export const opt = copy();
if (matchMedia('(prefers-reduced-motion:reduce)').matches) opt.shake = opt.flash = false;
try { const o = JSON.parse(localStorage.getItem('gullslayer.opt') || '{}'); if (o.motion === false) o.shake = o.flash = false; delete o.motion; Object.assign(opt, o, { mute: { ...opt.mute, ...o.mute }, keys: { ...opt.keys, ...o.keys } }); } catch { }
export const saveOpt = () => { try { localStorage.setItem('gullslayer.opt', JSON.stringify(opt)); } catch { } };
export const resetOpt = () => { Object.assign(opt, copy()); saveOpt(); };
export const DEFLECT = { easy: 1.5, normal: 1, hard: .65 };
// breaths, time between attacks, score
export const LEVEL = { calm: { hp: 6, gap: 1.6, pts: .75 }, normal: { hp: 4, gap: 1, pts: 1 }, storm: { hp: 3, gap: .65, pts: 1.5 } };
export const CAM = { close: .8, normal: 1, far: 1.28 };
export const keyName = c => ({ Space: 'Space', ShiftLeft: 'Left shift', ShiftRight: 'Right shift', ControlLeft: 'Left ctrl', AltLeft: 'Left alt', Enter: 'Enter', Tab: 'Tab', Backspace: 'Backspace', Semicolon: ';', Quote: "'", Comma: ',', Period: '.', Slash: '/', Backslash: '\\', BracketLeft: '[', BracketRight: ']', Minus: '-', Equal: '=', Backquote: '`' }[c] || c.replace(/^Key|^Digit/, '').replace('Numpad', 'Num '));
