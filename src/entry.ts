import { YouTubePlayables } from './platform/youtube-playables';
import './lobby.css';

const query = new URLSearchParams(location.search);
if (query.has('classic') || query.has('expedition')) {
    // Keep Classic's hidden HUD sprites out of Expedition's loading path.
    if (query.has('expedition')) document.querySelector('main')?.setAttribute('hidden','');
    void import('./main');
} else {
    const host = new YouTubePlayables();
    host.firstFrameReady();
    const chooser = document.querySelector<HTMLTemplateElement>('#chooser');
    if (chooser) document.body.replaceChildren(chooser.content);
    host.onPause(() => { document.body.inert = true; });
    host.onResume(() => { document.body.inert = false; });
    host.gameReady();
}
