import { BufferGeometry,Color,Float32BufferAttribute,Vector3 } from 'three'
import { randomFactory,districtGroundAt } from './worldModel.js'
import { remnantSites } from './parcelRemnants.js'
export const V = (x,y,z) => new Vector3(x,y,z)
export const mix = (a,b,t) => a.clone().lerp(b,t)

export function meshBuilder(random, detailed = true) {
  const positions=[], colors=[], weights=[]
  const color = (hex,k=1) => new Color(hex).multiplyScalar(k)
  function triangle(a,b,c,tint) {
    weights.push(a.flex ?? 0,b.flex ?? 0,c.flex ?? 0)
    positions.push(...a.toArray(),...b.toArray(),...c.toArray())
    for (let i=0;i<3;i++) colors.push(tint.r,tint.g,tint.b)
  }
  function quad(a,b,c,d,tint){triangle(a,b,d,tint);triangle(b,c,d,tint)}
  function branch(a,b,r,s,hex) {
    const axis=b.clone().sub(a).normalize()
    const side=axis.clone().cross(Math.abs(axis.y)>.9?V(1,0,0):V(0,1,0)).normalize()
    const up=axis.clone().cross(side)
    const sides = !detailed && r < .05 ? 3 : 5
    const angle = Math.PI * 2 / sides
    const rim=(p,rad,i)=>p.clone().addScaledVector(side,rad*Math.cos(i*angle)).addScaledVector(up,rad*Math.sin(i*angle))
    for(let i=0;i<5;i++){
      const tint=color(hex,.85+.15*random())
      // Consume the same seeded colors at either detail level.
      if(i<sides)quad(rim(a,r,i),rim(a,r,i+1),rim(b,s,i+1),rim(b,s,i),tint)
    }
  }
  function leaf(p,angle,len,width,rise,hex) {
    const dx=Math.cos(angle), dz=Math.sin(angle), m=p.clone().add(V(dx*len*.47,rise*.75+len*.12,dz*len*.47))
    const halfWidth = !detailed && width < .035 ? width * 1.25 : width
    const edge=V(-dz*halfWidth,-width*.22,dx*halfWidth)
    const l=m.clone().add(edge), r=m.clone().sub(edge), end=p.clone().add(V(dx*len,rise,dz*len))
    end.flex = 1; l.flex = r.flex = .45
    if (!detailed) { quad(p,l,end,r,color(hex,.96)); return }
    const spine=m.clone().add(V(0,width*.38,0))
    spine.flex = .45
    quad(p,l,end,spine,color(hex,.84));quad(p,spine,end,r,color(hex,1.08))
  }
  function berry(p,rad) {
    const tint=color(random()<.5?'#9d4933':'#ae5947')
    for(let i=0;i<6;i++){
      const at=j=>p.clone().add(V(Math.cos(j*Math.PI/3)*rad,0,Math.sin(j*Math.PI/3)*rad))
      triangle(at(i),at(i+1),p.clone().add(V(0,rad,0)),tint)
      triangle(at(i+1),at(i),p.clone().add(V(0,-rad,0)),tint)
    }
  }
  function finish() {
  const geometry=new BufferGeometry()
  geometry.setAttribute('flex',new Float32BufferAttribute(weights,1))
  geometry.setAttribute('position',new Float32BufferAttribute(positions,3))
  geometry.setAttribute('color',new Float32BufferAttribute(colors,3))
  geometry.computeVertexNormals()
  return geometry
  }
  return {branch,leaf,berry,quad,color,finish}
}

