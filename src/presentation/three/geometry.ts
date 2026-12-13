import { ShaderMaterial, BoxGeometry, BufferGeometry, Float32BufferAttribute, SphereGeometry, CylinderGeometry, ConeGeometry, MeshPhongMaterial, MeshBasicMaterial, Material, Color, IcosahedronGeometry, CircleGeometry, DataTexture, RGBAFormat, RepeatWrapping, LinearFilter, AdditiveBlending, SRGBColorSpace } from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import {VISUAL} from './coordinates';

/** Rounded edges remain inside an exact square XY footprint; one low-poly bevel segment. */
export function beveledBox(width: number, height: number, depth: number, bevel: number): BufferGeometry {
    const geometry = new RoundedBoxGeometry(width,height,depth,1,bevel);geometry.computeBoundingBox();
    return geometry;
}
function normalizedTile(base:BufferGeometry):BufferGeometry {const geometry=base.clone();geometry.scale(1/32,1/32,1/32);geometry.computeBoundingBox();return geometry;}
function required<T>(items:readonly T[],index:number):T {const item=items[index];if(item===undefined)throw new RangeError('Missing shared clay texture '+index);return item;}
export class Resources {
    readonly clayTextures=Array.from({length:4},(_,i)=>clayTexture(1937+i*7919));
    readonly clayTexture=required(this.clayTextures,0);
    readonly clayNormalMaps=this.clayTextures.map(clayNormals);
    readonly clayNormals=required(this.clayNormalMaps,0);
    readonly caveWallGeometry=new BoxGeometry(1,1,1);
    readonly glowTexture=goldGlow();
    readonly tiles = [4.8,5.2,4.9,4.6].map((bevel,index)=>{
        const g=beveledBox(32,32,VISUAL.depth,bevel);g.translate(0,0,-VISUAL.depth/2);
        const p=g.getAttribute('position');for(let i=0;i<p.count;i++)if(p.getZ(i)>-1&&Math.abs(p.getX(i))<11&&Math.abs(p.getY(i))<11)p.setZ(i,p.getZ(i)-(.2+.18*index)*(1+Math.sin(p.getX(i)*.4+p.getY(i)*.3+index)));
        // Keep RoundedBoxGeometry's smooth bevel normals after shallow face relief.
        // Recomputing non-indexed normals would turn every bevel into a flat strip.
        // Relief changes only the front face; normalize its extrema back to the
        // shared cell slab so all four variants keep identical 2.5D bounds.
        g.computeBoundingBox();const front=g.boundingBox?.max.z??0,back=g.boundingBox?.min.z??-VISUAL.depth,depth=front-back;
        for(let i=0;i<p.count;i++)p.setZ(i,(p.getZ(i)-front)*(VISUAL.depth/depth));
        g.setAttribute('color',new Float32BufferAttribute(Array.from({length:p.count*3},()=>1),3));g.computeBoundingBox();return g;
    });
    readonly fogTile=normalizedTile(this.tiles[0] as BufferGeometry);
    readonly oreTiles=this.tiles.map(sculptOre);
    readonly tile = this.tiles[0] as BufferGeometry;
    readonly sphere = new SphereGeometry(1,12,8);
    readonly moleSphere = new SphereGeometry(1,20,14);
    readonly facet = new IcosahedronGeometry(1,0);
    readonly nugget = new IcosahedronGeometry(1,0).rotateX(.28).rotateY(.38);
    readonly clod = new IcosahedronGeometry(1,1);
    readonly boulder=facetedBoulder();
    readonly disc = new CircleGeometry(1,10);
    readonly inset = beveledBox(25,25,2,1.5);
    readonly box = new BoxGeometry(1,1,1);
    readonly rail = new CylinderGeometry(1.5,1.5,32,7);
    readonly rung = new CylinderGeometry(1.25,1.25,21,7);
    readonly plank = beveledBox(32,6,7,1);
    readonly claw = new ConeGeometry(.65,2.5,7);
    readonly materials = new Map<string,Material>();
    terrainMaterial(variant=0):MeshPhongMaterial {const index=((variant%this.clayTextures.length)+this.clayTextures.length)%this.clayTextures.length,key=`terrain-${index}`;let m=this.materials.get(key) as MeshPhongMaterial|undefined;if(!m){m=new MeshPhongMaterial({color:'#ffffff',vertexColors:true,map:required(this.clayTextures,index),normalMap:required(this.clayNormalMaps,index),shininess:30,specular:'#c8794c'});m.normalScale.set(.3,.3);this.materials.set(key,m);}return m;}
    caveWall():MeshPhongMaterial {let m=this.materials.get('cave-wall') as MeshPhongMaterial|undefined;if(!m){m=new MeshPhongMaterial({color:'#28171d',shininess:5,specular:'#392022',emissive:'#12080d',emissiveIntensity:.24});this.materials.set('cave-wall',m);}return m;}
    matte(color: number|string): MeshPhongMaterial {
        const key='lit'+color;let mat=this.materials.get(key);
        if(!mat){mat=new MeshPhongMaterial({color,shininess:36,specular:'#8c6050'});this.materials.set(key,mat);}return mat as MeshPhongMaterial;
    }
    gold():MeshPhongMaterial {const mat=this.matte('#ffb919');mat.shininess=72;mat.specular.set('#fffbe4');mat.emissive.set('#ffac14');mat.emissiveIntensity=.18;return mat;}
    fogEdge():ShaderMaterial {
        let m=this.materials.get('fog-edge');if(!m){m=new ShaderMaterial({transparent:true,depthWrite:false,uniforms:{tint:{value:new Color('#351a18')}},
            vertexShader:'varying vec2 localUV; varying vec3 masks; void main(){localUV=uv;masks=instanceColor;gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.0);}',
            fragmentShader: `uniform vec3 tint; varying vec2 localUV; varying vec3 masks;
                float flag(float n,float bit){return mod(floor(n/bit),2.0);}
                void main(){vec2 p=localUV;float n=floor(masks.r*15.0+.5),d=floor(masks.g*15.0+.5);
                // Smooth union avoids cross-shaped maximum seams. Hidden cells stay opaque.
                float a=1.0-(1.0-flag(n,1.0)*(1.0-smoothstep(0.0,.42,p.x)))*(1.0-flag(n,2.0)*smoothstep(.58,1.0,p.x))*(1.0-flag(n,4.0)*smoothstep(.58,1.0,p.y))*(1.0-flag(n,8.0)*(1.0-smoothstep(0.0,.42,p.y)));
                float c=flag(d,1.0)*(1.0-smoothstep(0.0,.56,length(p-vec2(0.0,1.0))));a+=c*(1.0-a);
                c=flag(d,2.0)*(1.0-smoothstep(0.0,.56,length(p-vec2(1.0,1.0))));a+=c*(1.0-a);
                c=flag(d,4.0)*(1.0-smoothstep(0.0,.56,length(p)));a+=c*(1.0-a);
                c=flag(d,8.0)*(1.0-smoothstep(0.0,.56,length(p-vec2(1.0,0.0))));a+=c*(1.0-a);
                gl_FragColor=vec4(tint,a);
                #include <tonemapping_fragment>
                #include <colorspace_fragment>
                }`});this.materials.set('fog-edge',m);}return m as ShaderMaterial;
    }
    glow():MeshBasicMaterial {const m=this.flat('#ffffff',.72);m.map=this.glowTexture;m.blending=AdditiveBlending;return m;}
    flat(color: number|string,opacity=1): MeshBasicMaterial {
        const key='flat'+color+':'+opacity;let mat=this.materials.get(key);
        if(!mat){mat=new MeshBasicMaterial({color,transparent:opacity<1,opacity,depthWrite:opacity===1});this.materials.set(key,mat);}return mat as MeshBasicMaterial;
    }
    dispose():void { for(const g of [...this.tiles,...this.oreTiles,this.fogTile,this.boulder,this.sphere,this.moleSphere,this.facet,this.nugget,this.clod,this.disc,this.inset,this.box,this.caveWallGeometry,this.rail,this.rung,this.plank,this.claw])g.dispose();for(const m of this.materials.values())m.dispose();for(const t of [...this.clayTextures,...this.clayNormalMaps])t.dispose();this.glowTexture.dispose(); }
}
export const TERRAIN_COLORS = { soil:'#ff8040', compacted:'#d4542e', gravel:'#b59acb', hard:'#806087', stone:'#ad9ac8', bedrock:'#512f46', fragile:'#f0a04d', ore_soil:'#d05a24', empty:'#302029' };
export function variation(color: string, index: number): Color { return new Color(color).multiplyScalar(.97+(index*17%7)*.01); }
/** Uneven shared vertices retain a nearly spherical silhouette and flat rock facets. */
function facetedBoulder():BufferGeometry {
    const g=new IcosahedronGeometry(1,1),p=g.getAttribute('position');
    for(let i=0;i<p.count;i++){const x=p.getX(i),y=p.getY(i),z=p.getZ(i),radius=.91+.07*Math.sin(x*17+y*23+z*31);p.setXYZ(i,x*radius,y*radius,z*radius);}
    g.computeVertexNormals();g.computeBoundingBox();return g;
}
/** Replace only the flat front with a shallow, continuous soil bowl; keep every side/back face. */
function sculptOre(base:BufferGeometry):BufferGeometry {
    const p=base.getAttribute('position'),n=base.getAttribute('normal'),uv=base.getAttribute('uv');
    const positions:number[]=[],normals:number[]=[],colors:number[]=[],uvs:number[]=[];let inner=0;
    for(let i=0;i<p.count;i+=3){
        if([0,1,2].every(j=>n.getZ(i+j)>.999&&Math.abs(p.getZ(i+j))<.01)){inner=Math.max(inner,Math.abs(p.getX(i)),Math.abs(p.getY(i)));continue;}
        for(let j=0;j<3;j++){positions.push(p.getX(i+j),p.getY(i+j),p.getZ(i+j));normals.push(n.getX(i+j),n.getY(i+j),n.getZ(i+j));uvs.push(uv.getX(i+j),uv.getY(i+j));colors.push(1,1,1);}
    }
    const axis=[-inner,-10,-5,0,5,10,inner];
    const vertex=(x:number,y:number)=>{const q=Math.max(0,1-(x*x+y*y)/169),dx=12.8*q*x/169,dy=12.8*q*y/169,len=Math.hypot(dx,dy,1),shade=1-.5*q;positions.push(x,y,-3.3*q*q);normals.push(-dx/len,-dy/len,1/len);uvs.push(x/32+.5,y/32+.5);colors.push(shade,shade*.96,shade*.88);};
    for(let y=0;y<axis.length-1;y++)for(let x=0;x<axis.length-1;x++){const a=axis[x]??0,b=axis[x+1]??0,c=axis[y]??0,d=axis[y+1]??0;vertex(a,c);vertex(b,c);vertex(a,d);vertex(b,c);vertex(b,d);vertex(a,d);}
    const g=new BufferGeometry();g.setAttribute('position',new Float32BufferAttribute(positions,3));g.setAttribute('normal',new Float32BufferAttribute(normals,3));g.setAttribute('uv',new Float32BufferAttribute(uvs,2));g.setAttribute('color',new Float32BufferAttribute(colors,3));g.computeBoundingBox();return g;
}

