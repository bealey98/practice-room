"""The warm-up figures, made in Blender: python render.py <output folder>, then pack.py <that folder>.
Needs the bpy, scipy and pillow packages, and the MPFB extension (https://github.com/makehumancommunity/mpfb2, src/mpfb)
copied into Blender's extensions folder as user_default/mpfb, with MPFB set to where its source is. The body is
MakeHuman's, whose assets are CC0 (free for any use); MPFB itself is GPL and isn't part of this app."""
import glob, os
import bpy, math, sys, time
from mathutils import Vector, Matrix, Quaternion
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.preferences.addon_enable(module='bl_ext.user_default.mpfb')
import addon_utils; addon_utils.enable('cycles')
from bl_ext.user_default.mpfb.services.humanservice import HumanService
from bl_ext.user_default.mpfb.services.targetservice import TargetService
def human():
    d = TargetService.get_default_macro_info_dict()
    d.update(gender=0.72, age=0.5, muscle=0.55, weight=0.47, height=0.52, proportions=0.7, cupsize=0.3, firmness=0.6)
    d['race'] = dict(asian=0.33, caucasian=0.34, african=0.33)
    h = HumanService.create_human(mask_helpers=True, detailed_helpers=True, extra_vertex_groups=True, feet_on_ground=True, scale=0.1, macro_detail_dict=d)
    rig = HumanService.add_builtin_rig(h, 'default')
    return h, rig
import bmesh
def mat(name, col, rough=.6, sss=0, sheen=0):
    m=bpy.data.materials.new(name); m.use_nodes=True; b=m.node_tree.nodes['Principled BSDF']
    h=col.lstrip('#'); c=[int(h[i:i+2],16)/255 for i in (0,2,4)]; c=[x/12.92 if x<=.04045 else ((x+.055)/1.055)**2.4 for x in c]
    b.inputs['Base Color'].default_value=(*c,1); b.inputs['Roughness'].default_value=rough
    if sss: b.inputs['Subsurface Weight'].default_value=sss; b.inputs['Subsurface Radius'].default_value=(.012,.005,.003); b.inputs['Subsurface Scale'].default_value=1
    if sheen: b.inputs['Sheen Weight'].default_value=sheen
    return m
def piece(h, name, keep, material):
    """a copy of the body keeping only the faces for which keep(groups of each vertex, centre) is true"""
    o=h.copy(); o.data=h.data.copy(); o.name=name; bpy.context.collection.objects.link(o)
    if o.data.shape_keys: o.shape_key_clear()
    for m in list(o.modifiers):
        if m.type=='MASK': o.modifiers.remove(m)
    gi={g.index:g.name for g in o.vertex_groups}; bm=bmesh.new(); bm.from_mesh(o.data); dl=bm.verts.layers.deform.active
    G=[{gi[i]:w for i,w in v[dl].items()} for v in bm.verts]; bm.verts.index_update()
    bad=[f for f in bm.faces if not keep([G[v.index] for v in f.verts], f.calc_center_median())]
    bmesh.ops.delete(bm,geom=bad,context='FACES'); bm.to_mesh(o.data); bm.free()
    o.data.materials.clear(); o.data.materials.append(material)
    for p in o.data.polygons: p.use_smooth=True; p.material_index=0
    return o
