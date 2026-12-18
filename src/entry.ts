import './lobby.css';
const query = new URLSearchParams(location.search);
const start = query.has('expedition') ? import('./main') : import('./menu.js');
void start.catch(() => {
    const loading = document.getElementById('loading');
    if (loading) loading.textContent = 'Could not open the mine. Check WebGL support and reload.';
});
