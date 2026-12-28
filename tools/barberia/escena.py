"""Fotos de Contrapelo en 3D con Blender (paso 2 de 2, después de etiquetas.py). Uso, con «pip install bpy»:
  python tools/barberia/escena.py <foto> <ancho> <alto> <muestras>     p. ej.: escena.py hero 2200 1238 60
Fotos: hero, herom (móvil), oficio, cera, abierta, manos, champu, polvos, aceite, balsamo. Salen en tools/barberia/d/."""
import os
AQUI=os.path.dirname(os.path.abspath(__file__)); os.makedirs(AQUI+'/d',exist_ok=True)
import bpy,sys,math,random
from mathutils import Vector
shot=sys.argv[1]; W,H,S=int(sys.argv[2]),int(sys.argv[3]),int(sys.argv[4])
bpy.ops.wm.read_factory_settings(use_empty=True)
sc=bpy.context.scene; C=bpy.context.collection
def lin(h):
    h=h.lstrip('#'); return tuple(((int(h[i:i+2],16)/255)**2.2) for i in(0,2,4))+(1,)
def mat(n,col,rough=.5,metal=0,**k):
    m=bpy.data.materials.new(n); 
    try: m.use_nodes=True
    except Exception: pass
    b=next(x for x in m.node_tree.nodes if x.type=='BSDF_PRINCIPLED')
    b.inputs['Base Color'].default_value=lin(col); b.inputs['Roughness'].default_value=rough; b.inputs['Metallic'].default_value=metal
    for a,v in k.items(): b.inputs[a.replace('_',' ')].default_value=v
    return m
def tex(n,p):
    m=mat(n,'#ffffff',.55); nt=m.node_tree; b=next(x for x in nt.nodes if x.type=='BSDF_PRINCIPLED')
    t=nt.nodes.new('ShaderNodeTexImage'); t.image=bpy.data.images.load(p); nt.links.new(t.outputs['Color'],b.inputs['Base Color']); return m
steel=mat('steel','#c4c6c6',.14,1); matte=mat('matte','#3b0c16',.34,0,Coat_Weight=.25,Coat_Roughness=.2); black=mat('black','#0a0f12',.3); blackp=mat('comb','#101416',.22); cap=steel; black=mat('black2','#241013',.3)
glass=mat('glass','#ffffff',0,0,Transmission_Weight=1,IOR=1.45); 
liq=mat('liq','#38b8f6',0,0,Transmission_Weight=1,IOR=1.33)
bglass=mat('bglass','#6a1424',.03,0,Transmission_Weight=1,IOR=1.45)
def lathe(n,prof,m,loc=(0,0,0),seg=128,smooth=True):
    vs,fs=[],[];k=len(prof)
    for i in range(seg):
        a=2*math.pi*i/seg
        for r,z in prof: vs.append((r*math.cos(a),r*math.sin(a),z))
    for i in range(seg):
        for j in range(k-1):
            a,b=i*k+j,((i+1)%seg)*k+j; fs.append((a,b,b+1,a+1))
    me=bpy.data.meshes.new(n); me.from_pydata(vs,[],fs); me.update()
    o=bpy.data.objects.new(n,me); C.objects.link(o); o.location=loc; me.materials.append(m)
    import bmesh; bm=bmesh.new(); bm.from_mesh(me); bmesh.ops.remove_doubles(bm,verts=bm.verts,dist=1e-5); bmesh.ops.recalc_face_normals(bm,faces=bm.faces); bm.to_mesh(me); bm.free()
    if smooth:
        for p in me.polygons:p.use_smooth=True
        md=o.modifiers.new('es','EDGE_SPLIT'); md.split_angle=math.radians(35)
    return o
def rcyl(r,z0,z1,b=.02,n=5):
    p=[(0,z0)]+[(r-b+b*math.sin(t*math.pi/2/n),z0+b-b*math.cos(t*math.pi/2/n)) for t in range(n+1)]
    return p+[(r-b+b*math.cos(t*math.pi/2/n),z1-b+b*math.sin(t*math.pi/2/n)) for t in range(n+1)]+[(0,z1)]
def label(n,r,z0,z1,span,p,loc,rot,seg=64):
    vs,fs,uv=[],[],[]
    for i in range(seg+1):
        a=-span/2+span*i/seg+rot
        for z in(z0,z1): vs.append((r*math.cos(a),r*math.sin(a),z))
    for i in range(seg): fs.append((2*i,2*i+2,2*i+3,2*i+1))
    me=bpy.data.meshes.new(n); me.from_pydata(vs,[],fs); u=me.uv_layers.new()
    for i in range(seg):
        for l,(x,y) in zip(me.polygons[i].loop_indices,((i,0),(i+1,0),(i+1,1),(i,1))): u.data[l].uv=(x/seg,y)
    o=bpy.data.objects.new(n,me); C.objects.link(o); o.location=loc; me.materials.append(tex(n,p))
    for q in me.polygons:q.use_smooth=True
