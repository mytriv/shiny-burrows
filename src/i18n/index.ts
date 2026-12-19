import ui from './ui.json';
import items from './items.json';
import names from './names.json';
import guide from './guide.json';
import prompts from './prompts.json';
import steering from './steering.json';

export type Language = keyof typeof ui;
export const languages: Record<Language,string> = {
    en:'English', es:'Español', 'pt-BR':'Português (Brasil)', de:'Deutsch', fr:'Français',
    uk:'Українська', pl:'Polski', tr:'Türkçe', id:'Bahasa Indonesia', it:'Italiano',
    'zh-Hans':'简体中文', ja:'日本語', ko:'한국어'
};
export function resolveLanguage(locale?:string): Language {
    const base = locale?.toLowerCase().split(/[-_]/)[0];
    return Object.keys(languages).find((key): key is Language => key.split('-')[0] === base) ?? 'en';
}

export let language: Language = 'en';
export let preference: Language | undefined;
const phrases = new Map<string,string>();
let fragments: RegExp;
let numbers = new Intl.NumberFormat('en-US');

export function setLanguage(next:Language, manual=false) {
    if (manual) preference=next;
    if (language===next) return;
    language=next;
    numbers=new Intl.NumberFormat(next);
    phrases.clear();
    for(const group of [ui,items,names,guide,prompts,steering]) {
        group.en.forEach((source,i)=>{
            const translated=group[next][i]?.split('~');
            source.split('~').forEach((part,j)=>phrases.set(part,translated?.[j] ?? part));
        });
    }
    const lesson=(i:number,j:number)=>guide[next][i]?.split('~')[j] ?? '';
    phrases.set('Climb to the surface to leave',phrases.get('Leave at surface') ?? '');
    phrases.set('Nice find!',lesson(5,0));
    phrases.set('Each chunk is worth 1,000 at BANK. Keep digging or climb back up to unload.',lesson(6,1));
    phrases.set('. Each chunk you carry into BANK is worth 1,000.','. '+lesson(6,1));
    phrases.set('Let’s go digging!',lesson(1,0));
    phrases.set('Tap beside me for one step. Drag and hold to move or dig. Release to stop. Tap Stop dig or press Space to cancel a tap. WASD and arrows work too.',lesson(0,1)+' '+lesson(1,1));
    for (const word of ['Gold','Energy','Locked','Stars','Best','Bonus']) {
        const value=phrases.get(word) ?? word;
        phrases.set(word.toLowerCase(),value);
        phrases.set(word.toUpperCase(),value.toLocaleUpperCase(next));
    }
    // Only composite labels need token matching. Prefer the longest phrase.
    const tokens = Array.from(phrases.keys()).filter(s=>s.length<72)
        .sort((a,b)=>b.length-a.length).map(s=>s.replace(/[.*+?^$()|[\]\\]/g,'\\$&'));
    fragments=new RegExp('(^|[^a-zA-Z])('+tokens.join('|')+')(?![a-zA-Z])','g');
    if(typeof document!=='undefined'){
        document.documentElement.lang=language;
        localize(document.body);
    }
}

export function restoreLanguage(value:unknown){
    if(typeof value==='string' && Object.hasOwn(languages,value)) setLanguage(resolveLanguage(value),true);
}

// The simulation uses stable English event strings in saves and tutorial checks.
// Convert only at the UI boundary, never write translated text back into a Run.
export function t(source:string):string {
    if(language==='en' || !source.trim()) return source;
    const raw=source.trim();
    const direct=phrases.get(raw);
    if(direct) return source.replace(raw,()=>direct);
    const normalized=source
        .replace(/^Spend gold and lose \d+ stars\?$/, 'Spend gold and lose a star?')
        .replace(/ costs ([\d,]+) gold\.$/,' · $1 gold')
        .replace(/^You’ll have ([\d,]+) gold and (\d+) stars? this run\. /,'$1 gold · $2 ★. ')
        .replace(/(\d+) of 3 stars, best /,'$1 / 3 ★ · Best ');
    return normalized.replace(fragments,(_,prefix:string,key:string)=>prefix+(phrases.get(key) ?? key))
        .replace(/\b\d{1,3}(?:,\d{3})+\b/g,n=>numbers.format(Number(n.replaceAll(',',''))));
}

const sources=new WeakMap<Node,{source:string;output:string}>();
function translate(node:Node){
    const value=node.nodeValue;
    if(!value?.trim()) return;
    const last=sources.get(node);
    const source=last?.output===value ? last.source : value;
    const output=t(source);
    if(value!==output) node.nodeValue=output;
    sources.set(node,{source,output});
}
export function localize(root:Element){
    const walker=document.createTreeWalker(root,NodeFilter.SHOW_ELEMENT|NodeFilter.SHOW_TEXT,{
        acceptNode:node=>node instanceof Element && node.matches('script,style,svg,[translate=no]') ?
            NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT
    });
    do {
        const node=walker.currentNode;
        if(node instanceof Element){
            for(const attr of ['aria-label','title']){
                const label=node.getAttributeNode(attr);
                if(label) translate(label);
            }
        } else translate(node);
    } while(walker.nextNode());
}
