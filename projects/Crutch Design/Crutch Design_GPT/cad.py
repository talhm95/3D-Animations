"""Generate the demonstrator in mm. Z up, hand along +X."""
import cadquery as cq
from pathlib import Path
import json, math, sys
out=Path(__file__).resolve().parents[3]/'teardown-out'/'crutch'
out.mkdir(parents=True,exist_ok=True)
H=int(sys.argv[1]) if len(sys.argv)>1 else 845
front='front' in sys.argv
assert H in range(765,926,20)
assembly=cq.Assembly(name='Forearm')
meshes=[]
def cyl(r,z,h,bore=0):
    p=cq.Workplane('XY',origin=(0,0,z)).circle(r)
    if bore: p=p.circle(bore)
    return p.extrude(h)
def cross(r,y,length,z):
    return cq.Workplane('XZ',origin=(0,y,z)).circle(r).extrude(length)
def grip(r,x,length,bore=0):
    w=cq.Workplane('YZ',origin=(x,0,0)).circle(r)
    if bore:w=w.circle(bore)
    return w.extrude(length)
def add(name,part,color,group='head'):
    assert part.val().isValid(), name
    if front and group in ['upper','lower','lock']:
        part=part.rotate((0,0,0),(0,0,1),90)
    rgb=[int(color[i:i+2],16)/255 for i in (0,2,4)]
    assembly.add(part,name=name,color=cq.Color(*rgb),loc=cq.Location(cq.Vector(0,0,H if group in ['upper','head'] else 0)))
    if H==845 and not front:
        pos=[];idx=[]
        for solid in part.solids().vals():
            v,t=solid.tessellate(.14,.42 if name.startswith("Rib") else .30)
            base=len(pos)//3
            pos.extend(round(c,4) for point in v for c in point.toTuple())
            idx.extend(i+base for tri in t for i in tri)
        meshes.append(dict(name=name,group=group,color='#'+color,pos=pos,idx=idx))
silver='bccbd3'; dark='233747';rubber='182733'; teal='008b87'; brass='e69733'
shaft=cyl(14,-445,675,11.5)
for i in range(9): shaft=shaft.cut(cross(4,20,40,-260-i*20))
add('Upper_6061',shaft,silver,'upper')
add('Slider_6061',cyl(11,15,620,9).cut(cross(4,15,30,505)),'92a8b6','lower')
add('Guide',cyl(11.45,-445,13,11.1),dark,'upper')
add('Ferrule',cyl(17,-449,20,14).edges().fillet(.7),dark,'upper')
add('Trim',cyl(17.2,-436,3,17),teal,'upper')
for s in [-1,1]:
    button=cross(3.9,16,8.9,505).edges().fillet(.6).union(cross(4.7,7.5,.9,505))
    if s<0:button=button.mirror('XZ')
    add('Button_'+str(s+1),button,brass,'lock')
# Folded spring, schematic neutral shape
spring=cq.Workplane('YZ').polyline([(-6.6,501),(-5.8,501),(-.4,462),(.4,462),(5.8,501),(6.6,501),(1,461),(-1,461)]).close().extrude(2,both=True)
add('Spring',spring,silver,'lock')
foot=cq.Workplane('XZ').polyline([(0,0),(21,0),(22,4),(21,9),(16,20),(15,44),(11,44),(11,15),(0,15)]).close().revolve()
for z in (5,10,15): foot=foot.cut(cyl(24,z,1.4,20-z*.28))
add('Rubber_tip',foot.edges('>Z').fillet(.5),rubber,'base')
add('Foot_band',cyl(16,35,4,15).cut(foot),teal,'base')
hub=cyl(20,-25,50,14).edges().fillet(1.5).union(grip(11,16,127).cut(cyl(14,-20,40)))
add('Grip_support',hub,dark)
add('Grip',grip(17,21,120,11).edges().fillet(2.8),rubber)
for i in range(9):add('Rib_'+str(i),grip(17.4,35+10*i,2,17).edges().fillet(.15),'374d58')
add('Grip_end',grip(16,143,4).edges().fillet(1.5),teal)
add('Collar',cyl(20.2,-20,4,20),teal)
add('Cap',cyl(15,230,5).edges().fillet(1),dark)
# Open cuff, 104 mm inside diameter
def cuff(r,b,z,h):
    arc=cyl(r,z,h,b).translate((75,0,0))
    return arc.cut(cq.Workplane().box(140,160,100).translate((175,0,201)))
add('Cuff',cuff(60,56,170,58).edges().fillet(1.7).cut(cyl(18,160,80)),dark)
add('Liner',cuff(56,52,172,54).edges().fillet(1.5),'37aaa3')
add('Cuff_socket',cyl(18,170,58,14),dark)
add('Cuff_stripe',cuff(60.4,60,180,3).cut(cyl(18,160,80)),teal)
assembly.save(str(out/f'Crutch-{H}-{"front" if front else "side"}.step'))
if meshes: Path('mesh.json').write_text(json.dumps(meshes,separators=(',',':')))
print(len(assembly.objects)-1,'components')
