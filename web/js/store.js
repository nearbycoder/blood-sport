// What survives between visits. A blocked or full localStorage just means nothing is remembered.
const KEY = 'blood-sport.v1'
const fresh = () => ({
  teeth: 0, training: [0, 0, 0, 0, 0, 0], owned: [true, false, false, false, false], fighter: 0,
  best: { score: 0, round: 0, combo: 0 }, record: { bouts: 0, titles: 0 }, taught: false,
  set: { music: 0.6, sfx: 0.8, shake: 1, flash: true, liquid: 'Blood' },
})
export const save = fresh()
try {
  const old = JSON.parse(localStorage.getItem(KEY) ?? 'null')
  if (old && typeof old === 'object') for (const k in save) {
    if (old[k] == null || typeof old[k] !== typeof save[k]) continue
    if (Array.isArray(save[k])) save[k] = save[k].map((v, i) => typeof old[k][i] === typeof v ? old[k][i] : v)
    else if (typeof save[k] === 'object') Object.assign(save[k], old[k])
    else save[k] = old[k]
  }
} catch { /* start clean */ }
export function keep() {
  try { localStorage.setItem(KEY, JSON.stringify(save)) } catch { /* private window */ }
}
