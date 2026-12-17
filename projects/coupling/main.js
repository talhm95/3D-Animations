// Illustrative sleeve assembly. All distances are millimetres.
import * as T from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {runSim} from 'teardown-kit/runtime.js';

runSim({duration: 10, fps: 60, hud:{enabled:false,title:"שרוול ותותבים",subtitle:""}, director:{enabled:false}}, ({canvas,capture})=>{
  const renderer = new T.WebGLRenderer({canvas,antialias:true,preserveDrawingBuffer:capture});
  renderer.localClippingEnabled = true;
  const scene = new T.Scene();
  scene.background = new T.Color(0xeef2f5);
  const camera = new T.PerspectiveCamera(32,1,1,2000);
  camera.position.set(103,67,245);
  const orbit = new OrbitControls(camera,canvas);
  orbit.enablePan=false;
  orbit.minDistance=90;
  orbit.maxDistance=600;
  scene.add(new T.HemisphereLight(0xffffff,0x8293aa,2));
  for (const x of [-2,2]) {
    const light = new T.DirectionalLight(0xffffff,2);
    light.position.set(x,3,x);
    scene.add(light);
  }
  const plane = new T.Plane(new T.Vector3(0,0,-1),23);
  function ring(inner,outer,length,color){
    const shape = new T.Shape();
    shape.absarc(0,0,outer,0,Math.PI*2);
    const hole = new T.Path();
    hole.absarc(0,0,inner,0,Math.PI*2,true);
    shape.holes.push(hole);
    const geometry = new T.ExtrudeGeometry(shape,{depth:length,curveSegments:72,bevelEnabled:false});
    geometry.translate(0,0,-length/2);
    geometry.rotateY(Math.PI/2);
    const mesh = new T.Mesh(geometry,new T.MeshStandardMaterial({
      color,roughness:0.42,metalness:0.28,side:T.DoubleSide
    }));
    scene.add(mesh);
    return mesh;
  }
  const sleeve = ring(15,22,52,0x24547a);
  sleeve.material.clippingPlanes=[plane];
  const inserts = [-1,1].map(()=>ring(10,14.95,24,0xd27a32));
  document.documentElement.lang='he';
  const panel=document.createElement('section');
  panel.dir='rtl';
  panel.innerHTML=`
    <small>מודל להמחשה</small><h1>שרוול ותותבים</h1>
    <label>מרחק פירוק <output dir="ltr"></output>
      <input aria-label="מרחק פירוק" type="range" step="any" min="0" max="40">
    </label>
    <label>חתך השרוול <input aria-label="חתך השרוול" type="range" step="any" min="-23" max="23"></label>
    <label><input type="checkbox"> הצגת התותבים בלבד</label>
    <button>עצירת הדגמה</button>`;
  document.querySelector('#app').append(panel);
  const [gap,cut,solo]=panel.querySelectorAll('input');
  const button=panel.querySelector('button');
  let auto=true;
  function tour(on){
    auto=on;
    button.textContent=on?'עצירת הדגמה':'המשך הדגמה';
  }
  panel.oninput=()=>tour(false);
  orbit.addEventListener('start',()=>tour(false));
  button.onclick=()=>tour(!auto);
  function resize(){
    camera.aspect=innerWidth/innerHeight;
    camera.updateProjectionMatrix();
    renderer.setPixelRatio(devicePixelRatio);
    renderer.setSize(innerWidth,innerHeight,false);
  }
  resize();
  return {resize,render(t){
    if(auto){
      gap.value=20*(1-Math.cos(t*Math.PI/5));
      cut.value=11.5*(1+Math.cos(t*Math.PI/2.5));
    }
    const distance=+gap.value;
    panel.querySelector('output').value=Number(distance.toFixed(1))+' mm';
    inserts.forEach((part,i)=>part.position.x=(2*i-1)*(13+distance));
    sleeve.visible=!solo.checked;
    plane.constant=+cut.value;
    renderer.render(scene,camera);
    return {};
  }};
});
