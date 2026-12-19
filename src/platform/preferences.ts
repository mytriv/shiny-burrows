const names = ['sound','fps','tips','motion','route'] as const;
type Setting = typeof names[number];

// Standalone preferences live outside the campaign. In a Playables session
// pass display choices between the menu and game without touching local storage.
export class Preferences {
    private values = new Map<Setting, boolean>();
    constructor(private hosted: boolean) {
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
    get(name: Setting) { return this.values.get(name) === true; }
    set(name: Setting, enabled: boolean) {
        this.values.set(name, enabled);
        if (!this.hosted) {
            try { localStorage.setItem('expedition-' + name, enabled ? 'on' : 'off'); }
            catch { /* Keep the choice in memory. */ }
        }
    }
    snapshot() { return Object.fromEntries(this.values); }
    restore(data: unknown) {
        if (!data || typeof data !== 'object') return;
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

