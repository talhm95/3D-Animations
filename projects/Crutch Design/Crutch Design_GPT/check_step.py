from OCP.BRepAlgoAPI import BRepAlgoAPI_Common
import cadquery as cq
from pathlib import Path
out=Path(__file__).resolve().parents[3]/'teardown-out'/'crutch'
for path in out.glob('*.step'):
    solids=cq.importers.importStep(str(path)).solids().vals()
    print(path.name,len(solids))
    errors=[]
    boxes=[s.BoundingBox() for s in solids]
    for i,s in enumerate(solids):
        assert s.isValid()
        for j,o in enumerate(solids[:i]):
            a,b=boxes[i],boxes[j]
            if any(min(getattr(a,c+'max'),getattr(b,c+'max'))-max(getattr(a,c+'min'),getattr(b,c+'min'))<.0001 for c in 'xyz'): continue
            v=cq.Shape.cast(BRepAlgoAPI_Common(s.wrapped,o.wrapped).Shape()).Volume()
            if v>.001: errors.append((i,j,v))
    print(errors)
    assert len(solids)==29 and not errors