allin=lambda g,n: all(n in x for x in g)
def build(skin='#c98f6b', top='#3d8b69', legs='#3a4a47', hair='#3a2a22'):
    h,rig=human()
    for t,w in (('mouth/mouth-angles-up',.55),):
        p=glob.glob(os.environ['MPFB']+'/data/targets/'+t+'.target*')
        if p: TargetService.load_target(h,p[0],weight=w,name=t.split('/')[1])
        else: print('no target',t)
    # bake the shape
    bpy.context.view_layer.objects.active=h; 
    dg=bpy.context.evaluated_depsgraph_get()
    if h.data.shape_keys:
        bpy.ops.object.select_all(action='DESELECT'); h.select_set(True); bpy.ops.object.shape_key_add(from_mix=True); n=len(h.data.shape_keys.key_blocks)
        co=[k.co.copy() for k in h.data.shape_keys.key_blocks[-1].data]; h.shape_key_clear()
        for v,c in zip(h.data.vertices,co): v.co=c
    S=mat('skin',skin,.55,.25); T=mat('top',top,.85,0,.3); L=mat('legs',legs,.9,0,.2); H=mat('hair',hair,.55); E=mat('eye','#efe9e2',.25); I=mat('iris','#5a3a22',.15); K=mat('pupil','#0d0b0a',.1); N=mat('nail','#e0b39a',.3)
    sh=rig.data.bones
    ua=sh['upperarm01.L'].head_local.copy(); ad=(sh['lowerarm01.L'].head_local-ua).normalized(); SLV=ua+ad*.100
    HEM=.93; NC=Vector((0,-.055,1.418)); NN=Vector((0,-.42,1)).normalized()
    def mean(gs):
        m={}
        for g in gs:
            for n,w in g.items(): m[n]=m.get(n,0)+w/len(gs)
        return m
    armw=lambda g,S: sum(w for n,w in g.items() if n.startswith(('upperarm','lowerarm','wrist','metacarpal','finger')) and n.endswith('.'+S))>.45
    def cuts(o,planes,smooth):
        bm=bmesh.new(); bm.from_mesh(o.data)
        for _ in range(smooth): bmesh.ops.smooth_vert(bm,verts=[v for v in bm.verts if not v.is_boundary],factor=.5,use_axis_x=True,use_axis_y=True,use_axis_z=True)
        dl=bm.verts.layers.deform.active; gi={g.index:g.name for g in o.vertex_groups}
        for co,no,side in planes:
            g=[v for v in bm.verts if (armw({gi[i]:w for i,w in v[dl].items()},side) if isinstance(side,str) else side(v.co))]; gs=set(g); ge=[e for e in bm.edges if e.verts[0] in gs and e.verts[1] in gs]; gf=[f for f in bm.faces if all(v in gs for v in f.verts)]
            bmesh.ops.bisect_plane(bm,geom=g+ge+gf,plane_co=co,plane_no=no,clear_outer=True,dist=1e-5)
        bm.to_mesh(o.data); bm.free()
    sleeve=lambda d:[(Vector((x*SLV.x,SLV.y,SLV.z))-Vector((x*ad.x,ad.y,ad.z))*d,Vector((x*ad.x,ad.y,ad.z)),'L' if x>0 else 'R') for x in(1,-1)]
    neck=lambda d:[(NC-NN*d,NN,lambda c:c.z>1.3 and abs(c.x)<.13)]
    everywhere=lambda c:True
    def under(c,g):
        if c.z<HEM+.02: return False
        for co,no,side in sleeve(.035)+neck(.022):
            if (armw(mean(g),side) if isinstance(side,str) else side(c)) and (c-co).dot(no)>0: return False
        return True
    P={}
    legsunder=lambda c:c.z<HEM+.02 and c.z>.09 and abs(c.x)<.3
    P['body']=piece(h,'Body',lambda g,c: allin(g,'body') and not under(c,g) and not legsunder(c),S)
    gi=h.vertex_groups['fingernails'].index; P['body'].data.materials.append(N)
    for p in P['body'].data.polygons:
        if all(any(g.group==gi and g.weight>.5 for g in P['body'].data.vertices[i].groups) for i in p.vertices): p.material_index=1
    P['top']=piece(h,'Top',lambda g,c: allin(g,'helper-tights'),T); cuts(P['top'],[(Vector((0,0,HEM)),Vector((0,0,-1)),everywhere)]+sleeve(0)+neck(0),10)
    o=P['top']; vg=o.vertex_groups.new(name='puff')
    for v in o.data.vertices: q=(NC-v.co).dot(NN) if abs(v.co.x)<.13 and v.co.z>1.3 else 1; vg.add([v.index],min(1,.3+max(0,q)*12),'REPLACE')
    P['legs']=piece(h,'Legs',lambda g,c: allin(g,'helper-tights'),L); cuts(P['legs'],[(Vector((0,0,HEM+.04)),Vector((0,0,1)),lambda c:True)],6)
    P['hair']=piece(h,'Hair',lambda g,c: allin(g,'scalp'),H)
    o=P['hair']; bm=bmesh.new(); bm.from_mesh(o.data); bm.normal_update(); zs=[v.co.z for v in bm.verts]; lo,hi=min(zs),max(zs); ring={v for v in bm.verts if v.is_boundary}; R2={v for r in ring for e in r.link_edges for v in e.verts}-ring
    for v in bm.verts:
        k=(v.co.z-lo)/(hi-lo); t=.010+.022*k**1.3+(.012 if v.co.y<-.07 and k>.6 else 0); t*=.15 if v in ring else .7 if v in R2 else 1; v.co+=v.normal*t
    bm.to_mesh(o.data); bm.free()
    # eyes: clean spheres looking ahead, and brows laid on the face
    me=h.data
    def rigid(bm_or_me,name,mats):
        o=bpy.data.objects.new(name,bm_or_me); bpy.context.collection.objects.link(o); g=o.vertex_groups.new(name='head'); g.add(range(len(bm_or_me.vertices)),1,'REPLACE'); m=o.modifiers.new('a','ARMATURE'); m.object=rig; o.matrix_world=h.matrix_world
        for x in mats: bm_or_me.materials.append(x)
        for p in bm_or_me.polygons: p.use_smooth=True
        return o
    from mathutils.bvhtree import BVHTree
    bv=BVHTree.FromPolygons([v.co for v in P['body'].data.vertices],[p.vertices for p in P['body'].data.polygons])
    for S_,nm in((1,'helper-l-eye'),(-1,'helper-r-eye')):
        gi=h.vertex_groups[nm].index; vs=[v.co for v in me.vertices if any(g.group==gi for g in v.groups)]; c=sum(vs,Vector())/len(vs); r=max((v-c).length for v in vs)
        bm=bmesh.new(); bmesh.ops.create_uvsphere(bm,u_segments=40,v_segments=60,radius=r*.985,matrix=Matrix.Translation(c)@Matrix.Rotation(math.radians(90),4,'X'))
        for f in bm.faces:
            a=math.degrees((f.calc_center_median()-c).angle(Vector((0,-1,-.03)))); f.material_index=2 if a<12 else 1 if a<27 else 0
        m=bpy.data.meshes.new('eye'); bm.to_mesh(m); bm.free(); P['eye%d'%S_]=rigid(m,'Eye',[E,I,K])
        pts=[]
        for i in range(13):
            u=i/12; x=c.x+S_*(-.017+.046*u); z=c.z+.0205+.006*math.sin(u*2.2)-.006*max(0,u-.6); hit=bv.ray_cast(Vector((x,-.5,z)),Vector((0,1,0)))[0]
            pts.append((hit+Vector((0,-.0004,0)),(.0034*(1-.75*u**2.2))*(.75+.25*min(1,u*5))))
        bm=bmesh.new(); rings=[]
        for p,w in pts: rings.append([bm.verts.new(p+Vector((0,-.0016*math.sin(t),w*math.cos(t)))) for t in [k*math.pi*2/8 for k in range(8)]])
        for a_,b_ in zip(rings,rings[1:]):
            for k in range(8): bm.faces.new((a_[k],a_[(k+1)%8],b_[(k+1)%8],b_[k]))
        bm.faces.new(rings[0]); bm.faces.new(rings[-1]); bmesh.ops.recalc_face_normals(bm,faces=bm.faces); m=bpy.data.meshes.new('brow'); bm.to_mesh(m); bm.free(); P['brow%d'%S_]=rigid(m,'Brow',[H])
    for k,o in P.items():
        if k in('top','legs'):
            d=o.modifiers.new('di','DISPLACE'); d.strength=.015 if k=='top' else .005; d.mid_level=0
            if k=='top': d.vertex_group='puff'
            q=o.modifiers.new('so','SOLIDIFY'); q.thickness=.005; q.offset=-1
        if k=='body':   # elbows and wrists bend without a crease
            g=o.vertex_groups.new(name='bendy'); el=[Vector((x*sh['lowerarm01.L'].head_local.x,sh['lowerarm01.L'].head_local.y,sh['lowerarm01.L'].head_local.z)) for x in(1,-1)]
            for v in o.data.vertices:
                q=min((v.co-e).length for e in el)
                if q<.12: g.add([v.index],max(0,min(1,(.12-q)/.05)),'REPLACE')
            m=o.modifiers.new('cs','SMOOTH'); m.factor=.5; m.iterations=10; m.vertex_group='bendy'
        if k=='hair':
            m=o.modifiers.new('sm','SMOOTH'); m.factor=.5; m.iterations=3; q=o.modifiers.new('so','SOLIDIFY'); q.thickness=.02; q.offset=-1
        if k in('body','top','legs','hair'): u=o.modifiers.new('su','SUBSURF'); u.levels=0; u.render_levels=2 if k!='legs' else 1
    h.hide_render=True; h.hide_viewport=True; rig.hide_render=True
    return h,rig,P
