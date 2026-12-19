import { preference, restoreLanguage } from '../i18n';
const names = ['sound','music','particles','fps','tips','motion','route'] as const;
export type Volume = 'musicVolume' | 'effectsVolume';
type Setting = typeof names[number];

// Standalone preferences live outside the campaign. In a Playables session
// pass display choices between the menu and game without touching local storage.
export class Preferences {
    private values = new Map<Setting, boolean>();
    private volumes = {musicVolume: 45, effectsVolume: 75};
    volume(name:Volume) { return this.volumes[name]; }
    adjust(name:Volume, value:number) {
        if (!Number.isFinite(value)) return;
        this.volumes[name] = Math.max(0,Math.min(100,Math.round(value)));
        if (!this.hosted) {
            try { localStorage.setItem('expedition-'+name,String(this.volumes[name])); }
            catch { /* Storage can be blocked. */ }
        }
    }
    constructor(private hosted: boolean) {
        if (!hosted) for (const key of ['musicVolume','effectsVolume'] as const) {
            try {
                const value = localStorage.getItem('expedition-'+key);
                if (value !== null && Number(value)>=0 && Number(value)<=100) this.volumes[key] = Number(value);
            } catch { /* Use defaults. */ }
        }
        const params = new URLSearchParams(location.search);
        for (const name of names) {
            let value = params.get('pref-' + name);
            if (!hosted) {
                try { value = localStorage.getItem('expedition-' + name) ?? value; }
                catch { /* Storage may be blocked in a frame. */ }
            }
            this.values.set(name, value === null ? name !== 'route' && (name !== 'motion' || !matchMedia('(prefers-reduced-motion: reduce)').matches) : value !== 'off');
        }
    }
    get(name: Setting) { return !(name==='fps' && import.meta.env.MODE==='crazygames') && this.values.get(name) === true; }
    set(name: Setting, enabled: boolean) {
        this.values.set(name, enabled);
        if (!this.hosted) {
            try { localStorage.setItem('expedition-' + name, enabled ? 'on' : 'off'); }
            catch { /* Keep the choice in memory. */ }
        }
    }
    snapshot() { return {...Object.fromEntries(this.values), ...this.volumes, ...(import.meta.env.MODE==='crazygames' && preference ? {language: preference} : {})}; }
    restore(data: unknown) {
        if (!data || typeof data !== 'object') return;
        if(import.meta.env.MODE==='crazygames') restoreLanguage(Reflect.get(data,'language'));
        for (const key of ['musicVolume','effectsVolume'] as const) {
            const v = Reflect.get(data,key);
            if (typeof v==='number') this.adjust(key,v);
        }
        for (const name of names) {
            const value = Reflect.get(data, name);
            if (typeof value === 'boolean') this.values.set(name, value);
        }
    }
    route(path: string) {
        if (!this.hosted) return path;
        const url = new URL(path, location.href);
        for (const name of names) url.searchParams.set('pref-' + name, this.get(name) ? 'on' : 'off');
        return url.href;
    }
}

