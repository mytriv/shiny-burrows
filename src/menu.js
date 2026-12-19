import { mineBackdrop } from './presentation/three/MineBackdrop';
import { YouTubePlayables } from './platform/youtube-playables';
import { Preferences } from './platform/preferences';
import { session } from './platform/playablesSession';
const host = session?.host ?? new YouTubePlayables();
if (!session) host.firstFrameReady();
const letters = { S: 'M27 5 C12 -3 -2 9 10 16 L22 21 C36 29 18 42 4 34', H: 'M5 3V37 M27 3V37 M6 20H26', I: 'M16 3V37', N: 'M4 37V3L28 37V3', Y: 'M3 3L16 21L29 3 M16 21V37', B: 'M5 37V3H16C31 3 29 19 17 19H6 M16 19C34 19 32 37 17 37H5', U: 'M4 3V24C4 42 28 42 28 24V3', R: 'M5 37V3H16C33 3 31 22 17 22H6M16 23L29 37', O: 'M16 3C-2 3 -2 37 16 37S34 3 16 3', W: 'M1 3L7 37L16 18L25 37L31 3' };
function word(str, y, scale, col) {
    const glyphs = [...str].map((l, i) => { const d = i - (str.length - 1) / 2; return '<path transform="translate(' + d * 43 + ' ' + (1.13 * d * d) + ') rotate(' + d * 4 + ') translate(-16 0)" d="' + letters[l] + '"/>'; }).join('');
    return '<g transform="translate(190 ' + y + ') scale(' + scale + ')">' + [[26, 6, '#48212a'], [25, 0, '#48212a'], [18, 4, '#af4b28'], [15, 0, col], [10, -1, col === '#ffbf26' ? '#ffdb49' : '#fff9d8']].map(([w, t, c]) => '<g transform="translate(0 ' + t + ')" stroke="' + c + '" stroke-width="' + w + '">' + glyphs + '</g>').join('') + '</g>';
}
document.getElementById('logo').innerHTML = '<svg viewBox="0 0 380 205" fill="none" stroke-linecap="round" stroke-linejoin="round">' + word('SHINY', 20, 1.37, '#ffbf26') + word('BURROWS', 107, 1.17, '#ffda88') + '<path fill="#fff9cd" d="M34 38Q35 53 46 54Q35 55 34 70Q32 55 21 54Q32 53 34 38 M346 13Q347 28 359 29Q347 31 346 46Q344 31 333 29Q344 28 346 13"/></svg>';
const play = document.getElementById('play');
const menu = document.getElementById('menu');
const prefs = session?.prefs ?? new Preferences(host.active);
const options = document.getElementById('options');
document.getElementById('settings').onclick = () => options.showModal();
for (const input of options.querySelectorAll('input')) {
    if (input.name === 'sound' && host.active) {
        input.parentElement.hidden = true;
        continue;
    }
    input.checked = prefs.get(input.name);
    input.onchange = () => { prefs.set(input.name, input.checked); session?.checkpoint?.(); };
}
function enableModePicker() {
    const mode = document.getElementById('mode');
    const triangle = play.innerHTML;
    let locked = false;
    function select() {
        locked = !locked;
        play.disabled = locked;
        play.innerHTML = locked ? '<svg width="26" height="32" viewBox="0 0 26 32"><rect x="2" y="13" width="22" height="18" rx="4" fill="currentColor"/><path d="M6 14V9a7 7 0 0 1 14 0v5" fill="none" stroke="currentColor" stroke-width="4"/></svg> Locked' : triangle;
        mode.innerHTML = locked ? 'Burrows<small>In development</small>' : 'Expedition';
    }
    for (const button of document.querySelectorAll('#switch button'))
        button.onclick = select;
    document.addEventListener('keydown', e => {
        if (e.repeat || document.body.inert || options.open) return;
        if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') select();
    });
}

if (session) {
    document.getElementById('switch').remove();
    menu.classList.add('single-mode');
    if (window.parent !== window) fitEmbeddedMenu();
} else enableModePicker();

play.onclick = () => {
    if (play.disabled || session?.paused || menu.hidden) return;
    if (session) session.enter?.();
    else location.assign(prefs.route('?expedition'));
};
document.addEventListener('keydown', e => {
    if (menu.hidden || session?.paused || e.repeat || document.body.inert || options.open)
        return;
    if (e.key === 'Enter' && document.activeElement === document.body)
        play.click();
});
const pause = mineBackdrop(menu, () => prefs.get('motion'));
function suspend(value) { document.body.inert = value; options.inert = value; pause(value); }
if (session) {
    pause(true);
    session.suspendMenu = suspend;
    session.showMenu = visible => {
        menu.hidden = !visible;
        options.inert = !visible;
        pause(!visible);
        if (visible) {
            for (const input of options.querySelectorAll('input')) input.checked = prefs.get(input.name);
            document.getElementById('loading').hidden = true;
        }
    };
} else {
    host.onPause(() => suspend(true));
    host.onResume(() => suspend(false));
    if (!host.active)
        document.addEventListener('visibilitychange', () => suspend(document.hidden));
    menu.hidden = false;
    pause(false);
    document.getElementById('loading').hidden = true;
    host.gameReady();
}

// An embedded portrait frame can extend below its host's viewport. Keep Play
// reachable without scrolling the parent. Measure a separate fixed element
// so changing the menu's height cannot feed back into its own measurement.
function fitEmbeddedMenu() {
    // Each half has a changing intersection ratio even when scrolling leaves
    // the total number of visible pixels unchanged.
    const visible = new Map();
    const observer = new IntersectionObserver(entries => {
        for (const {target, intersectionRect: rect} of entries) {
            if (rect.height) visible.set(target, rect);
            else visible.delete(target);
        }
        const rects = [...visible.values()];
        const top = Math.min(...rects.map(rect => rect.top));
        const height = Math.max(...rects.map(rect => rect.bottom)) - top;
        if (height < 240) return;
        const clipped = height < innerHeight - 1;
        menu.style.top = clipped ? top + 'px' : '';
        menu.style.height = clipped ? height + 'px' : '';
    }, {threshold: Array.from({length:101}, (_, i) => i / 100)});
    for (const top of ['0', '50%']) {
        const probe = document.createElement('div');
        probe.style.cssText = 'position:fixed;left:0;width:100%;height:50%;pointer-events:none';
        probe.style.top = top;
        probe.setAttribute('aria-hidden', 'true');
        document.body.append(probe);
        observer.observe(probe);
    }
}
