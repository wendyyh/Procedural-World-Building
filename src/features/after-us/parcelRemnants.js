import { cellAt, districtGroundAt, railZ, randomFactory } from './worldModel.js'

// Sample in parcel space. A return visit derives the same patch from the tile seed.
export function remnantSites(model, water) {
  const random = randomFactory(model.tileSeed ^ 0x5783b)
  const sites = []
  const count = 2 + Math.floor(random() * 4)
  for (let i = 0; i < 36 && sites.length < count; i++) {
    const x = random() * 16 - 8, z = random() * 16 - 8
    const y = districtGroundAt(model,x,z), cell = cellAt(x,z)
    if (y <= water + .05 || sites.some(p=>Math.hypot(x-p.x,z-p.z)<3)) continue
    const rail = Math.abs(model.oz + z - railZ(model.ox+x,model.oz+z))
    let kind = 'grass'
    if (model.moisture[cell] > .6) kind = 'reeds'
    else if (rail < 2.5) kind = 'sleepers'
    else if (!sites.length) kind = ['footing', 'fence', 'outbuilding'][model.tileSeed % 3]
    else if (sites.length === 1 && model.tileSeed % 4 !== 0) kind = 'scrub'
    if(['outbuilding','footing','fence'].includes(kind)){
      const corners=[-1.7,1.7].flatMap(dx=>[-1.2,1.2].map(dz=>districtGroundAt(model,x+dx,z+dz)))
      if(Math.min(...corners)<=water+.08 || Math.max(...corners)-Math.min(...corners)>.65)kind='grass'
    }
    sites.push({ x,y,z,kind,seed: Math.floor(random()*4294967295), angle:random()*Math.PI })
  }
  // Beyond the old neighborhood the disused line has an abutment on its
  // western approach and a fruiting verge on the eastern approach.
  if (Math.abs(model.cx)===2 && model.cz===0) {
    const verge=randomFactory(model.seed ^ 0x59c1)
    const x=Math.sign(model.cx)*(9+verge()*.7), z=1.1+verge()*.8
    const y=districtGroundAt(model,x,z)
    if(y>water+.05) sites.push({x,y,z,angle:0,seed:model.tileSeed,kind:model.cx>0?'scrub':'footing'})
  }
  return sites.filter(({x,z}) => !model.buildings.some(b => Math.abs(x-b.x)<b.width/2+2 && Math.abs(z-b.z)<b.depth/2+2))
}