F=-math.pi/2
def disc(r,p,loc,rot=0,tilt=(0,0,0)):
    n=96; vs=[(0,0,0)]+[(r*math.cos(2*math.pi*i/n),r*math.sin(2*math.pi*i/n),0) for i in range(n)]; fs=[(0,i+1,(i+1)%n+1) for i in range(n)]
    me=bpy.data.meshes.new('d'); me.from_pydata(vs,[],fs); u=me.uv_layers.new()
    for q in me.polygons:
        for l in q.loop_indices:
            v=me.vertices[me.loops[l].vertex_index].co; u.data[l].uv=(.5+v.x/r/2,.5+v.y/r/2)
    o=bpy.data.objects.new('d',me); C.objects.link(o); o.location=loc; o.rotation_euler=(tilt[0],tilt[1],rot); me.materials.append(tex('dt'+p,p))
def tin(kind,r,h,loc,rot=0):
    x,y,z=loc
    lathe('tin',rcyl(r,0,h*.62,.015),matte,loc); lathe('lid',rcyl(r*1.02,h*.6,h,.018),matte,loc)
    disc(r*.93,AQUI+f'/c/t_{kind}.png',(x,y,z+h+.0015),rot); label('ls'+kind,r*1.003,h*.06,h*.56,2.6,AQUI+f'/c/l_{kind}.png',loc,F+rot)
def champu(loc,rot=0):
    r,h=.36,1.35
    lathe('b',rcyl(r,0,h,.06,8),matte,loc); lathe('n',rcyl(.13,h-.01,h+.06,.01),black,loc); lathe('c',rcyl(.2,h+.05,h+.34,.02),cap,loc)
    label('lc',r*1.003,.16,1.12,2.25,AQUI+'/c/l_champu.png',loc,F+rot)
def polvos(loc,rot=0):
    r,h=.235,.62
    lathe('b',rcyl(r,0,h,.03,6),matte,loc); lathe('c',rcyl(.2,h-.005,h+.3,.03,6),steel,loc)
    label('lp',r*1.004,.07,.55,2.2,AQUI+'/c/l_polvos.png',loc,F+rot)
def aceite(loc,rot=0):
    r,h=.24,.6
    pr=rcyl(r,0,h,.05,8)[:-1]+[(.11,h+.05),(.11,h+.12),(0,h+.12)]
    lathe('b',pr,bglass,loc); lathe('oil',rcyl(r-.03,.03,h*.72,.04,6),mat('oil','#5c1a20',.0,0,Transmission_Weight=1,IOR=1.4),loc)
    lathe('c',rcyl(.135,h+.08,h+.3,.012),black,loc); lathe('g',[(0,h+.29),(.075,h+.29),(.075,h+.46),(.06,h+.52),(.03,h+.55),(0,h+.555)],black,loc)
    label('la',r*1.004,.08,.5,2.1,AQUI+'/c/l_aceite.png',loc,F+rot)
def box(sx,sy,sz,loc,parent,m,bev=.004):
    bpy.ops.mesh.primitive_cube_add(size=1,location=loc); o=bpy.context.object; o.scale=(sx,sy,sz); bpy.ops.object.transform_apply(location=False,rotation=False,scale=True)
    b=o.modifiers.new('b','BEVEL'); b.width=bev; b.segments=2; o.data.materials.append(m); o.parent=parent; return o
def comb(L,w,loc,rot,m,fine=.024,handle=0):
    e=bpy.data.objects.new('comb',None); C.objects.link(e)
    box(w*.38,.034,L,(-w*.31,0,0),e,m,.012)
    box(w*.9,.034,.04,(w*.05,0,L/2-.02),e,m,.01); box(w*.9,.034,.04,(w*.05,0,-L/2+.02),e,m,.01)
    vs,fs=[],[]; n=int((L-.1)/fine)
    for i in range(n):
        z=-L/2+.05+i*fine; t=fine*.3 if z<0 else fine*.42
        if z>=0 and i%2: continue
        k=len(vs); 
        for x,q in((-w*.14,1),(w*.5,.45)):
            for yy in(-.013*q,.013*q):
                for zz in(-t*q,t*q): vs.append((x,yy,z+zz))
        fs+= [tuple(k+a for a in f) for f in((0,1,3,2),(4,6,7,5),(0,4,5,1),(2,3,7,6),(0,2,6,4),(1,5,7,3))]
    me=bpy.data.meshes.new('t'); me.from_pydata(vs,[],fs); o=bpy.data.objects.new('t',me); C.objects.link(o); me.materials.append(m); o.parent=e
    e.location=loc; e.rotation_euler=rot; return e
