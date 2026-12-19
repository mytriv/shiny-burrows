// Playables uses Phaser's headless game, scene lifecycle and core scene plugins.
// Three.js draws the world and Expedition handles input and audio directly.
import Game from 'phaser/src/core/Game.js';
import Scene from 'phaser/src/scene/Scene.js';
import constants from 'phaser/src/const.js';
import scaleModes from 'phaser/src/scale/const/SCALE_MODE_CONST.js';
import 'phaser/src/events/EventEmitter.js';
import 'phaser/src/cameras/2d/CameraManager.js';
import 'phaser/src/gameobjects/GameObjectCreator.js';
import 'phaser/src/gameobjects/GameObjectFactory.js';
import 'phaser/src/gameobjects/DisplayList.js';
import 'phaser/src/gameobjects/UpdateList.js';
import 'phaser/src/scene/ScenePlugin.js';

export default { Game, Scene, HEADLESS: constants.HEADLESS, Scale: scaleModes };