def world(size=512, samples=32):
    s=bpy.context.scene; s.render.engine='CYCLES'; s.cycles.device='CPU'; s.cycles.samples=samples; s.cycles.use_denoising=True; s.render.film_transparent=True
    s.cycles.use_adaptive_sampling=True; s.cycles.max_bounces=4; s.render.use_persistent_data=True
    s.render.resolution_x=s.render.resolution_y=size; s.render.image_settings.file_format='PNG'; s.render.image_settings.color_mode='RGBA'; s.view_settings.view_transform='Standard'
    w=bpy.data.worlds.new('w'); s.world=w; w.use_nodes=True; w.node_tree.nodes['Background'].inputs[0].default_value=(.9,.95,1,1); w.node_tree.nodes['Background'].inputs[1].default_value=.55
    for loc,e,sz,c in [((-1.6,-2.6,2.9),55,1.6,(1,.96,.9)),((2.2,-1.8,1.6),16,2,(.9,.96,1)),((.6,2.2,2.8),50,1.2,(1,1,1))]:
        l=bpy.data.lights.new('l','AREA'); l.energy=e; l.size=sz; l.color=c; o=bpy.data.objects.new('l',l); bpy.context.collection.objects.link(o); o.location=loc; o.rotation_euler=(Vector((0,0,1.25))-Vector(loc)).to_track_quat('-Z','Y').to_euler()
    c=bpy.data.cameras.new('c'); o=bpy.data.objects.new('c',c); bpy.context.collection.objects.link(o); s.camera=o; return o
