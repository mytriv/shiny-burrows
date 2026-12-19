import { language, languages, preference, resolveLanguage, restoreLanguage, setLanguage, type Language } from './index';
import { session } from '../platform/playablesSession';

const storageKey='expedition-language';
export async function bindLanguages(){
    const dialog=document.querySelector<HTMLDialogElement>('#languages');
    const list=dialog?.querySelector('div');
    const globe=document.querySelector<HTMLButtonElement>('#language');
    const settings=document.querySelector<HTMLButtonElement>('#chooseLanguage');
    if(!dialog || !list || !globe || !settings) return;
    const youtube=window.ytgame?.IN_PLAYABLES_ENV ? window.ytgame.system : undefined;
    const standalone=!session && !youtube;
    if(standalone){
        try { restoreLanguage(localStorage.getItem(storageKey)); } catch { /* Storage is optional. */ }
    }
    const refresh=()=>{
        const badge=globe.querySelector('span');
        if(badge) badge.textContent=language.slice(0,2).toUpperCase();
        list.querySelectorAll('button').forEach(button=>button.setAttribute('aria-pressed',String(button.lang===language)));
    };
    for(const [code,label] of Object.entries(languages)){
        const button=document.createElement('button');
        button.lang=code;
        button.textContent=label;
        button.onclick=()=>{
            setLanguage(code as Language,true);
            refresh();
            dialog.close();
            if(standalone){
                try { localStorage.setItem(storageKey,language); } catch { /* Session only. */ }
            }
            session?.checkpoint?.();
        };
        list.append(button);
    }
    globe.onclick=settings.onclick=()=>{
        refresh();
        dialog.showModal();
        list.querySelector<HTMLButtonElement>('[aria-pressed=true]')?.focus();
    };
    new MutationObserver(refresh).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
    refresh();
    if(youtube?.getLanguage){
        // A slow host must not hold up the first interactive screen.
        try {
            const locale=youtube.getLanguage().then(value=>{
                if(!preference) setLanguage(resolveLanguage(value));
            });
            await Promise.race([locale,new Promise(resolve=>setTimeout(resolve,750))]);
        } catch { /* English fallback */ }
    }
}
