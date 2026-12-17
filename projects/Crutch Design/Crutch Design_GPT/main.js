import * as T from 'three'
import {OrbitControls} from 'three/addons/controls/OrbitControls.js'
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js'
import parts from './mesh.json'
import {solve} from './mechanics.mjs'
document.documentElement.lang='he'
document.documentElement.dir='rtl'
document.title='תכן ביומכני | קב אמה טלסקופי'
const $=id=>document.getElementById(id)
$('app').innerHTML=`
<header>
<div class="title"><small>תכן ביומכני</small><h1>קב אמה טלסקופי</h1></div>
<nav id="tools" aria-label="תצוגת המודל">
<button id="whole" class="on">מכלול</button><button id="grip">ידית וחבק</button><button id="detail">נעילה</button><button id="cut">חתך</button>
</nav>
<div class="brand" dir="ltr"><svg width="32" height="34" viewBox="0 0 32 34" fill="none" stroke="currentColor" stroke-width="2"><path d="m2 10 14-7 14 7-14 7zM2 17l14 7 14-7M2 24l14 7 14-7"/></svg>CRUTCH <b>01</b></div>
</header>
<main>
<aside id="params">
<h2>נתוני התכן</h2>
<label>גובה הידית <output id="height"></output><input id="h" type="range" min="765" max="925" step="20" value="845"></label>
<label>מסת המשתמש <output id="mass"></output><input id="m" type="range" min="40" max="140" value="100"></label>
<label>תרחיש עומס<select id="load"><option value=".5">הליכה · 50% ממשקל הגוף</option><option value="1">שימוש חריג · מלוא המשקל</option><option value=".25">תמיכה קלה · 25% מהמשקל</option></select></label>
<label>ציר קדחי הנעילה<select id="axis"><option value="0">צדי · על הציר הניטרלי</option><option value="1">קדמי · בכיוון הכפיפה</option></select></label>
<hr><h2>כוח על הידית <output id="force"></output></h2>
<svg viewBox="0 0 256 74" id="plot" dir="ltr"></svg>
<div class="row"><span id="cycle">מחזור הליכה</span><button id="play">הפעלת עומס</button></div>
<p>הגרף מציג את העומס הרגעי. ערכי השיא מחושבים עבור הקב המורכב.</p>
<button id="notes">הנחות, נוסחאות ומגבלות ↗</button>
</aside>
<section id="stage">
<svg id="labels" aria-hidden="true"></svg>
</section>
<div id="dock">
<div id="display">
<button id="focus" title="הצגת המודל בלבד" aria-label="הסתרה והצגה של לוחות המידע"><svg viewBox="0 0 24 24"><path d="M9 4H4v5m11-5h5v5M4 15v5h5m6 0h5v-5"/></svg></button>
<button id="tags" class="on" title="תוויות רכיבים" aria-label="תוויות רכיבים"><svg viewBox="0 0 24 24"><path d="M3 4h9l9 9-8 8-10-10z"/><circle cx="8" cy="9" r="1"/></svg></button>
<button id="reset" title="איפוס זווית ומרחק" aria-label="איפוס המצלמה"><svg viewBox="0 0 24 24"><path d="M4 4v6h6M4 10a8 8 0 1 1 2 8"/></svg></button>
</div>
<div id="timeline">
<button id="auto" aria-label="השהיית הפירוק"></button>
<div class="track"><div class="row"><button id="apart">פירוק לשכבות</button><output id="percent" for="spread"></output></div>
<input type="range" id="spread" min="0" max="100" step="0.1" value="0" aria-label="שיעור הפירוק"></div>
<button id="join" title="הרכבה מחדש" aria-label="הרכבה מחדש"><svg viewBox="0 0 24 24"><path d="M3 7l9-5 9 5-9 5zM3 12l9 5 9-5M3 17l9 5 9-5"/></svg></button>
</div>
<div id="hint">גרירה לסיבוב &nbsp; · &nbsp; גלילה להגדלה</div>
</div>
<aside id="results">
<h2>חתך קריטי <small>Al 6061-T6</small></h2>
<div class="metric"><span>מאמץ נומינלי מרבי</span><strong id="stress"></strong></div>
<div class="pair"><div>בטיחות סטטית<strong id="stat"></strong></div><div>עייפות בהליכה<strong id="fat"></strong></div></div>
<hr><h2>מאמץ בחתך הנטו</h2>
<svg id="cross" viewBox="0 0 264 148"></svg>
<div class="row"><span>לחיצה</span><i></i><span>מתיחה</span></div>
<dl id="spec"></dl>
<p id="warning"></p>
</aside>
<div id="drawers"><button data-panel="params">נתוני התכן</button><button data-panel="results">ניתוח מאמצים</button></div>
</main>
<footer>מודל לימודי ראשוני · ניתוח צינור חיצוני בלבד · אינו אישור בטיחות או מפרט לייצור</footer>
<dialog id="info"><button id="close">סגירה ×</button><h2>מודל החישוב</h2>
<p>הכוח פועל במרחק 55 מ״מ מהציר. מניחים שהחיבור התחתון של המקטע העליון מעביר כוח ומומנט מאזנים. החצים מתארים כוחות אנכיים בלבד. בקב חופשי נדרשת גם תגובה מהאמה או כוח אופקי לשיווי משקל.</p>
<pre>F = αmg      M = F × 55 mm
σ = F/A + Mc/I      nᵧ = 276/σ
1/nf = 2.3 × σwalk/2 × (1/96 + 1/310)</pre>
<p>השטח ומומנט ההתמד מחושבים לאחר הסרת שני קדחים מנוגדים. המאמץ הוא גודל הלחיצה בסיב הקיצוני. הצבעים מציגים מאמץ אורכי בחתך, ללא ריכוז מקומי. אין כאן פתרון אלמנטים סופיים תלת־ממדי.</p>
<p>עייפות לפי גודמן למחזור מאפס עד חצי משקל גוף, גם כשנבחר עומס חריג. הנחת רגישות שמרנית ביחס למאמץ הממוצע עם אותו מקדם 2.3 לשני האיברים. חוזק עייפות משוער 96 מגפ״ס ב־500 מיליון מחזורים, ללא תיקוני סביבה וגימור. לאלומיניום אין גבול עייפות מוחלט.</p>
<p>שינוי הגובה משנה את החפיפה. זרוע הכוח נשארת קבועה ולכן מאמץ החתך במודל זה אינו תלוי בגובה. שינוי כיוון הקדחים מייצג חלופת ייצור. הפירוק סכמטי. לפני ייצור נדרשים בדיקות מגע, קריסה, עייפות, החלקה וחוזק המכלול וניסויים לפי התקן הרלוונטי.</p></dialog>`
$('notes').onclick=()=>$('info').showModal()
$('close').onclick=()=>$('info').close()
const scene=new T.Scene(), cam=new T.OrthographicCamera(-1,1,1,-1,1,5000)
cam.up.set(0,0,1)
const renderer=new T.WebGLRenderer({alpha:true,antialias:true})
const pixelRatio=Math.min(devicePixelRatio,1.6)
renderer.setPixelRatio(pixelRatio)
renderer.localClippingEnabled=true
const stage=$('stage')
stage.append(renderer.domElement)
const orbit=new OrbitControls(cam,renderer.domElement)
orbit.enablePan=false
orbit.minZoom=.65;orbit.maxZoom=7
const env=new T.PMREMGenerator(renderer)
scene.environment=env.fromScene(new RoomEnvironment(),.04).texture
scene.environmentIntensity=1.05
const root=new T.Group()
scene.add(root)
const edge=new T.DirectionalLight(0x82edff,3.5)
edge.position.set(-2,3,1);scene.add(edge)
const fill=new T.DirectionalLight(0x92baff,1.3)
fill.position.set(-2,-1,-2);scene.add(fill)
const key=new T.DirectionalLight(0xffffff,2)
key.position.set(4,-4,6);scene.add(key)
const plane=new T.Plane(new T.Vector3(0,1,0),0)
const items=parts.map(p=>{
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(p.pos,3))
  geo.setIndex(p.idx);geo.computeVertexNormals()
  const metal=['Upper_6061','Slider_6061','Spring','Button_0','Button_2'].includes(p.name)
  const tint={'#008b87':'#10b9ad','#37aaa3':'#2dc6bb','#233747':'#354862','#182733':'#202e41','#374d58':'#445870','#e69733':'#ffae44','#92a8b6':'#90a7bb'}
  const mat=new T.MeshStandardMaterial({color:tint[p.color]||p.color,metalness:metal?.76:.21,roughness:metal?.32:.47,side:T.DoubleSide})
  const mesh=new T.Mesh(geo,mat)
  root.add(mesh)
  return {mesh,...p}
})
let h,m,ratio,front,q,view='whole',running=false,phase=.25,w,H,dirty=true
const fmt=(n,d=1)=>n.toFixed(d)
function update(){
  h=+$('h').value;m=+$('m').value;ratio=+$('load').value;front=+$('axis').value
  q=solve(m,ratio,front,h)
  for(const el of [$('m'),$('h')])el.style.setProperty('--p',(el.value-el.min)/(el.max-el.min)*100+'%')
  $('height').value=h+' mm';$('mass').value=m+' kg'
  $('stress').innerHTML=fmt(q.stress)+' <em>MPa</em>'
  for(const [id,val] of [['stat',q.staticN],['fat',q.fatigue]]){
    $(id).textContent=fmt(val,2)
    $(id).style.color=val<1?'#ff897b':val<2?'#ffc16e':'#70ecda'
  }
  $('spec').innerHTML=[['מומנט כפיפה',fmt(q.M/1000,2)+' N·m'],['שטח נטו',fmt(q.A)+' mm²'],['מומנט התמד',fmt(q.I,0)+' mm⁴'],['חפיפת הצינורות',q.overlap+' mm'],['גובה הנעילה','505 mm']].map(([a,b])=>'<dt>'+a+'</dt><dd>'+b+'</dd>').join('')
  $('warning').textContent=q.fatigue<1?'אזהרה · אומדן העייפות נמוך מ־1.':'מקדם העייפות מתייחס להליכה בלבד. ריכוז מאמצים מקומי אינו נכלל בבדיקה הסטטית.'
  const a=q.F/q.A,b=q.M*14/q.I
  $('cross').innerHTML=`<defs><linearGradient id="g"><stop stop-color="#5ea6ff"/><stop offset="${(1-a/b)/2}" stop-color="#e3e9e7"/><stop offset="1" stop-color="#ff995e"/></linearGradient><mask id="hole"><rect width="264" height="148" fill="white"/><rect x="114.86" y="7" width="34.28" height="134" transform="rotate(${90*front} 132 74)"/></mask></defs>
  <circle cx="132" cy="74" r="54.64" fill="none" stroke="url(#g)" stroke-width="10.72" mask="url(#hole)"/>
  <path d="M132 3V145 M48 74H216" stroke="#74878f" stroke-dasharray="4 4"/>
  <g font-size="13" fill="#e3f2ff" text-anchor="middle" direction="ltr"><text x="33" y="67">+${fmt(q.stress-2*a)}</text><text x="230" y="67">−${fmt(q.stress)}</text><text x="132" y="65">Ø8</text><text x="132" y="96">MPa</text></g>`
  $('cycle').textContent=ratio===.5?'מחזור הליכה משוער':'מחזור העמסה משוער'
  graph();pose()
}
// Components keep their CAD origin. These offsets describe an exploded
// illustration, not the order in which a technician should remove them.
const V=T.Vector3
const normal=new V(-.52,-1,.57).normalize()
const smooth=(x,a=0,b=1)=>T.MathUtils.smoothstep(x,a,b)
const mix=T.MathUtils.lerp
const capture=/[?&](render|capture)\b/.test(location.search)
// Restore full resolution at rest on machines using software WebGL.
const gl=renderer.getContext()
const debug=gl.getExtension('WEBGL_debug_renderer_info')
const software=debug&&/SwiftShader|llvmpipe|software/i.test(gl.getParameter(debug.UNMASKED_RENDERER_WEBGL))
const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches
let spread=reduce?1:0, travel=null, pausedTravel=null,showTags=true,cinematic=0
let focus=0,lock=0,transition=null
const byName=Object.fromEntries(items.map(p=>[p.name,p.mesh]))
const states={whole:[0,0],grip:[1,0],detail:[0,1],cut:[0,1]}

