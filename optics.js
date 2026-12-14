/* Fictional screen-space geometry. No product or measured data. */
(function (root) {
  'use strict';
  const samples = 65;
  const clamp = (v, min, max) => Math.min(max, Math.max(min, v));
  const mix = (a, b, t) => a + (b - a) * t;
  const neutral = {width: 1, blur: 1, warp: 1, magnification: 1};
  const variants = {
    demoA: [.37, .12, .21], demoB: [.30, .16, .25],
    demoC: [.32, .10, .30], demoD: [.39, .14, .18],
    demoE: [.34, .19, .22], demoF: [.28, .15, .28],
  };
  const key = 'lens-simulator-illustrative-adjustments-v1';
  const settings = Object.create(null);
  function sanitize(values = {}) {
    return Object.fromEntries(Object.entries(neutral).map(([k, fallback]) => [
      k, Number.isFinite(values?.[k]) ? clamp(values[k], .5, 1.5) : fallback
    ]));
  }
  try {
    for (const [id, values] of Object.entries(JSON.parse(root.localStorage?.getItem(key) || '{}')))
      if (Object.hasOwn(variants, id)) settings[id] = sanitize(values);
  } catch {}
  function getSettings(id) { return {...neutral, ...settings[id]}; }
  function adjust(id, values) {
    settings[id] = sanitize(values);
    try { root.localStorage?.setItem(key, JSON.stringify(settings)); } catch {}
    return getSettings(id);
  }
  function resolve(id, power, add) {
    if (!Object.hasOwn(variants, id)) return null;
    const config = getSettings(id);
    const [distance, corridor, near] = variants[id];
    const addFactor = clamp(Number.isFinite(add) ? add : 0, 0, 4) / 4;
    const powerFactor = clamp(Number.isFinite(power) ? power : 0, -12, 12) / 12;
    const left = [], right = [];
    const transition = (from, to, t) => mix(from, to, t * t * (3 - 2 * t));
    for (let i = 0; i < samples; i++) {
      const y = i / (samples - 1);
      const waist = corridor * (1 - .28 * addFactor);
      const bottom = near * (1 - .16 * addFactor);
      const shape = y < .48 ? transition(distance, waist, y / .48)
                            : transition(waist, bottom, (y - .48) / .52);
      const halfWidth = clamp(shape * (1 - .14 * Math.abs(powerFactor)) * config.width, .06, .49);
      const center = .5 + .035 * powerFactor * Math.sin(Math.PI * y);
      left.push(clamp(center - halfWidth, 0, .49));
      right.push(clamp(center + halfWidth, .51, 1));
    }
    return {left, right, config};
  }
  function at(profile, y, side) {
    if (!profile) return side === 'left' ? 0 : 1;
    const k = clamp(y, 0, 1) * (samples - 1), i = Math.floor(k);
    return mix(profile[side][i], profile[side][Math.min(i + 1, samples - 1)], k - i);
  }
  function pack(a, b) {
    const bytes = new Uint8Array(samples * 2 * 4);
    [a, b].forEach((p, j) => {
      for (let i = 0; i < samples; i++) {
        const k = (j * samples + i) * 4;
        bytes[k] = Math.round((p?.left[i] ?? 0) * 255);
        bytes[k+1] = Math.round((p?.right[i] ?? 1) * 255);
        bytes[k+3] = 255;
      }
    });
    return bytes;
  }
  root.LensOptics = {resolve, at, pack, adjust, getSettings, samples};
})(typeof window !== 'undefined' ? window : globalThis);
