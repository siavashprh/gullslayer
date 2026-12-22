// Player settings, remembered in this browser.
export const opt = { volume: 70, music: 80, deflect: 'normal', motion: !matchMedia('(prefers-reduced-motion:reduce)').matches, picture: 'auto' };
try { Object.assign(opt, JSON.parse(localStorage.getItem('gullslayer.opt') || '{}')); } catch { }
export const saveOpt = () => { try { localStorage.setItem('gullslayer.opt', JSON.stringify(opt)); } catch { } };
export const DEFLECT = { easy: 1.5, normal: 1, hard: .65 };
