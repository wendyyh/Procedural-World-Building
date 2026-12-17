export const MAX_ROOM_FLOORS = 4

export const ROOF_LABELS = {
  flat: 'Flat terrace', gable: 'Pitched', sawtooth: 'Sawtooth', shed: 'Single slope', butterfly: 'Butterfly',
}

// Named starting points for the same residential grammar used by both players.
export const housingDesigns = [
  { name: 'Brick cottage', detail: 'One storey under a pitched ridge.', width: 4, depth: 3.5, floors: 1, roofForm: 'gable', material: 'brick', variant: 'cottage' },
  { name: 'Gallery walk-up', detail: 'Repeated arches along a wide brick frontage.', width: 6, depth: 4, floors: 2, roofForm: 'flat', material: 'brick', variant: 'arcade' },
  { name: 'Sawtooth loft', detail: 'A low, wide loft with three repeating roof bays.', width: 6, depth: 4.5, floors: 1, roofForm: 'sawtooth', material: 'concrete', variant: 'terrace' },
  { name: 'Sloping studio', detail: 'A single roof plane rises toward one end wall.', width: 4.5, depth: 5, floors: 1, roofForm: 'shed', material: 'brick', variant: 'terrace' },
  { name: 'Butterfly duplex', detail: 'Two roof planes fold inward above two floors.', width: 5.5, depth: 4, floors: 2, roofForm: 'butterfly', material: 'concrete', variant: 'terrace' },
  { name: 'Narrow tower', detail: 'Four floors repeat on a compact concrete footprint.', width: 3, depth: 3.5, floors: 4, roofForm: 'flat', material: 'concrete', variant: 'townhouse' },
]

export function housingShape({ floors, roofForm, material, variant }) {
  return { floors, roofForm, material, variant }
}

// The parcel drawing tool fits a requested amount of usable floor space into
// complete repeated storeys. The cap is a design constraint of the studio.
export function fitStoreys(width, depth, targetArea) {
  const footprint = width * depth
  const floors = Math.min(MAX_ROOM_FLOORS, Math.max(1, Math.ceil(targetArea / footprint)))
  return { footprint, floors, builtArea: footprint * floors }
}

export function frontBayCount(width, variant) {
  return Math.max(2, Math.round(width / (variant === 'workshop' ? 2 : 1.8)))
}
