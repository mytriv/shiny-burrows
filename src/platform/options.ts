import type { Preferences, Volume } from './preferences';
import { soundtrack, type AudioHost } from './audio';

export function bindOptions(prefs:Preferences, host:AudioHost, save:()=>void) {
    const dialog = document.getElementById('options') as HTMLDialogElement;
    const audio = soundtrack(prefs,host);
    const refresh = () => {
        for (const input of Array.from(dialog.querySelectorAll('input'))) {
            if (input.type==='range') input.valueAsNumber = prefs.volume(input.name as Volume);
            else input.checked = prefs.get(input.name as Parameters<Preferences['get']>[0]);
        }
    };
    for (const input of Array.from(dialog.querySelectorAll('input'))) {
        if (input.parentElement) input.parentElement.hidden = host.active && input.name==='sound';
        input.oninput = () => {
            if (input.type==='range') prefs.adjust(input.name as Volume,input.valueAsNumber);
            else prefs.set(input.name as Parameters<Preferences['set']>[0],input.checked);
            audio.sync();
        };
        input.onchange = () => {
            if (input.name==='effectsVolume'||input.name==='sound') audio.play('gold');
            save();
        };
    }
    refresh();
    dialog.addEventListener('beforetoggle',refresh);
    return dialog;
}