carey=mat('carey','#5b2a12',.12,0,Coat_Weight=1)
nt=carey.node_tree; b_=next(x for x in nt.nodes if x.type=='BSDF_PRINCIPLED'); no=nt.nodes.new('ShaderNodeTexNoise'); no.inputs['Scale'].default_value=9; no.inputs['Detail'].default_value=3
ra=nt.nodes.new('ShaderNodeValToRGB'); ra.color_ramp.elements[0].position=.42; ra.color_ramp.elements[0].color=lin('#2a1009'); ra.color_ramp.elements[1].position=.6; ra.color_ramp.elements[1].color=lin('#b86a24')
gc=nt.nodes.new('ShaderNodeNewGeometry'); nt.links.new(gc.outputs['Position'],no.inputs['Vector']); nt.links.new(no.outputs[0],ra.inputs[0]); nt.links.new(ra.outputs[0],b_.inputs['Base Color'])
def vaso(loc):
    x,y,z=loc;r,h=.4,.92
    lathe('v',[(0,0),(r-.03,0),(r,.03),(r,h-.01),(r-.012,h),(r-.03,h-.01),(r-.03,.09),(r-.06,.07),(0,.07)],glass,loc)
    comb(1.5,.27,(x-.08,y+.04,z+.86),(.04,-.2,.3),carey); comb(1.42,.22,(x+.12,y-.02,z+.82),(-.05,.2,-.35),steel,.028)
def brocha(loc):
    x,y,z=loc
    lathe('m',[(0,0),(.17,0),(.19,.02),(.19,.06),(.13,.14),(.105,.24),(.13,.36),(.15,.42),(.14,.46),(0,.46)],matte,loc); lathe('an',[(.135,.45),(.155,.45),(.155,.52),(.135,.52)],steel,loc)
    pelo=mat('pelo','#efe6d6',.8); random.seed(3); vs=[];fs=[]
    for i in range(5200):
        a=random.random()*6.283; q=math.sqrt(random.random()); r0=.13*q; r1=.25*q; H=.52+.62*(1-.32*q*q)*(1-.03*random.random()); dx=math.cos(a);dy=math.sin(a); k=len(vs); t=.0032
        px,py=-dy*t,dx*t
        for f in(0,.35,.7,1):
            rr=r0+(r1-r0)*(f**.8); zz=.5+(H-.5)*f
            vs+=[(rr*dx-px,rr*dy-py,zz),(rr*dx+px,rr*dy+py,zz)]
        fs+=[(k+2*g,k+2*g+1,k+2*g+3,k+2*g+2) for g in range(3)]
    me=bpy.data.meshes.new('p'); me.from_pydata(vs,[],fs); o=bpy.data.objects.new('p',me); C.objects.link(o); o.location=loc; me.materials.append(pelo)
    lathe('nucleo',[(0,.5),(.12,.5),(.2,.85),(.18,1.0),(.1,1.08),(0,1.1)],pelo,loc)
def area(loc,size,pw,tgt=(0,0,.6),col='#ffffff',sy=None):
    l=bpy.data.lights.new('a','AREA'); l.energy=pw; l.size=size; l.color=lin(col)[:3]
    if sy:l.shape='RECTANGLE'; l.size_y=sy
    o=bpy.data.objects.new('a',l); C.objects.link(o); o.location=loc; o.rotation_euler=(Vector(tgt)-Vector(loc)).to_track_quat('-Z','Y').to_euler()
def cam(loc,tgt,lens,sx=0,sy=0):
    c=bpy.data.cameras.new('c'); c.lens=lens; c.shift_x=sx; c.shift_y=sy; o=bpy.data.objects.new('c',c); C.objects.link(o); o.location=loc; o.rotation_euler=(Vector(tgt)-Vector(loc)).to_track_quat('-Z','Y').to_euler(); sc.camera=o