def look(cam, at, frm, lens=70):
    cam.location=frm; cam.data.lens=lens; cam.rotation_euler=(Vector(at)-Vector(frm)).to_track_quat('-Z','Y').to_euler()
def shot(path):
    bpy.context.scene.render.filepath=path; t=time.time(); bpy.ops.render.render(write_still=True); print(path, round(time.time()-t,1),'s')
import numpy as np
V=Vector
class Skel:
    """the skeleton as plain matrices: rotate any bone about its own joint, with everything beyond it following"""
    def __init__(s,rig):
        s.rig=rig; s.B={b.name:b for b in rig.data.bones}; s.rest={n:b.matrix_local.copy() for n,b in s.B.items()}; s.kids={n:[c.name for c in b.children_recursive] for n,b in s.B.items()}; s.len={n:b.length for n,b in s.B.items()}; s.reset()
    def reset(s): s.M={n:m.copy() for n,m in s.rest.items()}; return s
    def head(s,n): return s.M[n].translation.copy()
    def tail(s,n): return s.M[n]@V((0,s.len[n],0))
    def q(s,n,quat):
        h=s.head(n); R=Matrix.Translation(h)@quat.to_matrix().to_4x4()@Matrix.Translation(-h)
        for k in [n]+s.kids[n]: s.M[k]=R@s.M[k]
    def rot(s,n,axis,deg): s.q(n,Quaternion(V(axis).normalized(),math.radians(deg)))
    def aim(s,n,end,d): s.q(n,(end-s.head(n)).rotation_difference(V(d)))
    def apply(s):
        for n,pb in s.rig.pose.bones.items():
            b=pb.bone; p=b.parent
            pb.matrix_basis = b.convert_local_to_pose(s.M[n],b.matrix_local,parent_matrix=s.M[p.name],parent_matrix_local=p.matrix_local,invert=True) if p else b.convert_local_to_pose(s.M[n],b.matrix_local,invert=True)
    # --- arms. d: direction of the upper arm, e: of the forearm, f: of the hand (along the fingers), n: which way the palm faces
    def handframe(s,S):
        w=s.head('wrist.'+S); f=(s.head('finger3-1.'+S)-w).normalized(); lat=(s.head('finger2-1.'+S)-s.head('finger5-1.'+S)); n=f.cross(lat).normalized()
        if S=='R': n=-n
        return f,-n if s.palm_sign(S)<0 else n
    def palm_sign(s,S):
        # the thumb sits on the palm side: decided once, at rest
        if not hasattr(s,'_ps'): s._ps={}
        if S not in s._ps:
            R={k:s.rest[k].translation for k in s.rest}; w=R['wrist.'+S]; f=(R['finger3-1.'+S]-w).normalized(); lat=R['finger2-1.'+S]-R['finger5-1.'+S]; n=f.cross(lat).normalized(); n=-n if S=='R' else n
            tip=s.rest['finger3-3.'+S]@V((0,s.len['finger3-3.'+S],0)); s._ps[S]=1 if (tip-R['finger3-1.'+S]).dot(n)>0 else -1   # fingers curl towards the palm at rest
        return s._ps[S]
    def arm(s,S,d,e,f=None,n=None,twist=.6):
        s.aim('upperarm01.'+S,s.head('lowerarm01.'+S),d); s.aim('lowerarm01.'+S,s.head('wrist.'+S),e)
        if f is None: return
        f=V(f).normalized(); n=V(n); n=(n-f*n.dot(f)).normalized(); ax=V(e).normalized()
        f0,n0=s.handframe(S); a=n0-ax*n0.dot(ax); b=n-ax*n.dot(ax)
        if a.length>.1 and b.length>.1:
            a.normalize(); b.normalize(); t=math.degrees(math.atan2(ax.dot(a.cross(b)),a.dot(b))); s.rot('lowerarm01.'+S,ax,t*.15); s.rot('lowerarm02.'+S,ax,t*twist)
        f0,n0=s.handframe(S); A=Matrix((f0,n0,f0.cross(n0))).transposed(); Bm=Matrix((f,n,f.cross(n))).transposed(); s.q('wrist.'+S,(Bm@A.transposed()).to_quaternion())
    def curl(s,S,k,a,b,c,spread=0):
        """bend finger k (2-5) at its three joints; spread: degrees away from the middle finger"""
        f,n=s.handframe(S); p=f'finger{k}-'; d=(s.tail(p+'1.'+S)-s.head(p+'1.'+S)); d=(d-n*d.dot(n)).normalized(); ax=d.cross(n)
        if spread:
            o=(s.head('finger2-1.'+S)-s.head('finger5-1.'+S)).normalized(); sg=1 if n.cross(d).dot(o)>0 else -1; s.rot(p+'1.'+S,n,sg*spread); d=Quaternion(n,math.radians(sg*spread))@d; ax=d.cross(n)
        for j,ang in zip('123',(a,b,c)): s.rot(p+j+'.'+S,ax,ang)
    def thumb(s,S,ab=0,op=0,b=0,c=0):
        """ab: out to the side, op: across in front of the palm, b and c: the two bends"""
        f,n=s.handframe(S); o=(s.head('finger2-1.'+S)-s.head('finger5-1.'+S)).normalized(); T='finger1-'
        s.rot(T+'1.'+S,n.cross(f) if n.cross(f).dot(o)<0 else f.cross(n),0)
        sg=1 if n.cross(f).dot(o)>0 else -1; s.rot(T+'1.'+S,n,sg*ab); sg2=1 if f.cross(o).dot(n)>0 else -1; s.rot(T+'1.'+S,f,sg2*op)
        d=(s.tail(T+'2.'+S)-s.head(T+'2.'+S)).normalized(); f,n=s.handframe(S); inw=(-o-d*(-o).dot(d)).normalized(); ax=d.cross((inw+n*.35).normalized())
        s.rot(T+'2.'+S,ax,b); s.rot(T+'3.'+S,ax,c)
    def easy(s,S,k=1):
        """a hand with nothing to do"""
        for i,q in ((2,8),(3,12),(4,16),(5,18)): s.curl(S,i,q*k,q*k*1.2,q*k*.6)
