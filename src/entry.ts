import { bindLanguages } from './i18n/picker';
import { t } from './i18n';
import './lobby.css';
import { session } from './platform/playablesSession';
if (session) {
    const report = () => session?.host.reportError();
    window.addEventListener('error', report);
    window.addEventListener('unhandledrejection', report);
    session.start();
}
const query = new URLSearchParams(location.search);
const start = bindLanguages().then(() => session ? import('./menu.js').then(() => import('./main')) : query.has('expedition') ? import('./main') : import('./menu.js'));
void start.catch(() => {
    session?.host.reportError();
    const loading = document.getElementById('loading');
    if (loading) loading.textContent = t('Could not open the mine. Check WebGL support and reload.');
});