# fondo curvo
n=24; vs=[];fs=[];X=14
pr=[(-8,0),(2.2,0)]+[(2.2+1.6*math.sin(t/n*math.pi/2),1.6-1.6*math.cos(t/n*math.pi/2)) for t in range(1,n+1)]+[(3.8,9)]
for y,z in pr: vs+=[(-X,y,z),(X,y,z)]
for i in range(1): fs.append((2*i,2*i+1,2*i+3,2*i+2))
me=bpy.data.meshes.new('bg'); me.from_pydata(vs,[],fs); o=bpy.data.objects.new('bg',me); C.objects.link(o); mar=mat('marmol','#6b5650',.3,0); me.materials.append(mar)
nt=mar.node_tree; b_=next(x for x in nt.nodes if x.type=='BSDF_PRINCIPLED'); ge=nt.nodes.new('ShaderNodeNewGeometry'); no=nt.nodes.new('ShaderNodeTexNoise'); no.inputs['Scale'].default_value=.55; no.inputs['Detail'].default_value=9; no.inputs['Distortion'].default_value=1.6
ra=nt.nodes.new('ShaderNodeValToRGB'); E=ra.color_ramp.elements; E[0].position=.492; E[0].color=lin('#69554f'); E[1].position=.508; E[1].color=lin('#69554f'); e=E.new(.5); e.color=lin('#8d766d')
nt.links.new(ge.outputs['Position'],no.inputs['Vector']); nt.links.new(no.outputs[0],ra.inputs[0]); nt.links.new(ra.outputs[0],b_.inputs['Base Color'])
for p in me.polygons:p.use_smooth=True
PW=2.0 if shot.startswith('hero') else 1.5
wm=bpy.data.meshes.new('pared'); wm.from_pydata([(-14,PW,-.2),(14,PW,-.2),(14,PW,9),(-14,PW,9)],[],[(0,1,2,3)]); wo=bpy.data.objects.new('pared',wm); C.objects.link(wo); wm.materials.append(mat('yeso','#a08e86',.95))
w=bpy.data.worlds.new('w'); sc.world=w
try:w.use_nodes=True
except Exception:pass
b=next((x for x in w.node_tree.nodes if x.type=='BACKGROUND'),None); b.inputs[0].default_value=lin('#ebe0da'); b.inputs[1].default_value=.3

def persiana(tgt,dirv,paso,ancho,x0,x1,z0,z1,pw,ang=.9,dist=6):
    """Sol a través de una persiana: lamas que la cámara no ve."""
    d=Vector(dirv).normalized(); l=bpy.data.lights.new('sol','SUN'); l.energy=pw; l.angle=math.radians(ang); l.color=lin('#ffeedd')[:3]
    o=bpy.data.objects.new('sol',l); C.objects.link(o); q=d.to_track_quat('-Z','Y'); o.rotation_euler=q.to_euler()
    c=Vector(tgt)-d*dist; ux=q@Vector((1,0,0)); uy=q@Vector((0,1,0)); vs=[];fs=[]
    def rect(a,b,e,f):
        k=len(vs); vs.extend([c+ux*a+uy*e,c+ux*b+uy*e,c+ux*b+uy*f,c+ux*a+uy*f]); fs.append((k,k+1,k+2,k+3))
    y=z0
    while y<z1: rect(x0,x1,y,y+ancho); y+=paso
    B=16; rect(-B,x0,-B,B); rect(x1,B,-B,B); rect(x0,x1,-B,z0); rect(x0,x1,z1,B); mx=(x0+x1)/2; rect(mx-.07,mx+.07,z0,z1)
    me=bpy.data.meshes.new('lamas'); me.from_pydata([tuple(v) for v in vs],[],fs); ob=bpy.data.objects.new('lamas',me); C.objects.link(ob); me.materials.append(mat('neg','#000000',1))
    ob.visible_camera=False; ob.visible_glossy=False; ob.visible_diffuse=False; ob.visible_transmission=False
def espejo(x,z,rx):
    t=.035; a=bpy.data.meshes.new('esp')
    o=lathe('esp',[(0,0),(rx,0)],mat('luna','#e6dcd6',.02,1),(x,PW-.09,z)); o.rotation_euler=(math.pi/2,0,0)
    o=lathe('aro',[(rx-.01,-.02),(rx-.01,t),(rx+.045,t),(rx+.045,-.08),(rx-.01,-.08)],steel,(x,PW-.08,z)); o.rotation_euler=(math.pi/2,0,0)
if shot.startswith('hero'):
    champu((-.92,.35,0),.1); aceite((-1.55,-.1,0),.12); vaso((-.02,.25,0)); brocha((.72,-.28,0)); tin('cera',.42,.3,(1.42,-.1,0),.2); tin('balsamo',.34,.24,(1.42,-.1,.302),-.2); polvos((2.02,.3,0),-.12)
    espejo(.35 if shot=='hero' else .2,1.75,1.45)
    persiana((0,.6,.9),(1,1.05,-.62),.34,.13,-3.4,3.6,-1.7,2.6,5.2)
    area((-3,-4,3.5),2.5,95,(0,0,.6),'#fff3ea'); area((3.5,-3,3),3,45,(0,0,.5),'#fff0e8')
    if shot=='hero': cam((0,-7.8,1.75),(0,0,.95),38,-.2,.02)
    else: cam((.2,-8.8,2.0),(.2,0,1.0),55,0,.06)
