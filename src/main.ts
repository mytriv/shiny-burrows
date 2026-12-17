import Phaser from 'phaser';
import { LevelScene } from './presentation/phaser/LevelScene';
import './style.css';
import { loadArt } from './presentation/three/Art';

const expedition = new URLSearchParams(location.search).has('expedition');

Promise.all([loadArt(), expedition ? import('./presentation/phaser/ExpeditionScene').then(v=>v.ExpeditionScene) : LevelScene]).then(([,scene]) => new Phaser.Game({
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
