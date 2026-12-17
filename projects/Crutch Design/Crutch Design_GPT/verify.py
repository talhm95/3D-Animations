"""Independent reduced beam check. N/mm and MPa. No CAD dependencies."""
import numpy as np
import math,json,subprocess
from pathlib import Path
E=69000.
F=490.5
M=F*55
L=445.
out=Path(__file__).resolve().parents[3]/'teardown-out'/'crutch'
js=json.loads(subprocess.check_output(['node','--input-type=module','-e',"""
import {solve} from './mechanics.mjs'
console.log(JSON.stringify([0,1].map(f=>solve(100,.5,f,845))))
"""],cwd=Path(__file__).resolve().parent))
def section(r,front):
    # independent midpoint integration across x, clip y by slot or discard x strip
    x=-14+(np.arange(28000)+.5)*.001
    y=np.sqrt(196-x*x)
    a=np.sqrt(np.maximum(0,11.5**2-x*x))
    width=2*np.maximum(0,y-np.maximum(a,r if front else 0))
    if not front: width[abs(x)<r]=0
    return width.sum()*.001,(width*x*x).sum()*.001
def beam(front,n):
    # Euler-Bernoulli beam. Clamp at lower edge. Unit rotation DOFs.
    l=L/n
    K=np.zeros((2*n+2,2*n+2))
    P=np.zeros(2*n+2);P[-1]=M
    for j in range(n):
        d=min(abs((j+.5)*l-x) for x in range(25,186,20))
        r=math.sqrt(max(0,16-d*d))
        I=section(r,front)[1] if r else math.pi*(14**4-11.5**4)/4
        K[2*j:2*j+4,2*j:2*j+4]+=E*I/l**3*np.array([
            [12,6*l,-12,6*l],[6*l,4*l*l,-6*l,2*l*l],
            [-12,-6*l,12,-6*l],[6*l,2*l*l,-6*l,4*l*l]])
    U=np.zeros_like(P);U[2:]=np.linalg.solve(K[2:,2:],P[2:])
    return U[-2],abs(K[1]@U)
result=[]
for front in [0,1]:
    A,I=section(4,front)
    d1,_=beam(front,178)
    d2,reaction=beam(front,356)
    stress=F/A+reaction*(math.sqrt(180) if front else 14)/I
    assert abs(stress/js[front]['stress']-1)<.001
    assert abs(d2/d1-1)<.002
    result.append(dict(**js[front],numerical=stress,d1=d1,d2=d2))
print([(r['numerical'],r['d1'],r['d2']) for r in result])
(out/'check.json').write_text(json.dumps(result))