elif shot in('abierta','manos'):
    PW=1.5; r_,h_=.42,.3
    persiana((0,.3,.2),(1,1.05,-.62),.24,.075,-1.3,1.3,-.95,1.0,4.6)
    area((-2,-3.5,2.6),2,36,(0,0,.3),'#fff3ea'); area((3,-3,2.6),2.6,16,(0,0,.4))
    if shot=='abierta':
        lathe('cuerpo',[(0,.0),(r_-.015,0),(r_,.015),(r_,h_*.62),(r_-.02,h_*.62+.004),(r_-.03,h_*.6),(r_-.03,.14)],matte,(-.18,-.1,0))
        cera_=mat('cera_','#d9c4a4',.42,0,Subsurface_Weight=.25,Coat_Weight=.25,Coat_Roughness=.35)
        lathe('masa',[(q*(r_-.031)/60,.155+.006*math.sin(q*.9)*(1-q/75)+.012*(q/60)**6) for q in range(61)],cera_,(-.18,-.1,0))
        label('ls',r_*1.003,.018,h_*.56,2.6,AQUI+'/c/l_cera.png',(-.18,-.1,0),F)
        # la tapa, apoyada en la lata
        piezas=set(C.objects); lathe('tapa',rcyl(r_*1.02,0,h_*.4,.018),matte); disc(r_*.93,AQUI+'/c/t_cera.png',(0,0,h_*.4+.0015))
        e=bpy.data.objects.new('t',None); C.objects.link(e)
        for ob in set(C.objects)-piezas-{e}: ob.parent=e
        e.location=(.52,.33,.40); e.rotation_euler=(math.radians(68),0,math.radians(14))
        cam((0,-3.3,2.0),(.1,.05,.2),62)
    else:
        tin("cera",r_,h_,(-.3,.2,0),.1); comb(1.42,.22,(.5,-.32,.02),(math.pi/2,0,math.radians(-24)),steel,.028)
        cam((0,-3.3,1.9),(.06,0,.12),62)
elif shot=='oficio':
    PW=1.5; vaso((-.35,.3,0)); brocha((.5,-.15,0)); persiana((0,.3,.8),(1,1.05,-.62),.3,.12,-1.9,2.1,-1.5,1.6,4.8)
    area((-2,-3.5,2.6),2,60,(0,0,.3),'#fff3ea'); area((3,-3,2.6),2.6,22,(0,0,.4)); cam((0,-6,1.5),(.02,0,.78),70)
else:
    {'champu':lambda:champu((0,0,0)),'polvos':lambda:polvos((0,0,0)),'aceite':lambda:aceite((0,0,0)),'cera':lambda:tin('cera',.42,.3,(0,0,0)),'balsamo':lambda:tin('balsamo',.36,.26,(0,0,0))}[shot]()
    z={'champu':.84,'polvos':.46,'aceite':.56,'cera':.18,'balsamo':.16}[shot]; dist={'champu':5.8,'polvos':3.5,'aceite':4.1,'cera':3.3,'balsamo':2.9}[shot]; k=dist/5.8
    persiana((0,.3,z),(1,1.05,-.62),.42*k,.13*k,-2.2*k,2.2*k,-1.6*k,1.7*k,4.6)
    area((-2,-3.5,2.6),2,60*k,(0,0,.3),'#fff3ea'); area((3,-3,2.6),2.6,22,(0,0,.4))
    cam((0,-dist,z+dist*(.42 if shot in('cera','balsamo') else .16)),(0,0,z),70)
r=sc.render; r.engine='CYCLES'; r.resolution_x=W; r.resolution_y=H; r.resolution_percentage=100
cy=sc.cycles; cy.samples=S; cy.use_denoising=True; cy.max_bounces=14; cy.transmission_bounces=12; cy.caustics_refractive=True; cy.sample_clamp_indirect=6; cy.use_adaptive_sampling=True
try: sc.view_settings.view_transform='AgX'; sc.view_settings.look='AgX - High Contrast'; sc.view_settings.exposure=.18
except Exception as e: print(e)
r.image_settings.file_format='PNG'; r.filepath=AQUI+f'/d/{shot}.png'; bpy.ops.render.render(write_still=True)
