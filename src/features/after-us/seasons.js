import { Color } from 'three'

export const SEASONS = Object.freeze({
  spring: { label: 'Spring', note: 'Fresh green leaves, blossom, and soft morning haze.', foliage: '#acc879', ground: '#a4b586', sky: '#dbe6dc', water: '#87bab0', sun: '#fff0da', bloom: 1.35, snow: 0, fog: 190 },
  summer: { label: 'Summer', note: 'Deep green canopies, warm sunlight, and clear air.', foliage: '#648843', ground: '#a5a878', sky: '#e4dccb', water: '#76aaa5', sun: '#ffe2b5', bloom: 1, snow: 0, fog: 215 },
  autumn: { label: 'Autumn', note: 'Amber foliage, dry grass, and a warm, misty atmosphere.', foliage: '#c58943', ground: '#bba07a', sky: '#e2c6ae', water: '#8aaba4', sun: '#ffce96', bloom: .2, snow: 0, fog: 185 },
  winter: { label: 'Winter', note: 'Bare trees, snow-covered ground and roofs, and cool light.', foliage: '#aaa99a', ground: '#e2e8e8', sky: '#cddce7', water: '#b3ced9', sun: '#e5efff', bloom: 0, snow: 1, fog: 175 },
})
const palettes = Object.fromEntries(Object.entries(SEASONS).map(([key, value]) => [key, Object.fromEntries(['foliage', 'ground', 'sky', 'water', 'sun'].map(name => [name, new Color(value[name])]))]))
export function seasonName(value) { return Object.hasOwn(SEASONS, value) ? value : 'summer' }
export function seasonalFoliage(base, value, variation = .5, species = '') {
  const name = seasonName(value)
  const tint = palettes[name].foliage
  const evergreen = species === 'ivy' || species === 'fern'
  return base.clone().lerp(tint, name === 'autumn' ? (evergreen ? .25 : .65 + variation * .25) : name === 'winter' ? .65 : .3)
}
export function seasonalGround(base, value, coverage, road = false) {
  const name = seasonName(value)
  return base.lerp(palettes[name].ground, name === 'winter' ? (road ? .55 : .91) : (.12 + coverage * .35))
}
export function seasonalLighting(state, value) {
  const name = seasonName(value), palette = palettes[name]
  // Preserve darkness and sunrise/sunset; tint the existing daily lighting.
  const daylight = Math.min(1, state.sunIntensity / 1.5)
  state.sky.lerp(palette.sky, .5 * daylight)
  state.sun.lerp(palette.sun, .6)
  state.upper.lerp(palette.sky, .3 * daylight)
  state.ground.lerp(palette.ground, name === 'winter' ? .7 : .2)
  state.water.lerp(palette.water, .65 * daylight)
  if (name === 'winter') state.sunIntensity *= .78
  return state
}
