import { createHash } from 'node:crypto';
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';

// Run after Vite for GitHub Pages only. The normal distribution stays SDK-only.
const output = 'dist/mobile';
const hash = createHash('sha256');
const files = [];
const tags = [
    '<link rel="icon" href="./icon-192.png">',
    '<link rel="manifest" href="./manifest.webmanifest">',
    '<link rel="apple-touch-icon" href="./icon-180.png">',
    '<meta name="theme-color" content="#271420">',
    '<meta name="apple-mobile-web-app-capable" content="yes">',
    '<script>if ("serviceWorker" in navigator) navigator.serviceWorker.register("./sw.js").catch(console.warn)</script>'
].join('\n');
for (const root of ['dist', 'pwa']) {
    for (const file of readdirSync(root, {recursive:true, withFileTypes:true})) {
        if (!file.isFile()) continue;
        const path = join(file.parentPath, file.name).replaceAll('\\', '/').slice(root.length + 1);
        if (path.startsWith('mobile/') || path === 'sw.js') continue;
        let data = readFileSync(join(root, path));
        if (path.endsWith('.html')) {
            data = data.toString().replace('<script src="https://www.youtube.com/game_api/v1"></script>', tags);
            if (!data.includes(tags)) throw Error('Missing SDK tag in ' + path);
        }
        mkdirSync(dirname(join(output, path)), {recursive:true});
        writeFileSync(join(output, path), data);
        hash.update(path).update(data);
        files.push(path);
    }
}
const worker = readFileSync('pwa/sw.js', 'utf8');
const version = 'shiny-burrows-mobile-' + hash.update(worker).digest('hex').slice(0,16);
writeFileSync(join(output, 'sw.js'), 'const version = "' + version + '", files = ' + JSON.stringify(files) + ';\n' + worker);