def hang(s,sides='LR',palm=None):
    for S in sides:
        x=1 if S=='L' else -1; s.arm(S,(.17*x,.03,-1),(.10*x,-.2,-1),(.05*x,-.16,-1),palm or (-x,.25,0)); s.easy(S)
from scipy.optimize import minimize
sm=lambda x:(lambda t:t*t*(3-2*t))(min(1,max(0,x))); P2=2*math.pi; X={'L':1,'R':-1}
def setup():
    h,rig,P=build(); return h,rig,P,Skel(rig)
def shoulders(s,t):   # up, back, down, forward
    s.reset(); up=10+13*math.cos(P2*t); fwd=-13*math.sin(P2*t)
    for S,x in X.items(): s.rot('clavicle.'+S,(0,1,0),-x*up); s.rot('clavicle.'+S,(0,0,1),-x*fwd)
    hang(s)
def neck(s,w):        # w from -1 to 1
    s.reset(); hang(s)
    for b,k in(('neck01',.16),('neck02',.2),('neck03',.24),('head',.4)): s.rot(b,(0,0,1),w*62*k)
def arms(s,t):        # one arm, a whole circle: forward, up, back and down
    s.reset(); hang(s,'R'); a=P2*t; hi=(1-math.cos(a))/2; back=max(0,-math.sin(a)); s.rot('clavicle.L',(0,1,0),-24*hi); s.rot('clavicle.L',(0,0,1),-10*math.sin(a))
    out=.2+.62*back**1.5+.1*hi; d=V((out,-math.sin(a),-math.cos(a))).normalized(); b=.16; d2=V((out*.85,-math.sin(a+b),-math.cos(a+b))).normalized(); s.arm('L',d,d2); s.easy('L')