export function gardenMesh(model, water, visit, detailed) {
  let random = randomFactory(model.tileSeed ^ 0x1235ac)
  const {branch,leaf,quad,color,finish}=meshBuilder(()=>random(),detailed)
  function block(x,y,z,w,h,d,angle,hex) {
    const verts=[]
    for(let row=0;row<2;row++)for(const [u,v] of [[-1,-1],[1,-1],[1,1],[-1,1]]){
      const dx=(u+(random()-.5)*.07)*w/2,dz=(v+(random()-.5)*.08)*d/2
      verts.push(V(x+dx*Math.cos(angle)-dz*Math.sin(angle),y+row*h+(random()-.5)*Math.min(.045,h*.3),z+dx*Math.sin(angle)+dz*Math.cos(angle)))
    }
    for(let i=0;i<4;i++){const j=(i+1)%4;quad(verts[i],verts[j],verts[j+4],verts[i+4],color(hex,.85+random()*.18))}
    quad(verts[4],verts[5],verts[6],verts[7],color(hex,1.12))
  }
  function patch(x,z,r,reeds=false) {
    for(let i=0;i<(detailed?72:27);i++){
      const a=random()*6.28, dist=Math.sqrt(random())*r, px=x+Math.cos(a)*dist,pz=z+Math.sin(a)*dist
      const py=districtGroundAt(model,px,pz)
      if(py<water || model.buildings.some(b=>Math.abs(px-b.x)<b.width/2 && Math.abs(pz-b.z)<b.depth/2))continue
      const p=V(px,py+.014,pz)
      for(let j=0;j<5;j++)leaf(p,random()*6.28,.08+random()*.19,.012+random()*.015,(.12+random()*.35)*(reeds?1.9:1),['#777642','#8c9059','#a6a066','#667446'][j%4])
      if(i%6===0)block(px,py,pz,.08+random()*.16,.035,.1,random()*3,'#968876')
    }
  }
  function masonry(x,y,z,full) {
    const rows=full?6:2
    for(let row=0;row<rows;row++){
      const num=full?(row<4?9:row===4?8:7):5-row
      for(let i=0;i<num;i++){
        const dx=(i-4)*.395+(row%2)*.14
        block(x+dx,y+row*.184,z,.39,.177,.42+random()*.045,(random()-.5)*.035,
          ['#916b55','#ac846a','#95745e','#a58068','#927b63','#b08e72'][Math.floor(random()*6)])
        if(row===rows-1 && random()<.65)block(x+dx,y+(row+1)*.184,z,.23,.018,.33,.03,'#7d8056')
      }
    }
    for(let i=0;i<15;i++){
      const px=x+(random()-.5)*4.3,pz=z+(random()-.5)*1.65
      block(px,districtGroundAt(model,px,pz),pz,.12+random()*.28,.05+random()*.1,.14,random()*3,'#98816a')
    }
  }
  for(const site of remnantSites(model,water)){
    random = randomFactory(site.seed)
    const {x,y,z,angle,kind}=site
    patch(x,z,1.4+random(),kind==='reeds')
    if(kind==='outbuilding'){
      // Two surviving faces of a former shed, with a window void and a broken sill.
      const place=(u,v,level,w,h,d,hex)=>block(x+u*Math.cos(angle)-v*Math.sin(angle),y+level,z+u*Math.sin(angle)+v*Math.cos(angle),w,h,d,angle,hex)
      for(let row=0;row<11;row++) for(let col=0;col<8;col++){
        if(row>7 && col<2 || row>5 && col>5 || row>=4 && row<=7 && col>=2 && col<=4)continue
        place((col-3.5)*.45+row%2*.09,0,row*.205,.445,.198,.36,['#94765e','#a68a70','#958069'][(row+col)%3])
      }
      for(let row=0;row<7;row++)for(let col=0;col<5;col++){
        if(row>5-col*.7)continue
        place(-1.64,.35+col*.42,row*.2,.36,.193,.41,'#9b826b')
      }
      // The old potting shed keeps its iron glazing bars, lamp bracket and
      // split apron. Both render distances use the same architectural silhouette.
      const here=(u,v,h)=>V(x+u*Math.cos(angle)-v*Math.sin(angle),y+h,z+u*Math.sin(angle)+v*Math.cos(angle))
      const iron=(a,b,r=.038)=>branch(here(...a),here(...b),r,r*.91,'#665b4c')
      for (const u of [-1.45,.1,1.55]) {
        iron([u,.08,0],[u,.08,2.55])
        iron([u,.08,2.55],[u,.98,2.94])
        iron([u,.98,2.94],[u,1.62,2.31])
      }
      // A few opaque, dirt-filmed pane remnants retain the roof pitch.
      const pane=(u,v)=>here(u,v,2.55+(v-.08)*.433)
      quad(pane(-1.43,.1),pane(-.82,.1),pane(-1.02,.48),pane(-1.43,.67),color('#99a99b'))
      quad(pane(.12,.1),pane(.63,.1),pane(.42,.51),pane(.12,.39),color('#a4b4a7'))
      for(const u of [-1.45,.1,1.55])place(u,.08,2.48,.12,.10,.11,'#996f50')
      iron([-1.45,.98,2.94],[1.55,.98,2.94])
      iron([-1.45,1.62,2.31],[.1,1.62,2.31])
      iron([-1.45,1.62,.11],[-1.45,1.62,2.31])
      iron([1.4,-.15,1.25],[1.4,-.62,1.7])
      iron([1.4,-.62,1.7],[1.4,-.79,1.7])
      place(1.4,-.79,1.54,.32,.1,.28,'#52574c')
      place(1.4,-.79,1.49,.21,.06,.18,'#c7bc92')
      // Broken sill slabs follow the slope, with exposed soil between rows.
      for(let i=-3;i<4;i++) for(let j=0;j<3;j++){
        if((i+j+4)%6===0)continue
        const pt=here(i*.55,-.48-j*.70,0)
        block(pt.x,districtGroundAt(model,pt.x,pt.z)-.035,pt.z,.49,.095,.56,angle+.025*Math.sin(i+j),'#a99a80')
      }
      const shrub=here(-1.5,.95,.02)
      for(let stem=0;stem<17;stem++){
        const a=stem*2.399, h=.65+.56*Math.cos(stem*.51)**2
        const tip=shrub.clone().add(V(Math.cos(a)*.66,h,Math.sin(a)*.66))
        branch(shrub,tip,.024,.009,'#73624e')
        for(let k=0;k<8;k++){
          const dir=a+k*2.4
          leaf(mix(shrub,tip,.28+k*.10),dir,.23,.065,.10,k%2?'#72804f':'#596b3f')
        }
      }
      for(let strand=0;strand<6;strand++){
        const u=-1.3+strand*.17
        let prev=here(u,.98,2.94)
        for(let j=1;j<=9-strand%3;j++){
          const next=here(u+.09*Math.sin(j*.6+strand),.97+.06*Math.sin(j*.8),2.94-j*.13)
          branch(prev,next,.014,.012,'#686b48')
          leaf(next,j*2.4+strand,.16,.048,-.10,j%2?'#808852':'#5e7043')
          prev=next
        }
      }
      place(-.22,.02,.79,1.58,.095,.51,'#8d8574')
      place(.15,1.15,.015,2.75,.10,.19,'#766856')
    }
    if(kind==='footing')masonry(x,y,z,false)
    if(kind==='sleepers')for(let i=0;i<3;i++)block(x,y+.01,z+i*.4,1.45,.13,.22,angle,'#766a57')
    if(kind==='fence'){
      for(const dx of [-.9,.9])block(x+dx,y,z,.13,.65+random()*.4,.15,.05,'#756c58')
      branch(V(x-.9,y+.54,z),V(x+.9,y+.39,z),.045,.04,'#8b7962')
    }
  }
  // Reed colonies follow exposed tidal mud. Fractured stone appears on
  // northern scarps, with flatter beds at their base.
  random=randomFactory(model.tileSeed ^ 0x25bc1)
  for(let i=0;i<88;i++){
    const x=random()*22-11,z=random()*22-11,y=districtGroundAt(model,x,z)
    if(model.buildings.some(b=>Math.abs(x-b.x)<b.width/2+.7 && Math.abs(z-b.z)<b.depth/2+.7))continue
    const latitude=model.oz+z
    if(latitude>16 && y>water-.18 && y<water+.32){
      for(let stem=0;stem<14;stem++){
        const px=x+(random()-.5)*1.4,pz=z+(random()-.5)*1.4
        const base=V(px,districtGroundAt(model,px,pz),pz)
        for(let k=0;k<3;k++)leaf(base,random()*6.28,.16+random()*.26,.022,.4+random()*.56,k===0?'#a69d69':'#788651')
      }

    }
  }
  if(visit){
    random = randomFactory(model.tileSeed ^ 9007)
    const {wall,post,shrubs}=visit
    masonry(wall.x,wall.y,wall.z,true)
    patch(wall.x-.8,wall.z-.4,1.25)
    if(post){block(post.x,post.y,post.z,.26,1.3,.25,.06,'#807061');patch(post.x,post.z,.65)}
    for(const s of shrubs) patch(s.x,s.z,1.25)
  }
  return finish()
}