function pose(){
  const cap=smooth(spread,0,.28),shell=smooth(spread,.04,.39)
  const handle=smooth(spread,.16,.54), tube=smooth(spread,.36,.88)
  const mechanism=smooth(spread,.54,1),foot=smooth(spread,.32,.68)
  const upperX=-83*tube
  // Expand the locking mechanism on a shorter scale in the macro view.
  const dist=mix(1,.26,lock)
  const dx=upperX*dist
  for(const {mesh,group,name} of items){
    const base=['upper','head'].includes(group)
    const pos=mesh.position
    pos.set(base?dx:0,0,base?h:0)
    mesh.rotation.z=['upper','lower','lock'].includes(group)?front*Math.PI/2:0
    switch(name){
      case 'Cap':pos.z+=65*cap;break
      case 'Cuff':case 'Cuff_stripe':pos.x+=36*shell;break
      case 'Liner':pos.x+=160*shell;pos.z+=15*shell;break
      case 'Grip_end':pos.x+=203*shell;break
      case 'Grip':pos.x+=143*handle;break
      case 'Ferrule':case 'Trim':pos.z-=60*tube*dist;break
      case 'Guide':pos.z-=109*tube*dist;break
      case 'Slider_6061':pos.x=98*tube*dist;break
      case 'Rubber_tip':pos.set(98*tube,0,-87*foot);break
      case 'Foot_band':pos.set(98*tube,0,-59*foot);break
      case 'Spring':case 'Button_0':case 'Button_2':{
        pos.x=98*tube*dist
        pos.x-=98*mechanism*dist
        if(name!=='Spring'){
          const sign=name==='Button_0'?1:-1
          const offset=sign*mechanism*mix(88,22,lock)
          if(front)pos.x-=offset*1.55
          else pos.y+=offset
        }
        break
      }
      default:if(name.startsWith('Rib_'))pos.x+=143*handle
    }
    const clip=view==='cut'&&group!=='lock'
    if(!!mesh.material.clippingPlanes?.length!==clip){
      mesh.material.clippingPlanes=clip?[plane]:null
      mesh.material.needsUpdate=true
    }
  }
  $('percent').value=Math.round(100*spread)+'%'
  $('spread').value=spread*100
  $('spread').style.setProperty('--p',spread*100+'%')
  frame()
}
function frame(){
  const zoom=focus+cinematic
  const ratio=w/H
  const angle=mix(.28,.83,smooth(ratio,.45,1.6))
  const tilt=angle*(1-lock)*(1-.55*zoom)
  root.quaternion.setFromAxisAngle(normal,-tilt)
  // Short orbit around the exposed grip during the guided camera pass.
  root.rotateZ(cinematic*(.52-spread)*.8)
  // Keep the optical center on the active group, even as the height changes.
  const mid=(h+235)/2-15*spread
  const target=new V(mix(33+24*spread,53+43*spread,zoom),0,mix(mid,h+96,zoom))
  target.lerp(new V(0,0,497),lock)
  root.position.copy(target).applyQuaternion(root.quaternion).negate()
  const full=Math.max((h+235+150*spread)*(.92*Math.cos(tilt)+.14), (h+235+150*spread)*(.86*Math.sin(tilt)+.34)/ratio)
  const span=mix(mix(full,Math.max(436,560/ratio),zoom),Math.max(139,(122+32*spread)/ratio),lock)
  cam.top=span*(.5+padY/H);cam.bottom=-cam.top
  cam.right=span*(w*.5+padX)/H;cam.left=-cam.right
  cam.updateProjectionMatrix()
  root.updateMatrixWorld()
  dirty=true
}
function reset(){
  orbit.target.set(0,0,0)
  cam.position.copy(normal).multiplyScalar(1900)
  cam.zoom=1;cam.updateProjectionMatrix();orbit.update();dirty=true
}
function autoIcon(){
  $('auto').innerHTML='<svg viewBox="0 0 24 24">'+(travel||capture&&spread<1?'<path stroke-width="4" d="M8 5v14M16 5v14"/>':spread===1?'<path d="M4 4v6h6M4 10a8 8 0 1 1 2 8"/>':'<path fill="currentColor" d="M7 4l12 8-12 8z"/>')+'</svg>'
  $('auto').setAttribute('aria-label',travel?'השהיה':spread===1?'ניגון חוזר':'המשך פירוק')
}
function stop(){
  travel=null;pausedTravel=null
  // Preserve the current framing if a user takes over during the opening.
  focus+=cinematic;cinematic=0
  autoIcon()
}
function travelTo(end,intro=false){
  stop()
  travel={from:spread,end,intro,start:null,duration:intro?8500:Math.max(450,Math.abs(end-spread)*3600)}
  autoIcon()
}
function select(id,animated=true){
  stop()
  $(view).classList.remove('on');view=id;$(view).classList.add('on')
  const [a,b]=states[id]
  transition=null
  reset()
  if(!animated||reduce){focus=a;lock=b}
  else transition={from:[focus,lock],to:[a,b],start:performance.now()}
  pose()
}
for(const id of Object.keys(states))$(id).onclick=()=>select(id)
$('auto').onclick=()=>{
  if(travel){
    pausedTravel={...travel,elapsed:travel.start===null?0:last-travel.start}
    travel=null;autoIcon();return
  }
  if(pausedTravel){
    travel={...pausedTravel,start:performance.now()-pausedTravel.elapsed}
    pausedTravel=null;autoIcon();return
  }
  if(spread>=.999){
    spread=0;select('whole',false);travelTo(1,true)
  }else travelTo(1)
}
$('join').onclick=()=>travelTo(0)
$('apart').onclick=()=>travelTo(spread>=.999?0:1)
$('spread').onpointerdown=stop
$('spread').oninput=()=>{
  stop();spread=+$('spread').value/100
  if(view==='whole'&&focus>0&&!transition)transition={from:[focus,lock],to:[0,0],start:performance.now()}
  pose();autoIcon()
}
$('tags').onclick=()=>{showTags=!showTags;$('tags').classList.toggle('on',showTags);dirty=true}
$('reset').onclick=()=>select(view)
$('focus').onclick=()=>{
  $('app').classList.toggle('clean')
  $('focus').classList.toggle('on')
  closePanels()
}
function closePanels(){
  document.querySelectorAll('aside,[data-panel]').forEach(el=>el.classList.remove('open'))
}
document.querySelectorAll('[data-panel]').forEach(button=>button.onclick=()=>{
  const open=button.classList.contains('open')
  closePanels()
  if(!open){$(button.dataset.panel).classList.add('open');button.classList.add('open')}
})
for(const id of ['m','axis','h','load'])$(id).oninput=update
$('play').onclick=()=>{
  running=!running;$('play').textContent=running?'השהיה':'הפעלת עומס'
  if(running){
    closePanels()
    select('whole')
    if(spread>0)travelTo(0)
  }
  dirty=true
}
orbit.addEventListener('start',()=>{stop();closePanels()})
orbit.addEventListener('change',()=>dirty=true)
let padX=0,padY=0
function resize(){
  w=stage.clientWidth;H=stage.clientHeight
  padX=Math.ceil((innerWidth-w)/2)
  padY=Math.ceil(Math.max(stage.offsetTop,innerHeight-stage.offsetTop-H))
  stage.style.setProperty('--offset-x',-padX+'px')
  stage.style.setProperty('--offset-y',-padY+'px')
  renderer.setSize(w+2*padX,H+2*padY);frame()
}
reset();w=stage.clientWidth;H=stage.clientHeight;update();resize()
new ResizeObserver(resize).observe(stage)
autoIcon()
function point(name,x,y,z){
  const v=new V(x,y,z).applyMatrix4(byName[name].matrixWorld).project(cam)
  return [w/2+v.x*(w/2+padX),H/2-v.y*(H/2+padY)]
}
function pulse(t){return Math.sin(Math.PI*2*t)**2*(t<.5)}
function graph(){
  const f=pulse(phase)
  $('force').value=fmt(f*q.F,0)+' N'
  const points=Array.from({length:101},(_,i)=>[6+2.44*i,66-54*pulse(i/100)].join(',')).join(' ')
  $('plot').innerHTML=`<defs><linearGradient id="wave" x2="0" y2="1"><stop stop-color="#4bdfcf" stop-opacity=".32"/><stop offset="1" stop-color="#4bdfcf" stop-opacity="0"/></linearGradient></defs>
  <path d="M6 12H250M6 39H250M6 66H250" stroke="#83afc8" opacity=".32" stroke-dasharray="4 3"/><polygon points="6,66 ${points}" fill="url(#wave)"/><polyline points="${points}" fill="none" stroke="#58e1d0" stroke-width="2"/><circle cx="${6+244*phase}" cy="${66-54*f}" r="4" fill="#ffc184"/><text direction="ltr" x="248" y="26" text-anchor="end" fill="#bdcfdf" font-size="12">${fmt(q.F)} N</text>`
}
function annotate(){
  const small=w<520
  const taken=[]
  let svg=''
  if(showTags&&spread>.05){
    const guide=(from,to)=>{
      const a=point(...from),b=point(...to)
      if(Math.hypot(a[0]-b[0],a[1]-b[1])<8)return
      svg+=`<line x1="${a[0]}" y1="${a[1]}" x2="${b[0]}" y2="${b[1]}" stroke="#c3f5ff" stroke-opacity=".48" stroke-width="1" stroke-dasharray="3 5"/>`
    }
    guide(['Cap',0,0,230],['Upper_6061',0,0,230])
    guide(['Grip_support',143,0,0],['Grip',21,0,0])
    guide(['Grip',141,0,0],['Grip_end',143,0,0])
    guide(['Cuff',105,-50,199],['Liner',30,-27,199])
    guide(['Slider_6061',0,0,15],['Rubber_tip',0,0,44])
    guide(['Upper_6061',0,0,-445],['Guide',0,0,-439])
  }
  function tag(name,x,y,z,title,side,dy=0){
    if(!showTags)return
    const [u,v]=point(name,x,y,z)
    if(u<0||u>w||v<4||v>H-4)return
    if((focus+cinematic>.83)&&(name==='Cuff'||name==='Liner')){
      const x=T.MathUtils.clamp(u+(name==='Liner'?35:-24),46,w-46)
      const y=Math.max(14,v-H*(small?.16:.20))
      if(Math.abs(y-v)<30||taken.some(t=>Math.abs(x-t[0])<86))return
      taken.push([x,y])
      svg+=`<path d="M${u} ${v}L${x} ${y+22}V${y+9}" stroke="#93dfdf" opacity=".7" fill="none"/><circle cx="${u}" cy="${v}" r="2.6" fill="#94fff0"/><text x="${x}" y="${y}" text-anchor="middle">${title}</text>`
      return
    }
    const pad=title.length*(small?6.2:7.3)+12
    if((side===1?w-u:u)<pad+25)side=-side
    const d=Math.min(small?44:lock>.8?Math.max(104,w*.28):98,(side===1?w-u:u)-pad)
    if(d<18||small&&focus+cinematic>.8&&name==='Grip_support')return
    if(small&&name==='Grip'&&side<0&&view==='whole')return
    const end=u+side*d
    const row=T.MathUtils.clamp(v+dy,15,H-15)
    if(taken.some(t=>Math.abs(row-t[1])<24&&Math.abs(end-t[0])<145))return
    taken.push([end,row])
    svg+=`<path d="M${u} ${v} L${u+side*d*.45} ${row} H${end}" stroke="#93dfdf" opacity=".66" fill="none"/><circle cx="${u}" cy="${v}" r="5" fill="#67f3df" opacity=".24"/><circle cx="${u}" cy="${v}" r="2.6" fill="#94fff0"/><text x="${end+side*6}" y="${row+4}" text-anchor="${side>0?'end':'start'}">${title}</text>`
  }
  if(!transition){
    if(lock>.95){
      tag('Button_0',0,-15,505,'כפתור נעילה',1,-51)
      tag('Upper_6061',-12,0,505-h+25,'דופן חיצונית',-1,-20)
      if(view==='cut'||spread>.8)tag('Spring',0,-2,475,'קפיץ עלה',-1,38)
    }else if(focus+cinematic>.83){
      tag('Liner',70,-53,207,'ריפוד פנימי',1,-34)
      tag('Cuff',68,-58,199,'חבק האמה',-1,-38)
      tag('Grip',93,-14,0,'מעטפת אחיזה',1,38)
      if(spread>.3)tag('Grip_support',79,0,0,'ליבת הידית',1,65)
    }else if(focus+cinematic<.2){
      tag('Cuff',60,-56,195,'חבק האמה',-1,-18)
      tag('Grip',94,-14,0,'מעטפת אחיזה',1,small?45:32)
      tag('Upper_6061',0,-14,-187,'אלומיניום Ø28',-1,-22)
      tag('Slider_6061',0,-11,240,'צינור פנימי Ø22',1,18)
      if(spread>.83&&!small)tag('Spring',0,0,485,'קפיץ הנעילה',1,30)
      if(spread>.5)tag('Rubber_tip',0,0,17,'רגלית גומי',-1,-32)
      if(spread<.01&&running){
        const len=pulse(phase)*34
        if(len>3)for(const [part,x,z,sign] of [['Grip_support',55,18,1],['Rubber_tip',0,0,-1]]){
          const [u,v]=point(part,x,0,z)
          const [u2,v2]=point(part,x,0,z+5)
          const degrees=Math.atan2(u2-u,v-v2)*180/Math.PI
          svg+=`<path transform="translate(${u} ${v}) rotate(${degrees}) scale(1 ${sign})" d="M0 -${len}V0l-5 -7m5 7l5 -7" stroke="#ffb466" stroke-width="2.6" fill="none"/>`
        }
      }
    }
  }
  $('labels').innerHTML=svg
}
let last=0
function tick(t){
  if(running)phase=(phase+Math.min(t-last,100)/2400)%1
  last=t
  if(travel){
    travel.start??=t
    const u=Math.min(1,(t-travel.start)/travel.duration)
    spread=mix(travel.from,travel.end,smooth(u))
    if(travel.intro)cinematic=opening(u)
    if(u>=1){travel=null;autoIcon()}
    pose()
  }
  if(transition){
    const u=smooth((t-transition.start)/720)
    focus=mix(transition.from[0],transition.to[0],u)
    lock=mix(transition.from[1],transition.to[1],u)
    if(u>=1)transition=null
    pose()
  }
  if(software&&!capture){
    const desired=travel||transition ? Math.min(.68,pixelRatio) : pixelRatio
    if(renderer.getPixelRatio()!==desired){renderer.setPixelRatio(desired);dirty=true}
  }
  if(dirty)renderer.render(scene,cam)
  if(dirty||running)annotate()
  if(running)graph()
  dirty=false
  requestAnimationFrame(tick)
}
tick(0)
if(capture){
  window.DURATION=9.5;window.FPS=24
  window.seek=seconds=>{
    const u=T.MathUtils.clamp(seconds/8.5,0,1)
    spread=smooth(u);cinematic=opening(u);autoIcon()
    pose();renderer.render(scene,cam);graph();annotate()
  }
  window.seek(0)
}else if(!reduce)requestAnimationFrame(()=>travelTo(1,true))
function opening(u){return smooth(u,.03,.23)*(1-smooth(u,.49,.74))}
