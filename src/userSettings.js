export const DEFAULT_CONTROLS = {
  sound:true,music:false,volume:60,
  cards:100,chips:100,buttons:100,notifications:100,ambience:100,
};
export const DEFAULT_VIEW = {
  appearance:'classic',background:'charcoal',motion:'device',highContrast:false,
  graphics:'auto',pace:'normal',autoAdvance:true,
};

export function readControls(storage = globalThis.localStorage) {
  const result = {...DEFAULT_CONTROLS};
  try {
    const saved = JSON.parse(storage.getItem('after-hours-controls'));
    for (const key of Object.keys(result)) {
      const value = saved?.[key];
      if (typeof result[key] === 'boolean' && typeof value === 'boolean') result[key] = value;
      if (typeof result[key] === 'number' && Number.isFinite(value)) result[key] = Math.max(0,Math.min(100,value));
    }
    if (!saved) {
      result.sound = storage.getItem('after-hours-sound') !== 'off';
      result.music = storage.getItem('after-hours-music') === 'on';
      const volume = storage.getItem('after-hours-table-volume');
      if (volume !== null && Number.isFinite(Number(volume))) result.volume = Math.max(0,Math.min(100,Number(volume)));
    }
  } catch {}
  return result;
}

export function saveControls(value,storage = globalThis.localStorage) {
  try {
    storage.setItem('after-hours-controls',JSON.stringify(value));
    storage.setItem('after-hours-sound',value.sound ? 'on' : 'off');
    storage.setItem('after-hours-music',value.music ? 'on' : 'off');
    storage.setItem('after-hours-table-volume',String(value.volume));
  } catch {}
}