def bends(s,w):       # w from -1 (out) to 1 (in)
    s.reset(); a=math.radians(58*w if w>0 else 52*w)
    for S,x in X.items():
        f=(-x*math.sin(a),-.12,-math.cos(a)); n=(-x*math.cos(a),0,math.sin(a)); s.arm(S,(.30*x,-.10,-1),(.13*x,-.30,-1),f,n); s.easy(S,.55 if w<0 else .8)
def circles(s,t):
    s.reset()
    for S,x in X.items():
        e=V((.10*x,-.80,.62)).normalized(); u=V((x,0,0)); u=(u-e*u.dot(e)).normalized(); v=e.cross(u)*x; ph=P2*t; r=math.radians(40); f=e*math.cos(r)+(u*math.cos(ph)+v*math.sin(ph))*math.sin(r)
        s.arm(S,(.2*x,-.12,-1),e,f,(-.25*x,.35,-1)); s.easy(S,2.3); s.thumb(S,ab=-8,op=14,b=14,c=14)
def forearms(s,w):    # w from -1 (palms up) to 1 (palms down)
    s.reset(); b=math.radians(90+80*w)
    for S,x in X.items(): e=(.10*x,-1,.10); s.arm(S,(.13*x,.02,-1),e,e,(-x*math.sin(b),0,math.cos(b)),twist=.5); s.easy(S,.6)
def hand(s,turn=0):   # the right hand held up, palm to us
    a=math.radians(turn); s.reset(); s.arm('R',(-.9,-.3,-.45),(0,-.05,1),(.02,-.02,1),(math.sin(a),-math.cos(a),0))
OPEN={2:(-12,-7,-6,13),3:(-12,-7,-6,1),4:(-12,-7,-6,-11),5:(-12,-7,-6,-24)}; FIST={2:(70,90,50,-3),3:(73,90,50,0),4:(75,90,50,0),5:(76,88,50,5)}
def fists(s,w):       # w from 0 (a soft fist) to 1 (spread wide)
    hand(s,8)
    for k in(2,3,4,5): q=sm(w*1.25-.05*(k-2)); s.curl('R',k,*[a+(b-a)*q for a,b in zip(FIST[k],OPEN[k])])
    q=sm(w*1.9); s.thumb('R',*[a+(b-a)*q for a,b in zip((-14,38,30,42),(22,0,0,0))])
EASY={2:(4,6,4,5),3:(5,7,4,0),4:(6,8,5,-5),5:(6,9,5,-12)}; TH0=(16,8,4,2)
def touching(s,k,p):
    a,b,c,ab,op,tb,tc=p; s.curl('R',k,a,b,c,EASY[k][3]*.3); s.thumb('R',ab,op,tb,tc)