export const berrySeed=site=>Math.round(site.x*104729+site.z*65537)
// Keep established canes in place as new shoots appear. Each cane has its own
// random stream so adding next year's branches cannot reshuffle last year's.
export function berryMesh(seed,season,detailed) {
    const {branch,leaf,berry,finish}=meshBuilder(()=>.6,detailed)
    const count=Math.min(detailed?20:10,1+season)
    for(let i=0;i<count;i++){
      const rand=randomFactory((seed+i*7919)>>>0)
      const years=season-i
      const maturity=1-Math.exp(-(years+.6)/7)
      const height=.17+maturity*(1.25+rand()*.75)
      const a=i*2.399+rand()*.6, spread=(.05+.98*maturity)*(.55+rand()*.6)
      const along=(t,bend)=>V(Math.cos(a+bend)*spread*t*t,height*t,Math.sin(a+bend)*spread*t*t)
      const nodes=[V(0,0,0),along(.4,.2),along(.73,-.09),along(1,.05)]
      for(let n=0;n<3;n++) branch(nodes[n],nodes[n+1],(.009+.031*maturity)*(1-n*.26),(.009+.031*maturity)*(1-(n+1)*.26),'#716046')
      const laterals=2+Math.floor(maturity*6)
      for(let j=0;j<laterals;j++){
        const u=.27+.71*j/laterals,segment=u<.4?0:u<.73?1:2
        const base=mix(nodes[segment],nodes[segment+1],(u-[0,.4,.73][segment])/[.4,.33,.27][segment])
        const dir=a+(j%2?1:-1)*(.8+rand()),span=.045+(.16+rand()*.23)*maturity
        const end=base.clone().add(V(Math.cos(dir)*span,span*.64,Math.sin(dir)*span))
        branch(base,end,.004+.01*maturity,.002,'#887851')
        const leafCount=detailed?8:4
        for(let k=0;k<leafCount;k++){
          const tint=['#516d3c','#75884c','#607c43','#859357'][Math.floor(rand()*4)]
          const len=.078+rand()*.09+.13*maturity
          leaf(mix(base,end,k/leafCount),dir+(k%2?1:-1)*(.6+rand()),len,len*(.21+.06*rand()),len*(.21+rand()*.4),tint)
        }
        if(years>=5 && i%3===0 && j%3===1) for(let k=0;k<3;k++)
          berry(end.clone().add(V(.036*Math.cos(k*2),-.022*k,.035*Math.sin(k*2))),.032)
      }
    }
    return finish()
}