/** Original baked clay grain. Shared tiny texture, no DOM, network or external art. */
function clayTexture(initialSeed=1937):DataTexture {
    // A repeatable field of chunky, chipped clay facets. The thin dark joins and
    // lighter raised centers survive the small game viewport better than fine grain.
    const size=128,cells=6,cellSize=size/cells,data=new Uint8Array(size*size*4);let seed=initialSeed>>>0;
    const noise=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
    const points=Array.from({length:cells*cells},(_,index)=>({
        x:((index%cells)+.08+noise()*.84)*cellSize,
        y:(Math.floor(index/cells)+.08+noise()*.84)*cellSize,
        shade:.78+noise()*.4,
        facet:Array.from({length:6},()=>noise()-.5),
    }));
    const smooth=(a:number,b:number,x:number)=>{const t=Math.max(0,Math.min(1,(x-a)/(b-a)));return t*t*(3-2*t);};
    for(let y=0;y<size;y++)for(let x=0;x<size;x++){
        let first=Infinity,second=Infinity,nearest=0,localX=0,localY=0;
        const gx=Math.floor(x/cellSize),gy=Math.floor(y/cellSize);
        for(let oy=-1;oy<=1;oy++)for(let ox=-1;ox<=1;ox++){
            const cx=(gx+ox+cells)%cells,cy=(gy+oy+cells)%cells,index=cy*cells+cx,point=points[index];if(!point)continue;
            let dx=x-point.x,dy=y-point.y;
            if(dx>size/2)dx-=size;else if(dx< -size/2)dx+=size;
            if(dy>size/2)dy-=size;else if(dy< -size/2)dy+=size;
            const distance=Math.hypot(dx,dy);
            if(distance<first){second=first;first=distance;nearest=index;localX=dx;localY=dy;}else if(distance<second)second=distance;
        }
        const point=points[nearest],gap=second-first,angle=((Math.atan2(localY,localX)+Math.PI)/(Math.PI*2)*6)|0;
        const edge=smooth(.2,2.6,gap),raised=.74+.3*Math.exp(-first/7.5),faceted=(point?.facet[angle%6]??0)*.1;
        const variation=(noise()-.5)*.025;
        const value=Math.round(255*Math.max(.34,Math.min(1,(point?.shade??.9)*(raised+faceted+variation)*(.8+.2*edge))));
        const i=(y*size+x)*4;data[i]=data[i+1]=data[i+2]=value;data[i+3]=255;
    }
    const t=new DataTexture(data,size,size,RGBAFormat);t.colorSpace=SRGBColorSpace;t.wrapS=t.wrapT=RepeatWrapping;t.magFilter=t.minFilter=LinearFilter;t.needsUpdate=true;return t;
}
function goldGlow():DataTexture {
    const size=32,data=new Uint8Array(size*size*4);
    for(let y=0;y<size;y++)for(let x=0;x<size;x++){const r=Math.hypot((x-15.5)/15.5,(y-15.5)/15.5),i=(y*size+x)*4;data[i]=255;data[i+1]=143;data[i+2]=15;data[i+3]=Math.round(175*Math.max(0,1-r)**1.6);}
    const t=new DataTexture(data,size,size,RGBAFormat);t.colorSpace=SRGBColorSpace;t.magFilter=t.minFilter=LinearFilter;t.needsUpdate=true;return t;
}
function clayNormals(texture:DataTexture):DataTexture {
    const size=96,source=texture.image.data as Uint8Array,data=new Uint8Array(size*size*4);
    const h=(x:number,y:number)=>(source[(((y+size)%size)*size+(x+size)%size)*4]??220)/255;
    for(let y=0;y<size;y++)for(let x=0;x<size;x++){const dx=(h(x-1,y)-h(x+1,y))*.9,dy=(h(x,y-1)-h(x,y+1))*.9,len=Math.hypot(dx,dy,1),i=(y*size+x)*4;data[i]=Math.round((dx/len*.5+.5)*255);data[i+1]=Math.round((dy/len*.5+.5)*255);data[i+2]=Math.round((1/len*.5+.5)*255);data[i+3]=255;}
    const t=new DataTexture(data,size,size,RGBAFormat);t.wrapS=t.wrapT=RepeatWrapping;t.magFilter=t.minFilter=LinearFilter;t.needsUpdate=true;return t;
}


