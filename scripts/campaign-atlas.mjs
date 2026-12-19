import {readFileSync,writeFileSync} from 'node:fs';
const mines=JSON.parse(readFileSync('src/content/expedition.json'));
const palette={
 'Soil':'#9d573c','Rock':'#663e39','Dense rock':'#462e35','Bedrock':'#201921','Blast wall':'#a48c96',
 'Tunnel':'#342638','Ladder':'#ebaf76','Bank':'#92d368','Gold':'#ffce42','Gem':'#ef9bff',
 'Lava':'#ff5135','Ice':'#98deff','Gas':'#beee7e','Cache':'#74e6ce','Pandora':'#f277a3','Totem':'#fff3aa','Miner':'#65a5ff','Start':'#ffffff'
};
function kind(t){
 if(t<=0)return 'Tunnel';
 if(t===4||t===6||t===23)return 'Ladder';
 if(t===24)return 'Gas';
 if(t===12)return 'Bank';
 if(t<30)return 'Tunnel';
 if(t===30)return 'Soil';
 if(t<=38)return 'Gold';
 if(t<=40)return 'Gem';
 if(t>=63)return 'Blast wall';
 return ({41:'Rock',42:'Dense rock',43:'Dense rock',44:'Bedrock',48:'Pandora',49:'Totem',50:'Cache',51:'Lava',54:'Ice',56:'Blast wall'})[t]??'Dense rock';
}
const cards=mines.map(m=>{
 const paths={},icons=[];
 for(let p=m.w*3;p<m.base.length;p++){
    const t=m.front[p]===-1?m.base[p]:m.front[p];
    const x=p%m.w*10,y=(Math.floor(p/m.w)-3)*10;
    const label=m.start===p?'Start':m.rescue.includes(p)?'Miner':kind(t);
    if(['Gold','Gem','Miner','Totem','Start','Cache','Pandora'].includes(label)){
        const n=label==='Gold'?[1,2,3,5,6,8,15,6][t-31]:label[0];
        icons.push('<g transform="translate('+x+' '+y+')"><rect width="10" height="10" rx="3" fill="'+palette[label]+'"/><text x="5" y="7.5">'+n+'</text></g>');
    }else paths[label]=(paths[label]||'')+'M'+x+' '+y+'h10v10h-10z';
 }
 const svg='<svg viewBox="0 0 '+m.w*10+' '+(m.h-3)*10+'">'+Object.entries(paths).map(([k,d])=>'<path fill="'+palette[k]+'" d="'+d+'"/>').join('')+icons.join('')+'</svg>';
 return '<article><small>'+m.zone+' · '+m.w+' × '+m.h+'</small><h2>'+m.title+'</h2>'+svg+'<p>★ '+m.goals.milestones.map(n=>n/1000+'k').join(' / ')+' · '+m.energy+' stamina</p></article>';
});
writeFileSync('docs/campaign-atlas.html',`<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Shiny Burrows · Mine atlas</title>
<style>body{background:#1b141d;color:#ffe8ba;font:16px system-ui;margin:4vw}main{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(310px,100%),1fr));gap:20px}article{background:#38252b;padding:18px;border-radius:20px;break-inside:avoid}h2{font-size:20px;margin:6px 0 16px}small,p{color:#e8c19d}svg{display:block;width:100%;max-height:70vh}path{stroke:#271c25;stroke-width:.4}text{font:700 7px system-ui;text-anchor:middle}span{display:inline-block;margin:4px 12px 4px 0}i{display:inline-block;border-radius:3px;width:13px;height:13px;margin-right:5px}header{margin-bottom:20px}</style>
<h1>Shiny Burrows · 31 mines</h1><p>All terrain revealed. Numbers in gold deposits show the initial reserve. Each card lists the three star thresholds and starting stamina.</p>
<header>${Object.entries(palette).map(([k,v])=>'<span><i style="background:'+v+'"></i>'+k+'</span>').join('')}</header>
<main>${cards.join('')}</main>`);
