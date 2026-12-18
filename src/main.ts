import Phaser from 'phaser';
import { ExpeditionScene } from './presentation/phaser/ExpeditionScene';

new Phaser.Game({
    type: Phaser.HEADLESS, width: 520, height: 800,
    audio: { noAudio: true }, input: { keyboard: false, mouse: false, touch: false, gamepad: false },
    scale: { mode: Phaser.Scale.NONE },
    fps: { smoothStep: false },
    scene: [ExpeditionScene], banner: false, backgroundColor: '#1d2028',
});
