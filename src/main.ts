import Phaser from 'phaser';
import { ExpeditionScene } from './presentation/phaser/ExpeditionScene';

import { session } from './platform/playablesSession';

// Phaser 3.90 normally registers document visibility, blur and focus on start.
// In the Playables build the SDK alone controls the headless loop.
class PlayablesGame extends Phaser.Game {
    protected override start() {
        // Phaser attaches a 520px placeholder even in HEADLESS mode. The menu
        // stays mounted on YouTube, so remove it before mobile viewport layout.
        this.canvas.remove();
        Object.assign(this, { isRunning: true });
        this.config.postBoot(this);
        this.loop.start(this.headlessStep.bind(this));
    }
}
const Game = session ? PlayablesGame : Phaser.Game;
new Game({
    type: Phaser.HEADLESS, width: 520, height: 800,
    ...(session && { plugins: { default: [] } }),
    audio: { noAudio: true }, input: { keyboard: false, mouse: false, touch: false, gamepad: false },
    scale: { mode: Phaser.Scale.NONE },
    fps: { smoothStep: false },
    scene: [ExpeditionScene], banner: false, backgroundColor: '#1d2028',
});
