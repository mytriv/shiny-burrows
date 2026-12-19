import { describe, expect, it } from 'vitest';
import { lessons } from '../../src/core/expeditionGuide';
import { mines } from '../../src/core/expedition';
import { languages, resolveLanguage, setLanguage, t, type Language } from '../../src/i18n';
import ui from '../../src/i18n/ui.json';
import names from '../../src/i18n/names.json';
import guide from '../../src/i18n/guide.json';
import items from '../../src/i18n/items.json';
import prompts from '../../src/i18n/prompts.json';
import steering from '../../src/i18n/steering.json';

describe('Expedition languages',()=>{
    it('matches host language tags and falls back to English',()=>{
        expect(['es-419','pt_BR','pt','zh-CN','zh-Hans-SG','uk-UA','id-ID','de-AT','xx',''].map(resolveLanguage))
            .toEqual(['es','pt-BR','pt-BR','zh-Hans','zh-Hans','uk','id','de','en','en']);
        expect(resolveLanguage()).toBe('en');
    });
    it('tracks all game content in the English source',()=>{
        expect(Object.values(lessons).map(row=>row.join('~'))).toEqual(guide.en);
        const playable=mines.filter(m=>m.menu);
        expect([...new Set(playable.map(m=>m.zone)),...playable.map(m=>m.title.replace(/^(?:\d+\. |Bonus \d+ · )/,''))]).toEqual(names.en);
        expect(Array.from(new Set(playable.flatMap(m=>m.shop.map(v=>v.item))))).toEqual(items.en.slice(0,8));
    });
    for(const code of Object.keys(languages) as Language[]) it(code+' covers every label and lesson',()=>{
        setLanguage(code);
        for(const group of [ui,names,guide,items,prompts,steering]){
            expect(group[code]).toHaveLength(group.en.length);
            group.en.forEach((source,i)=>{
                const translated=group[code][i]?.split('~');
                expect(translated?.every(s=>s.trim() && !s.includes('�'))).toBe(true);
                expect(source.split('~').map(t)).toEqual(translated);
            });
        }
        expect(t('1. Acorn Hollow')).toBe('1. '+names[code][6]);
        expect(t('▶ Play')).toBe('▶ '+ui[code][1]);
        expect(t('Gold · 2/15')).toBe(ui[code][23]+' · 2/15');
        if(code!=='en') expect(t('You’ll have 4,000 gold and 1 star this run. Your best stays safe.')).not.toMatch(/have|this run|best stays/);
    });
});
