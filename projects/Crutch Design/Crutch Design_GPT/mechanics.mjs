// N, mm, MPa. Opposite 8 mm holes in a 28 x 2.5 mm tube.
export const E=69000, Sy=276, Su=310, Sf=96, Kf=2.3, e=55
export const area=Math.PI*(14**2-11.5**2), inertia=Math.PI*(14**4-11.5**4)/4
// Integrate removed strips across the bore by Simpson quadrature.
function net(front){
  let A=area,I=inertia
  const n=256,du=8/n
  for(let i=0;i<=n;i++){
    const u=-4+i*du, w=du/3*([0,n].includes(i)?1:i%2?4:2)
    const a=Math.sqrt(196-u*u), b=Math.sqrt(11.5**2-u*u)
    A-=2*w*(a-b)
    I-=2*w*(front?(a**3-b**3)/3:u*u*(a-b))
  }
  return {A,I,c:front?Math.sqrt(180):14}
}
export const sections=[net(false),net(true)]
export function solve(mass,ratio,front,h){
  const {A,I,c}=sections[+front], F=mass*9.81*ratio, M=F*e
  const stress=F/A+M*c/I, walk=stress*.5/ratio
  const fatigue=1/(Kf*walk/2*(1/Sf+1/Su))
  const L=h-445, overlap=635-L
  return {F,M,A,I,c,stress,walk,fatigue,staticN:Sy/stress,L,overlap,
    bearing:F/(2*7.8*2.5),shear:F/(2*Math.PI*3.9**2),
    rigid: F/area+M*14/inertia,deflection:M*445**2/(2*E*inertia)}
}