def solve(s,k):
    rest=(38,46,26,-4,42,16,14); keep=[n for n in s.M if n.endswith('.R') and 'finger' in n]; hand(s,28); base={n:m.copy() for n,m in s.M.items()}
    for j in(2,3,4,5):
        if j!=k: s.curl('R',j,*EASY[j])
    base={n:m.copy() for n,m in s.M.items()}; f,n=s.handframe('R')
    def err(p,full=False):
        s.M=dict(base); touching(s,k,p); F=f'finger{k}-3.R'; T='finger1-3.R'
        ft,fh,tt,th=s.tail(F),s.head(F),s.tail(T),s.head(T); fd=(ft-fh).normalized(); td=(tt-th).normalized(); lat=(s.head('finger2-1.R')-s.head('finger5-1.R')).normalized(); fp=(fd.cross(lat)); fp=fp if fp.dot((s.head('wrist.R')-ft))>0 else -fp; fp.normalize()
        pad=ft-fd*.006+fp*.0075; tp=tt-td*.006; gap=(tp-(pad+fp*.0075)).length
        lim=sum(max(0,lo-v)**2+max(0,v-hi)**2 for v,(lo,hi) in zip(p,((5,80),(15,80),(5,50),(-25,25),(0,75),(0,55),(-5,60))))
        return gap if full else (gap*1000)**2+.012*sum((v-r)**2*q for v,r,q in zip(p,rest,(1,1,2,1,.5,1,1)))+lim+30*max(0,fd.dot(td)+.1)
    r=min((minimize(err,x0,method='Powell',options=dict(maxiter=60,xtol=.05,ftol=1e-4)) for x0 in(rest,(50,55,30,-10,58,25,25))),key=lambda r:r.fun); print('finger',k,[round(v) for v in r.x],'gap mm',round(err(r.x,True)*1000,1)); return list(r.x)
def taps(s,k,w,sol):  # finger k (2-5); w from 0 (open) to 1 (touching)
    hand(s,28); q=sm(w); o=list(EASY[k][:3])+list(TH0); p=[a+(b-a)*q for a,b in zip(o,sol[k])]
    for j in(2,3,4,5):
        if j!=k: s.curl('R',j,*EASY[j])
    s.curl('R',k,*p[:3],EASY[k][3]*(1-.7*q)); s.thumb('R',*p[3:])
CAM={ # where to look, from where, lens
 'shoulders':((0,-.02,1.33),(-1.7,-3.0,1.64),138),'neck':((0,-.03,1.50),(0,-2.6,1.56),150),'arms':((.17,-.05,1.40),(2.3,-3.5,1.62),100),
 'bends':((0,-.10,.86),(0,-3,1.05),128),'circles':((0,-.25,1.12),(-.55,-2.9,1.68),122),'forearms':((0,-.30,1.05),(-.5,-2.4,2.2),122)}
def frame(cam,s,name,P):
    close=name in('fists','taps')
    for k,o in P.items(): o.hide_render=close and k!='body'
    if not close: look(cam,*CAM[name])
    else:
        a=s.head('lowerarm01.R'); w=V((a.x+(.012 if name=='fists' else 0),a.y-.013,a.z+.338)); look(cam,w,w+V((0,-1.5,.03)),185)
h,rig,P,s=setup(); cam=world(560,20); sol={k:solve(s,k) for k in(2,3,4,5)}
cos=lambda i,n:-math.cos(math.pi*i/(n-1))
J=[('neck',31,lambda i:neck(s,cos(i,31))),('bends',21,lambda i:bends(s,cos(i,21))),('forearms',23,lambda i:forearms(s,cos(i,23))),('fists',21,lambda i:fists(s,(1+cos(i,21))/2)),
('taps',44,lambda i:taps(s,2+i//11,i%11/10,sol)),('shoulders',45,lambda i:shoulders(s,i/45)),('circles',40,lambda i:circles(s,i/40)),('arms',60,lambda i:arms(s,i/60))]
OUT=sys.argv[1]; os.makedirs(OUT,exist_ok=True); jobs=[(n,i,f) for n,N,f in J for i in range(N)]
for q,(n,i,f) in enumerate(jobs):
    p=f'{OUT}/{n}_{i:02d}.png'
    if os.path.exists(p): continue
    f(i); s.apply(); frame(cam,s,n,P); shot(p)
print('DONE')
