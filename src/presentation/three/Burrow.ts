import { CanvasTexture, Group, LinearFilter, Mesh, MeshBasicMaterial, PlaneGeometry, SRGBColorSpace } from 'three';
import type { GameState } from '../../core/model';
import { visible } from './visibility';
import { depositTier, goldHintAt } from '../../core/deposits';
import { images, items, position } from './Art';

const CELL = 112, SIDE = 4;
type Brush = CanvasRenderingContext2D;
type Patch = { x: number; y: number; ctx: Brush; mesh: Mesh<PlaneGeometry, MeshBasicMaterial>; signature: string };
// Bake each material once. Opposite edges wrap through a feathered overlap
// instead of repeating reflected rocks at every patch boundary.
const materials: HTMLCanvasElement[] = [];
function sheet(quadrant: number) {
    const cached = materials[quadrant];
    if (cached) return cached;
    const size = CELL*SIDE, bleed = 90;
    const canvas = document.createElement('canvas');
    const span = size+bleed;
    canvas.width = canvas.height = span;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Cannot create material');
    const ledge = quadrant===2;
    ctx.drawImage(images.earth,3+quadrant%2*627,3+(quadrant>>1)*627,620,620,0,0,span,ledge ? 660 : span);
    // Blend the excess strips back over the opposite edges, including corners.
    for(let i=0;i<bleed;i++){
        ctx.globalAlpha=1-i/bleed;
        ctx.drawImage(canvas,size+i,0,1,span,i,0,1,span);
    }
    if (ledge) {
        ctx.globalAlpha=1;
        const fade=ctx.createLinearGradient(0,0,0,CELL);
        fade.addColorStop(0,'white');fade.addColorStop(.28,'#ffffffdd');fade.addColorStop(.74,'transparent');
        ctx.globalCompositeOperation='destination-in';
        ctx.fillStyle=fade;ctx.fillRect(0,0,size,size);
    } else {
        for(let i=0;i<bleed;i++){
            ctx.globalAlpha=1-i/bleed;
            ctx.drawImage(canvas,0,size+i,size,1,0,i,size,1);
        }
    }
    materials[quadrant]=canvas;
    return canvas;
}
function material(ctx:Brush,x:number,y:number,quadrant:number) {
    ctx.drawImage(sheet(quadrant),x%SIDE*CELL,quadrant===2?0:y%SIDE*CELL,CELL,CELL,0,0,CELL,CELL);
}

function shade(ctx: Brush, color: string, x: number, y: number, dx: number, dy: number) {
    const gradient = ctx.createLinearGradient(x, y, x + dx, y + dy);
    gradient.addColorStop(0, color);
    gradient.addColorStop(1, color.slice(0, 7) + '00');
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, CELL, CELL);
}
function fracture(ctx: Brush, amount: number) {
    const path = new Path2D('M8 3L29 32L43 34L56 54L39 66L41 77L20 110M56 54L78 45L85 30L101 26M56 54L67 69L64 78L88 102');
    ctx.lineJoin = 'round';
    ctx.strokeStyle = '#ffbd6d';
    ctx.lineWidth = 2 + amount * 7;
    ctx.stroke(path);
    ctx.strokeStyle = '#471d18';
    ctx.lineWidth -= 2;
    ctx.stroke(path);
}
function paint(ctx: Brush, s: GameState, x: number, y: number) {
    const w = s.level.width, i = y * w + x, t = s.tiles[i];
    if (x >= w) return;
    if (!t || !visible(s,x,y)) {
        material(ctx,x,y,0);
        ctx.fillStyle = '#210f1ede';
        ctx.fillRect(0,0,CELL,CELL);
        return;
    }
    const open = (a: number, b: number) => a >= 0 && a < w && s.tiles[b*w+a]?.kind === 'empty' && visible(s,a,b);
    const top = open(x,y-1), bottom = open(x,y+1), left = open(x-1,y), right = open(x+1,y);
    const sky = s.level.surfaceArt && y <= 2;

    material(ctx,x,y,1);
    if (t.kind === 'empty') {
        // Round the recessed inside corners even where the surrounding soil is continuous.
        const corners = [!top&&!left?30:0,!top&&!right?27:0,!bottom&&!right?21:0,!bottom&&!left?23:0];
        if (corners.some(Boolean)) {
            ctx.save();
            ctx.beginPath();ctx.rect(0,0,CELL,CELL);
            ctx.roundRect(0,0,CELL,CELL,corners);
            ctx.clip('evenodd');
            material(ctx,x,y,0);
            shade(ctx,'#541914a8',0,0,0,95);
            ctx.restore();
            ctx.beginPath();ctx.roundRect(0,0,CELL,CELL,corners);ctx.clip();
        }
        // Shade by distance to the walls, including diagonal corners at a shaft lip.
        // Match the falloff on both sides of each shared edge.
        boundary(ctx,x,y,open,'#20090997',43);
        return;
    }
    const kind = t.oreStratum ?? t.kind;
    const stone = !sky && ['stone','hard','gravel','bedrock'].includes(kind);
    // Each exposed corner rounds independently. Internal edges share the same texture.
    ctx.beginPath();
    ctx.roundRect(0,0,CELL,CELL,[top&&left?23:0,top&&right?22:0,bottom&&right?26:0,bottom&&left?24:0]);
    ctx.clip();
    material(ctx,x,y,stone ? 3 : 0);
    if(top && !stone) material(ctx,x,y,2);
    const tint = sky ? '#81300e22' : kind === 'bedrock' ? '#26132788' : kind === 'hard' ? '#43338755' :
        kind === 'gravel' ? '#db735340' : kind === 'compacted' ? '#7d1b165a' : kind === 'fragile' ? '#ffb73355' : '';
    if (tint) { ctx.fillStyle=tint;ctx.fillRect(0,0,CELL,CELL); }
    if (bottom) shade(ctx,'#471322af',0,CELL,0,-29);

    if (left) shade(ctx,'#521d178a',0,0,16,0);
    if (right) shade(ctx,'#461519a8',CELL,0,-22,0);
    if (top) shade(ctx,stone?'#ffcfa9ac':'#ffdf7190',0,0,0,12);
    if (t.kind === 'ore_soil') {
        const size = { small:75, medium:85, rich:97, rare:108 }[depositTier(t.lootValue ?? 0)];
        const pocket = ctx.createRadialGradient(56,69,10,56,69,55);
        pocket.addColorStop(0,'#481520');pocket.addColorStop(.58,'#6b2419d9');pocket.addColorStop(1,'#75201a00');
        ctx.fillStyle = pocket;ctx.fillRect(0,0,CELL,CELL);
        ctx.drawImage(images.items,...items.ore,56-size/2,67-size*.36,size,size*.72);
    } else if (goldHintAt(s,i)) {
        ctx.drawImage(images.items,...items.ore,66,72,23,17);
    }
    const damage = 1 - (t.currentIntegrity ?? 1) / (t.maxIntegrity ?? 1);
    if (damage || t.kind === 'fragile') fracture(ctx,Math.max(damage,.25));
}

