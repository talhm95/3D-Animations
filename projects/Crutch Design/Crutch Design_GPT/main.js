import * as T from 'three'
import {OrbitControls} from 'three/addons/controls/OrbitControls.js'
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js'
import parts from './mesh.json'
import {solve,sections,Sy,Su,Sf,Kf} from './mechanics.mjs'
document.documentElement.lang='he'
document.documentElement.dir='rtl'
document.title='תכן ביומכני | קב אמה טלסקופי'
const $=id=>document.getElementById(id)
$('app').innerHTML=`
<header><div><small>תכן ביומכני &nbsp; / &nbsp; תכן ראשוני</small><h1>קב אמה טלסקופי</h1></div>
<div class="brand" dir="ltr">CRUTCH <b>01</b></div></header>
<main>
<aside>
<h2>נתוני התכן</h2>
<label>גובה הידית <output id="height"></output><input id="h" type="range" min="765" max="925" step="20" value="845"></label>
<label>מסת המשתמש <output id="mass"></output><input id="m" type="range" min="40" max="140" value="100"></label>
<label>תרחיש עומס<select id="load"><option value=".5">הליכה · 50% ממשקל הגוף</option><option value="1">שימוש חריג · מלוא המשקל</option><option value=".25">תמיכה קלה · 25% מהמשקל</option></select></label>
<label>ציר קדחי הנעילה<select id="axis"><option value="0">צדי · על הציר הניטרלי</option><option value="1">קדמי · בכיוון הכפיפה</option></select></label>
<hr><h2>כוח על הידית <output id="force"></output></h2>
<svg viewBox="0 0 256 74" id="plot" dir="ltr"></svg>
<div class="row"><span id="cycle">מחזור הליכה</span><button id="play">הפעלת עומס</button></div>
<p>הכרטיסים מציגים את ערכי השיא. החצים והגרף מציגים את הכוח הרגעי.</p>
<button id="notes">הנחות, נוסחאות ומגבלות ↗</button>
</aside>
<section id="stage">
<div id="tools"><button id="whole" class="on">מכלול</button><button id="detail">נעילה</button><button id="cut">חתך</button><button id="apart">פירוק</button></div>
<svg id="labels" xmlns="http://www.w3.org/2000/svg"></svg>
<div id="hint">גרירה לסיבוב · גלילה להגדלה</div>
</section>
<aside>
<h2>חתך קריטי <small>Al 6061-T6</small></h2>
<div class="metric"><span>מאמץ נומינלי מרבי</span><strong id="stress"></strong></div>
<div class="pair"><div>בטיחות סטטית<strong id="stat"></strong></div><div>עייפות בהליכה<strong id="fat"></strong></div></div>
<hr><h2>מאמץ בחתך הנטו</h2>
<svg id="cross" viewBox="0 0 264 148"></svg>
<div class="row"><span>לחיצה</span><i></i><span>מתיחה</span></div>
<dl id="spec"></dl>
<p id="warning"></p>
</aside></main>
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
const renderer=new T.WebGLRenderer({alpha:true,antialias:true,preserveDrawingBuffer:true})
renderer.setPixelRatio(Math.min(devicePixelRatio,2))
renderer.localClippingEnabled=true
const stage=$('stage')
stage.append(renderer.domElement)
const orbit=new OrbitControls(cam,renderer.domElement)
orbit.enablePan=false
orbit.minZoom=.65;orbit.maxZoom=7
const env=new T.PMREMGenerator(renderer)
scene.environment=env.fromScene(new RoomEnvironment(),.04).texture
scene.environmentIntensity=.86
const key=new T.DirectionalLight(0xffffff,2)
key.position.set(4,-4,6);scene.add(key)
const plane=new T.Plane(new T.Vector3(0,1,0),0)
const items=parts.map(p=>{
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(p.pos,3))
  geo.setIndex(p.idx);geo.computeVertexNormals()
  const metal=['upper','lower','lock'].includes(p.group)
  const mat=new T.MeshStandardMaterial({color:p.color,metalness:metal?.63:.12,roughness:metal?.38:.56,side:T.DoubleSide})
  const mesh=new T.Mesh(geo,mat)
  scene.add(mesh)
  return {mesh,...p}
})
let h,m,ratio,front,q,view='whole',running=false,phase=.25,w,H,dirty=true
const fmt=(n,d=1)=>n.toFixed(d)
function update(){
  h=+$('h').value;m=+$('m').value;ratio=+$('load').value;front=+$('axis').value
  q=solve(m,ratio,front,h)
  $('height').value=h+' mm';$('mass').value=m+' kg'
  $('stress').innerHTML=fmt(q.stress)+' <em>MPa</em>'
  for(const [id,val] of [['stat',q.staticN],['fat',q.fatigue]]){
    $(id).textContent=fmt(val,2)
    $(id).style.color=val<1?'#b43820':val<2?'#a15c09':'#00786c'
  }
  $('spec').innerHTML=[['מומנט כפיפה',fmt(q.M/1000,2)+' N·m'],['שטח נטו',fmt(q.A)+' mm²'],['מומנט התמד',fmt(q.I,0)+' mm⁴'],['חפיפת הצינורות',q.overlap+' mm'],['גובה הנעילה','505 mm']].map(([a,b])=>'<dt>'+a+'</dt><dd>'+b+'</dd>').join('')
  $('warning').textContent=q.fatigue<1?'אזהרה · אומדן העייפות נמוך מ־1.':'מקדם העייפות מתייחס להליכה בלבד. ריכוז מאמצים מקומי אינו נכלל בבדיקה הסטטית.'
  const a=q.F/q.A,b=q.M*14/q.I
  $('cross').innerHTML=`<defs><linearGradient id="g"><stop stop-color="#337bb8"/><stop offset="${(1-a/b)/2}" stop-color="#e3e9e7"/><stop offset="1" stop-color="#db632c"/></linearGradient><mask id="hole"><rect width="264" height="148" fill="white"/><rect x="114.86" y="7" width="34.28" height="134" transform="rotate(${90*front} 132 74)"/></mask></defs>
  <circle cx="132" cy="74" r="54.64" fill="none" stroke="url(#g)" stroke-width="10.72" mask="url(#hole)"/>
  <path d="M132 3V145 M48 74H216" stroke="#74878f" stroke-dasharray="4 4"/>
  <g font-size="13" fill="#304654" text-anchor="middle" direction="ltr"><text x="33" y="67">+${fmt(q.stress-2*a)}</text><text x="230" y="67">−${fmt(q.stress)}</text><text x="132" y="65">Ø8</text><text x="132" y="96">MPa</text></g>`
  $('cycle').textContent=ratio===.5?'מחזור הליכה משוער':'מחזור העמסה משוער'
  place()
}
function place(){
  const exploded=view==='apart'
  for(const {mesh,group,name} of items){
    mesh.position.set(0,0,['upper','head'].includes(group)?h:0)
    mesh.rotation.z=['upper','lower','lock'].includes(group)?front*Math.PI/2:0
    mesh.material.clippingPlanes=view==='cut'&&group!=='lock'?[plane]:[]
    mesh.material.needsUpdate=true
    if(exploded){
      if(group==='upper'||group==='head')mesh.position.x=-100
      if(group==='lower')mesh.position.x=80
      if(group==='base')mesh.position.set(80,0,-65)
      if(group==='lock')mesh.position.x=180
      if(name.startsWith('Button'))mesh.position.y=name.endsWith('0')?90:-90
    }
  }
  frame()
}
function frame(){
  const close=['detail','cut'].includes(view), mid=close?505:(h+235)/2
  const span=close?Math.max(138,105*H/w):Math.max((h+235)*(view==='apart'?1.38:1.26),480*H/w)
  cam.top=span/2;cam.bottom=-cam.top;cam.right=cam.top*w/H;cam.left=-cam.right;cam.zoom=1
  orbit.target.set(close?0:22,0,mid)
  cam.position.copy(orbit.target).add(new T.Vector3(close?(front?650:360):510,-1650,close?290:330))
  cam.updateProjectionMatrix();orbit.update();dirty=true
}
for(const id of ['whole','detail','cut','apart'])$(id).onclick=()=>{
  $(view).classList.remove('on');view=id;$(id).classList.add('on');place()
}
for(const id of ['m','axis','h','load'])$(id).oninput=update
$('play').onclick=()=>{running=!running;$('play').textContent=running?'השהיה':'הפעלת עומס'}
orbit.addEventListener('change',()=>dirty=true)
function resize(){
  w=stage.clientWidth;H=stage.clientHeight;renderer.setSize(w,H);frame()
}
resize();new ResizeObserver(resize).observe(stage);update()
function point(x,y,z){
  const v=new T.Vector3(x,y,z).project(cam)
  return [(1+v.x)*w/2,(1-v.y)*H/2]
}
const pulse=t=>Math.sin(Math.PI*2*t)**2*(t<.5)
function draw(){
  const f=pulse(phase)
  $('force').value=fmt(f*q.F,0)+' N'
  const points=Array.from({length:101},(_,i)=>[6+2.44*i,66-54*pulse(i/100)].join(',')).join(' ')
  $('plot').innerHTML=`<path d="M6 12H250M6 39H250M6 66H250" stroke="#d6e1e4" stroke-dasharray="4 3"/><polygon points="6,66 ${points}" fill="#ddf3ef"/><polyline points="${points}" fill="none" stroke="#008879" stroke-width="2.4"/><circle cx="${6+244*phase}" cy="${66-54*f}" r="4" fill="#d76327"/><text direction="ltr" x="248" y="26" text-anchor="end" fill="#50616d" font-size="12">${fmt(q.F)} N</text>`
  let svg=''
  function label(x,y,z,title,side,dy=0){
    const [u,v]=point(x,y,z),end=u+side*Math.min(view==="cut"||view==="detail"?108:60,w*.14)
    svg+=`<path d="M${u} ${v} l${side*16} ${dy} H${end}" stroke="#8ba0ab" fill="none"/><circle cx="${u}" cy="${v}" r="3.5" fill="#008879"/><text x="${end+side*5}" y="${v+dy+4}" text-anchor="${side>0?'end':'start'}">${title}</text>`
  }
  if(view==='whole'){
    label(13,0,h+180,'תומך אמה',-1)
    label(0,0,h-130,'צינור חיצוני Ø28',1)
    label(0,-15,505,'נעילה קפיצית',-1)
    label(0,0,220,'צינור פנימי Ø22',1)
    const [x,y]=point(55,0,h+19),[a,b]=point(0,0,0)
    const len=f*(H<650?36:49)
    if(f>.05)svg+=`<path d="M${x} ${y-len}v${len}l-6 -9m6 9l6 -9 M${a} ${b+len}v-${len}l-6 9m6 -9l6 9" fill="none" stroke="#d45a20" stroke-width="2.6"/><text x="${x+14}" y="${y-24}" direction="ltr" fill="#a44518">${fmt(f*q.F,0)} N</text>`
  }else if(view==='apart'){
    label(-100,0,h-115,'מכלול עליון',-1)
    label(80,0,290,'מוט כוונון',1)
    label(180,0,485,'קפיץ',1)
  }else{
    label(-13,0,525,'דופן 2.5 מ״מ',-1)
    label(front?15:0,front?0:-11,505,'כפתור Ø7.8',1,-18)
    if(view==='cut')label(0,0,476,'קפיץ עלה',-1)
  }
  $('labels').innerHTML=svg
}
let last=0
function tick(t){
  if(running)phase=(phase+Math.min(t-last,100)/2400)%1
  last=t
  if(dirty)renderer.render(scene,cam)
  if(dirty||running)draw()
  dirty=false
  requestAnimationFrame(tick)
}
tick(0)
