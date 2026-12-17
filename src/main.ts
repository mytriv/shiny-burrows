import Phaser from 'phaser';
import { LevelScene } from './presentation/phaser/LevelScene';
import './style.css';
import { loadArt } from './presentation/three/Art';

const expedition = new URLSearchParams(location.search).get('expedition');
async function selectScene() {
    if (expedition === null) return LevelScene;
    const { ExpeditionScene } = await import('./presentation/phaser/ExpeditionScene');
    if (expedition !== '3d') return ExpeditionScene;
    const { LanternGallery } = await import('./presentation/three/LanternGallery');
    return class Expedition3D extends ExpeditionScene {
        protected override gallery = new LanternGallery();
    };
}

Promise.all([expedition === '3d' ? undefined : loadArt(), selectScene()]).then(([,scene]) => new Phaser.Game({
    type: Phaser.HEADLESS, width: 520, height: 800,
    audio: { noAudio: true }, input: { keyboard: false, mouse: false, touch: false, gamepad: false },
    scale: { mode: Phaser.Scale.NONE },
    // Feed elapsed render time to the existing fixed-step accumulator; smoothing can slow gameplay on costly frames.
    fps: { smoothStep: false },
    scene: [scene], banner: false, backgroundColor: '#1d2028',
})).catch(() => {
    const loading = document.querySelector<HTMLElement>('#loading');
    if(loading){loading.hidden=false;loading.textContent='The mine could not load. Refresh to try again.';}
});