// Two adjacent open cells must agree about the light at their shared corners.
// A diagonal wall casts the same shadow as a straight wall at the join.
function boundary(ctx:Brush,x:number,y:number,inside:(x:number,y:number)=>boolean,color:string,r:number) {
    const left=inside(x-1,y),right=inside(x+1,y),up=inside(x,y-1),down=inside(x,y+1);
    if(!left)shade(ctx,color,0,0,r,0);
    if(!right)shade(ctx,color,CELL,0,-r,0);
    if(!up)shade(ctx,color,0,0,0,r);
    if(!down)shade(ctx,color,0,CELL,0,-r);
    const corner=(cx:number,cy:number)=>{
        const grad=ctx.createRadialGradient(cx,cy,0,cx,cy,r);
        grad.addColorStop(0,color);
        grad.addColorStop(1,color.slice(0,7)+'00');
        ctx.fillStyle=grad;
        ctx.fillRect(0,0,CELL,CELL);
    };
    if(left&&up&&!inside(x-1,y-1))corner(0,0);
    if(right&&up&&!inside(x+1,y-1))corner(CELL,0);
    if(left&&down&&!inside(x-1,y+1))corner(0,CELL);
    if(right&&down&&!inside(x+1,y+1))corner(CELL,CELL);
}

/** Only re-bake patches whose material, damage or adjacent air has changed. */
export class Burrow {
    readonly root = new Group();
    private patches: Patch[] = [];
    private last?: GameState;
    private plane = new PlaneGeometry(1,1);
    rebuilds = 0;
    reset(s: GameState) {
        this.clear();
        for (let y=0;y<s.level.height+(s.level.surfaceArt?2:0);y+=SIDE) for(let x=0;x<s.level.width;x+=SIDE) {
            const canvas = document.createElement('canvas');
            canvas.width = canvas.height = CELL * SIDE;
            const ctx = canvas.getContext('2d');
            if (!ctx) throw new Error('Cannot create terrain texture');
            const map = new CanvasTexture(canvas);
            map.colorSpace = SRGBColorSpace;
            map.minFilter = LinearFilter;
            map.generateMipmaps = false;
            const mesh = new Mesh(this.plane,new MeshBasicMaterial({map}));
            position(mesh,(x+SIDE/2)*32,(y+SIDE/2)*32,0,SIDE*32,SIDE*32);
            this.patches.push({ x,y,ctx,mesh,signature:'' });
            this.root.add(mesh);
        }
        this.sync(s);
    }
    sync(s: GameState) {
        if (this.last?.tiles === s.tiles && this.last.discovered === s.discovered && this.patches[0]?.signature) return;
        this.last = s;
        const codes = s.tiles.map((t,i)=> {
            if (!visible(s,i%s.level.width,Math.floor(i/s.level.width))) return '?';
            return t.kind + (t.currentIntegrity ?? '') + (goldHintAt(s,i) ? '*' : '');
        });
        for (const patch of this.patches) {
            const { x, y, ctx, mesh } = patch;
            let key = '';
            for(let j=y-1;j<=y+SIDE;j++)for(let i=x-1;i<=x+SIDE;i++)key += (codes[j*s.level.width+i] ?? '') + ',';
            if(key === patch.signature) continue;
            patch.signature = key;
            for(let j=0;j<SIDE;j++)for(let i=0;i<SIDE;i++){
                ctx.save();ctx.translate(i*CELL,j*CELL);
                paint(ctx,s,x+i,y+j);
                ctx.restore();
                ctx.save();ctx.translate(i*CELL,j*CELL);
                if(visible(s,x+i,y+j))boundary(ctx,x+i,y+j,(a,b)=>visible(s,a,b),'#301624ec',34);
                ctx.restore();
            }
            if(mesh.material.map) mesh.material.map.needsUpdate = true;
            this.rebuilds++;
        }
    }
    private clear() {
        for(const {mesh} of this.patches){mesh.material.map?.dispose();mesh.material.dispose();}
        this.patches=[];this.root.clear();this.rebuilds=0;
    }
    dispose(){this.clear();this.plane.dispose();}
}
