// Shared silhouettes for quick slots and the object inspector. Each kit has its
// own visual grammar, with one ground line, consistent scale and soft shading.
const C = { wall: '#d8b99c', side: '#b79478', roof: '#9b7861', glass: '#b9d8cf', frame: '#668378', leaf: '#6d8c53', light: '#a0b776', dark: '#466b48', soil: '#c4b69a' }

function Building({ kind }) {
  if (kind === 'room') return <>
    <path d="m15 31 27-13 24 12-27 14Z" fill={C.roof} />
    <path d="m15 31 24 13v22L15 53Z" fill={C.side} />
    <path d="m39 44 27-14v23L39 66Z" fill={C.wall} />
    <path d="m15 31 27-13 24 12-27 14Z" fill="#dfc6ad" />
    <path d="m22 31 20-9 16 8-19 10Z" fill="#ae9d84" />
    <path d="m20 37 8 4v8l-8-4Zm27 7 7-4v8l-7 4Z" fill={C.frame} />
    <path d="m57 49 6-3V35l-6 3Z" fill="#7c6b58" />
    <path d="m40 62 5 2 22-11-3-2Z" fill={C.soil} />
  </>
  if (kind === 'workshop') return <>
    <path d="m10 39 33-16 29 14-33 16Z" fill="#839084" />
    <path d="M10 39v17l29 14V53Z" fill={C.side} />
    <path d="m39 53 33-16v17L39 70Z" fill={C.wall} />
    <path d="m10 39 7-12 29 14-7 12Zm11-5 7-12 29 14-7 12Zm11-5 7-12 29 14-7 12Z" fill="#81958b" />
    <path d="m17 27 4 2v5l-4 2Zm11-5 4 2v5l-4 2Zm11-5 4 2v5l-4 2Z" fill="#c9dfd4" />
    <path d="m17 44 14 7v13l-14-7Z" fill="#6c7f73" />
    <path d="m22 47 1 12m4-10 1 12" stroke="#b1b5a2" />
    <path d="m46 53 18-9v6l-18 9Z" fill={C.frame} />
    <path d="m52 50 1 6m5-9 1 6" stroke="#d7c3a5" />
  </>
  if (kind === 'glasshouse') return <>
    <path d="m13 52 28-14 27 13-28 15Z" fill={C.soil} />
    <path d="M13 52V34c0-21 27-21 27 0v32l28-15V20C68 0 41 0 41 20v18Z" fill={C.glass} opacity=".65" />
    <g stroke={C.frame} strokeWidth="1.6" strokeLinejoin="round">
      <path d="M13 52V34c0-21 27-21 27 0v32M27 45V27c0-21 27-21 27 0v31M41 38V20c0-21 27-21 27 0v31M13 34l28-14m-1 14 28-14M26.5 18l28-14M13 52l27 14 28-15" />
      <path d="M21 56V36l11 5v21M13 43l27 13 28-15" />
    </g>
    <path d="m45 52 5-3 3 1v4l-5 2Z" fill="#759262" />
  </>
  return <>
    <path d="m12 52 29-14 28 14-29 15Z" fill={C.soil} />
    <path d="M15 53V27l8 4v-9l9 4v-8l8 4v31l-9 5V43l-8-4v15Z" fill={C.side} />
    <path d="m40 22 10-5v8l8-4v9l9-4v26l-9 4V39l-9 4v18l-9 5Z" fill={C.wall} />
    <path d="m15 27 4-2 8 4-4 2m9-5 4-2 8 4-4 2" stroke="#e8d2b7" strokeWidth="2" />
    <path d="m19 58 5-3 6 3-5 3Zm29 6 5-3 7 3-5 3Z" fill="#ac987e" />
    <path d="m55 53 1-8 5-5m-5 8-5-3" stroke={C.dark} strokeWidth="1.5" />
    <path d="m50 44 4-2 2 5Zm8-4 5-2-1 5Z" fill={C.leaf} />
  </>
}
function FernFrond({ x, y, angle, size = 1 }) {
  return <g transform={`translate(${x} ${y}) rotate(${angle}) scale(${size})`}>
    <path d="M0 0C-2-12-1-27 2-42" stroke={C.dark} strokeWidth="1.4" />
    {[[-7, 12], [-14, 11], [-21, 9], [-28, 7], [-34, 4]].map(([y, w]) => <g key={y}><path d={`M0 ${y}Q${-w} ${y+1} ${-w} ${y-8}Q-2 ${y-6} 0 ${y}Z`} fill={C.leaf} /><path d={`M0 ${y-2}Q${w} ${y-3} ${w} ${y-10}Q2 ${y-7} 0 ${y-2}Z`} fill={C.light} /></g>)}
    <path d="M1-35q-5-5 1-10 4 7-1 10" fill={C.leaf} />
  </g>
}
function Plant({ kind }) {
  if (kind === 'fern') return <>
    <FernFrond x={40} y={64} angle={-48} size={.86} />
    <FernFrond x={40} y={64} angle={43} size={.95} />
    <FernFrond x={40} y={64} angle={-19} size={1.12} />
    <FernFrond x={40} y={64} angle={15} size={1.2} />
    <path d="M40 64q-10-19-5-23c5-4 8 6 2 6" stroke={C.dark} strokeWidth="2" />
  </>
  if (kind === 'ivy') return <>
    <path d="m32 60 24-12V9L32 21Z" fill="#ddd7c6" />
    <path d="m32 32 24-12m-24 24 24-12m-24 24 24-12M44 15v11m0 12v12" stroke="#c6c0ac" strokeWidth="1" />
    <path d="M28 64c15-13 0-23 14-36s0-16 11-23M36 43l-14-9m19-5 18-6M35 53l17-5" stroke={C.dark} strokeWidth="2" />
    {[[26,35,-35],[34,51,20],[45,31,35],[49,17,-20],[54,48,35],[34,22,-35],[25,58,-20]].map(([x,y,a]) => <path key={`${x}/${y}`} transform={`translate(${x} ${y}) rotate(${a})`} d="M0 6-8 0-5-2-6-8 0-5 6-8 5-2 8 0Z" fill={C.dark} stroke="#759068" strokeWidth=".6" />)}
  </>
  if (kind === 'birch') return <>
    <path d="m37 64 2-39 4-1 1 40Z" fill="#f2eee0" stroke="#a9aa93" strokeWidth=".8" />
    <path d="m40 42-10-12m12 8 10-14" stroke="#e8e5d6" strokeWidth="2.4" />
    <path d="m39 55 4-1m-4-8 4 1m-3-12 3-1" stroke="#777e6c" strokeWidth="1.5" />
    <path d="M24 35c-10-6-5-16 1-18-3-9 8-16 15-11 9-5 20 3 17 11 10 5 9 16 1 19-1 9-13 10-18 4-7 6-18 3-16-5Z" fill={C.light} />
    <path d="M47 8c15 0 8 11 13 15 8 10-3 21-15 17 8-6 2-13 6-17 4-6-1-11-4-15Z" fill={C.leaf} />
    <g fill="#c4ce91"><ellipse cx="30" cy="19" rx="4" ry="6" transform="rotate(30 30 19)" /><ellipse cx="39" cy="12" rx="3" ry="5" /><ellipse cx="29" cy="30" rx="3" ry="4" /></g>
  </>
  return <>
    <path d="M16 63c9-6 38-6 49 0" stroke="#a5ac7b" strokeWidth="3" strokeLinecap="round" />
    <g fill="none" strokeLinecap="round">
      <path d="M22 62q-2-18-9-26m16 26q-6-19-3-31m6 29q3-26-1-37m10 38q-4-15 1-31m4 30q0-20 7-31m0 33q1-15 10-23" stroke={C.leaf} strokeWidth="2" />
      <path d="m18 61 1-15m17 15 2-20m20 22 8-16" stroke={C.light} strokeWidth="2" />
      <path d="M25 59 20 34m26 23 4-33m-11 34-2-15" stroke={C.dark} strokeWidth="1.2" />
    </g>
    {[[20,33,'#e7dfc0'],[50,23,'#d7b5af'],[37,42,'#eee6c8']].map(([x,y,c]) => <g key={x} transform={`translate(${x} ${y})`} fill={c}><circle cx="-3" cy="0" r="3"/><circle cx="3" cy="0" r="3"/><circle cx="0" cy="-3" r="3"/><circle cx="0" cy="3" r="3"/><circle r="2" fill="#bb9957"/></g>)}
  </>
}
function Lens() {
  return <g strokeLinejoin="round">
    <path d="m43 48 7-8 17 15-7 8z" fill="#826651"/>
    <path d="m46 48 4-4 13 12-3 3z" fill="#c59771"/>
    <path d="m12 28 10-13 17-4 14 9 4 15-9 14-17 4-15-9z" fill="#576357"/>
    <path d="m17 28 9-10 12-3 11 8 3 11-7 11-13 3-12-7z" fill="#a5bdab"/>
    <path d="m21 28 8-8 8-1-9 7-6 10z" fill="#f3eed3"/>
  </g>
}

export function KitIcon({ kind }) {
  return <svg viewBox="0 0 80 76" fill="none" aria-hidden="true"><ellipse cx="40" cy="67" rx="27" ry="4" fill="#64734c" opacity=".08" />{['room', 'workshop', 'glasshouse', 'ruin'].includes(kind) ? <Building kind={kind} /> : kind === 'inspect' ? <Lens /> : <Plant kind={kind} />}</svg>
}
