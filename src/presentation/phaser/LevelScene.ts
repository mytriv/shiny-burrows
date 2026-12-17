import Phaser from 'phaser';
import { GameController } from '../../app/GameController';
import { BrowserInput } from '../../app/BrowserInput';
import { GameAudio } from '../../app/GameAudio';
import { firstBurrow, adventureLevels } from '../../content/levels/first-burrow';
import { boundCamera, cameraConfig, followCamera } from '../../app/camera';
import type { Vec2 } from '../../core/model';
import type { WorldRenderer } from '../WorldRenderer';
import { ThreeWorld } from '../three/ThreeWorld';
import { Hud } from '../Hud';
import { playerPose } from '../../app/playerPose';
import { YouTubePlayables } from '../../platform/youtube-playables';
import { readSession, serializeSession } from '../../platform/save';

/** Phaser lifecycle/timing only. DOM handles input/UI; Three owns the sole visible canvas. */
export class LevelScene extends Phaser.Scene {
    private controller = new GameController(firstBurrow, adventureLevels);
    private controls: BrowserInput | undefined;
    private world: WorldRenderer | undefined;
    private audio: GameAudio | undefined;
    private hud = new Hud();
    private host = new YouTubePlayables();
    private cameraPosition: Vec2 = { x: 0, y: 0 };
    private cameraSettings = cameraConfig(520, 500, 512, 864);
    private reduced = false;
    private travelFacing = 1;
    private userPaused = false;
    private hostPaused = false;
    private hostReady = false;
    private hostStartupStarted = false;
    private hostResumeUserPaused = false;
    private menuOpen = false;

    private cloudWritesAllowed = false;
    private saveTimer: number | undefined;
    private saveQueue: Promise<void> = Promise.resolve();
    private hostUnsubscribers: Array<() => void> = [];
    private alive = true;
    private deathPresented = false;
    private main: HTMLElement | null = null;

    create(): void {
        this.alive = true;
        this.game.canvas.remove();
        const parent = document.querySelector<HTMLElement>('#game');
        if (!parent) throw new Error('Missing game container');
        this.main = parent.closest('main');
        const loading = document.querySelector<HTMLElement>('#loading');
        if (this.main) this.main.dataset.screen = 'playing';
        if (this.host.active) {
            document.documentElement.classList.add('playables');
            if (loading) loading.hidden = false;
            if (this.main) this.main.inert = true;
        } else {
            this.hostReady = true;
            if (loading) loading.hidden = true;
        }

        this.reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        try { this.world = new ThreeWorld(parent, this.reduced); }
        catch (error) {
            parent.textContent = 'This game needs WebGL 2. Enable hardware acceleration or use a WebGL 2 browser.';
            this.host.reportError();
            throw error;
        }
        this.audio = new GameAudio();
        this.audio.setHostAllowed(this.host.audioEnabled);

        const layout = () => {
            const rect = parent.getBoundingClientRect(), level = this.controller.level;
            this.world?.resize(Math.floor(rect.width), Math.floor(rect.height));
            this.cameraSettings = cameraConfig(rect.width, rect.height, level.width * 32, level.height * 32, !!level.surfaceArt);
            this.cameraPosition = boundCamera(this.cameraPosition, this.cameraSettings);
        };
        const observer = new ResizeObserver(layout);
        observer.observe(parent);
        layout();
        const reset = () => {
            const deathDialog = document.querySelector<HTMLDialogElement>('#death-result');
            if (deathDialog?.open) deathDialog.close();
            this.deathPresented = false;
            this.world?.reset(this.controller.state);
            this.controls?.clear();
            this.controls?.resetEquipment();
            this.hud.reset();
            this.travelFacing = 1;
            this.cameraPosition = { x: 0, y: 0 };
            layout();
        };
        const retry = () => { this.controller.restart(); this.startGame(false); reset(); this.requestCloudSave(); };
        this.controls = new BrowserInput(
            () => this.pauseFromInput(),
            retry,
            this.host.active,
            () => this.startGame(true),
        );
        this.controls.setEnabled(!this.host.active);
        reset();
        const upgrade = () => {
            const tier = this.controller.campaign?.pickaxeTier;
            this.controller.buyUpgrade();
            if (this.controller.campaign?.pickaxeTier !== tier) {
                this.world?.upgrade();
                this.audio?.upgrade();
                this.requestCloudSave();
            }
        };
        const next = () => { this.controller.continue(); reset(); this.requestCloudSave(); };
        const fresh = () => { this.controller.newAdventure(); reset(); this.requestCloudSave(); };
        const lifetime = new AbortController(), options = { signal: lifetime.signal };
        const dialog = document.querySelector<HTMLDialogElement>('#settings');
        let resumeAfterSettings = false;
        const finishSettings = () => {
            this.controls?.clear();
            if (resumeAfterSettings) {
                this.userPaused = false;
                this.controller.pause(false);
            }
            resumeAfterSettings = false;
        };
        const closeSettings = () => {
            if (dialog?.open) dialog.close();
            finishSettings();
        };
        const openSettings = () => {
            if (this.menuOpen) this.startGame(false);
            resumeAfterSettings = !this.controller.paused && !this.userPaused;
            this.userPaused = true;
            this.controls?.clear();
            this.controller.pause(true);
            dialog?.showModal();
        };
        document.querySelector('#settings-button')?.addEventListener('click', () => openSettings(), options);
        document.querySelector('#menu-play')?.addEventListener('click', () => this.startGame(false), options);
        document.querySelector<HTMLInputElement>('#large-controls')?.addEventListener('change', event => {
            this.main?.classList.toggle('large-controls', (event.currentTarget as HTMLInputElement).checked);
        }, options);
        dialog?.addEventListener('close', finishSettings, options);
        document.querySelector('#close-settings')?.addEventListener('click', closeSettings, options);
        // Let the browser perform the native dialog Escape dismissal. YouTube
        // certification specifically forbids preventing Escape's default action.
        window.addEventListener('keydown', event => {
            if (dialog?.open) event.stopImmediatePropagation();
        }, { ...options, capture: true });
        document.querySelector('#upgrade')?.addEventListener('click', upgrade, options);
        document.querySelector('#next')?.addEventListener('click', next, options);
        document.querySelector('#new-adventure')?.addEventListener('click', fresh, options);
        document.querySelector('#death-retry')?.addEventListener('click', retry, options);

        // A mode switch reloads Phaser. Keep the standalone run for the return trip.
        const returnKey = 'shiny-classic-return';
        const switchMode = async (target: string) => {
            const campaign = this.controller.campaign;
            if (this.host.active) await this.flushCloudSave();
            else if (campaign) {
                try { sessionStorage.setItem(returnKey, serializeSession(campaign, this.controller.state)); }
                catch { this.showPlatformNotice('Classic progress could not be stored for the return trip.'); }
            }
            location.assign(target);
        };
        document.querySelector('#expedition')?.addEventListener('click', () => void switchMode('?expedition'), options);
        document.querySelector('#choose-mode')?.addEventListener('click', () => void switchMode('./'), options);
        if (!this.host.active) {
            try {
                const raw = sessionStorage.getItem(returnKey);
                if (raw) {
                    const saved = readSession(raw, adventureLevels);
                    if (saved.session) {
                        this.controller.restore(saved.session.campaign, saved.session.state);
                        reset();
                        this.controller.pause(false);
                        this.pauseFromInput();
                    }
                    sessionStorage.removeItem(returnKey);
                }
            } catch { /* Storage is optional for standalone play. */ }
        }
        const localBlur = () => {
            this.controls?.clear();
            this.userPaused = true;
            this.controller.pause(true);
            void this.flushCloudSave();
        };
        if (!this.host.active) {
            window.addEventListener('blur', localBlur, options);
            document.addEventListener('visibilitychange', () => { if (document.hidden) localBlur(); }, options);
        }
        // WebGL loss pauses authoritative time rather than silently advancing unseen gameplay.
        this.world.canvas.addEventListener('webglcontextlost', event => {
            event.preventDefault();
            localBlur();
            if (this.host.active) {
                this.controls?.setEnabled(false);
                if (this.main) this.main.inert = true;
            }
        }, options);

        if (this.host.active) this.subscribeHost(lifetime.signal);
        this.events.once('shutdown', () => {
            this.alive = false;
            lifetime.abort();
            observer.disconnect();
            this.hostUnsubscribers.splice(0).forEach(unsubscribe => unsubscribe());
            if (this.saveTimer !== undefined) window.clearTimeout(this.saveTimer);
            this.controls?.destroy();
            this.audio?.dispose();
            this.world?.dispose();
        });
    }

    update(_time: number, delta: number): void {
        if (!this.controls || !this.world || this.hostPaused) return;
        if (this.host.active && !this.hostReady) this.controller.pause(true);
        const input = this.controls.read();
        this.controller.queue(input);
        const events = this.controller.advance(delta / 1000);
        const state = this.controller.state, old = this.controller.previous;
        const alpha = state.status === 'failed' ? 0 : state.status === 'playing' && !this.controller.paused ? this.controller.alpha : 1;
        this.world.effects(events, state);
        this.audio?.events(events);
        this.hud.events(events, this.time.now);
        if (this.host.active && events.some(event => [
            'TileHit', 'TileDug', 'TreasureCollected', 'QuotaReached', 'LevelWon',
            'PlatformBought', 'PlatformPlaced', 'ToolBought', 'SupportPlaced',
            'SupportDestroyed', 'ChargePlaced', 'Explosion', 'TileBroken',
        ].includes(event.type))) this.requestCloudSave();

        const pose = playerPose(state, alpha);
        if (state.traversal?.kind === 'walk') this.travelFacing = state.player.facing;
        this.cameraPosition = followCamera(this.cameraPosition, pose, this.travelFacing, state.traversal?.kind === 'fall', this.cameraSettings, delta / 1000, this.reduced);
        this.world.draw({ state, previous: old, alpha, dt: delta / 1000, paused: this.controller.paused, camera: this.cameraPosition, config: this.cameraSettings });
        this.hud.draw(this.controller, this.time.now);
        if (state.status === 'failed' && !this.deathPresented) {
            const result = document.querySelector<HTMLDialogElement>('#death-result');
            if (result) { result.showModal(); this.deathPresented = true; }
        }
        const canvas = this.world.canvas, camera = this.cameraSettings;
        // Read-only telemetry. No state injection, renderer-driven actions or browser Core API.
        canvas.dataset.input = JSON.stringify(input);
        canvas.dataset.state = JSON.stringify({ ...state, level: undefined, tiles: undefined, paused: this.controller.paused });
        canvas.dataset.campaign = JSON.stringify(this.controller.campaign);
        canvas.dataset.view = JSON.stringify({ ...this.cameraPosition, zoom: camera.zoom, width: camera.viewWidth, height: camera.viewHeight });
        canvas.dataset.damage = JSON.stringify(state.tiles.flatMap((tile, index) => tile.currentIntegrity !== undefined && tile.currentIntegrity < (tile.maxIntegrity ?? 0) ? [{ index, current: tile.currentIntegrity, max: tile.maxIntegrity }] : []));
        canvas.setAttribute('aria-label', 'Shiny Burrows · ' + state.level.name + ' · ' + state.status);

        // The first complete WebGL frame is ready before any cloud load begins.
        if (this.host.active && !this.hostStartupStarted) {
            this.hostStartupStarted = true;
            void this.startHostSession();
        }
    }

    private pauseFromInput(): void {
        if (this.host.active && !this.hostReady) return;
        if (this.menuOpen) { this.startGame(false); return; }
        if (this.controller.state.status !== 'playing') return;
        this.controller.pause();
        this.userPaused = this.controller.paused;
        if (this.userPaused) {
            this.menuOpen = true;
            const menu = document.querySelector<HTMLElement>('#main-menu');
            if (menu) menu.hidden = false;
            if (this.main) this.main.dataset.screen = 'menu';
            void this.flushCloudSave();
        }
    }

    private startGame(preserveInput: boolean): void {
        if (this.hostPaused || (this.host.active && !this.hostReady) || (!this.menuOpen && !this.userPaused)) return;
        this.menuOpen = false;

        const menu = document.querySelector<HTMLElement>('#main-menu');
        if (menu) menu.hidden = true;
        if (this.main) this.main.dataset.screen = 'playing';
        this.userPaused = false;
        if (!preserveInput) this.controls?.clear();
        this.controller.pause(false);
    }

    private subscribeHost(signal: AbortSignal): void {
        const onPause = this.host.onPause(() => {
            if (this.hostPaused) return;
            this.hostPaused = true;
            this.hostResumeUserPaused = this.userPaused;
            this.controls?.setEnabled(false);
            this.controller.pause(true);
            this.audio?.setHostAllowed(false);
            if (this.main) this.main.inert = true;
            void this.flushCloudSave();
            this.scene.pause();
        });
        const onResume = this.host.onResume(() => {
            if (!this.hostPaused) return;
            this.hostPaused = false;
            this.audio?.setHostAllowed(this.host.audioEnabled);
            if (this.main) this.main.inert = !this.hostReady;
            if (!this.hostResumeUserPaused && !this.userPaused && !this.menuOpen && this.hostReady) this.controller.pause(false);
            else this.controller.pause(true);
            this.controls?.setEnabled(this.hostReady);
            this.scene.resume();
        });
        const onAudio = this.host.onAudioEnabledChange(enabled => this.audio?.setHostAllowed(enabled && !this.hostPaused));
        this.hostUnsubscribers.push(onPause, onResume, onAudio);
        signal.addEventListener('abort', () => this.hostUnsubscribers.splice(0).forEach(unsubscribe => unsubscribe()), { once: true });
    }

    private expeditionSave?:string;
    private async startHostSession(): Promise<void> {
        this.host.firstFrameReady();
        const loading = document.querySelector<HTMLElement>('#loading');
        const result = await this.host.loadData();
        if (!this.alive) return;
        let migrated = false;
        if (result.kind === 'loaded') {
            let classic = result.data;
            try {
                const root = JSON.parse(classic);
                if (typeof root?.expedition === 'string') {
                    this.expeditionSave = root.expedition;
                    if (Object.keys(root).length === 1) classic = '';
                }
            } catch { /* readSession handles invalid input */ }
            const saved = readSession(classic, adventureLevels);
            if (saved.kind === 'empty') this.cloudWritesAllowed = true;
            else if ((saved.kind === 'restored' || saved.kind === 'migrated') && saved.session) {
                const resume = saved.session.state.tick > 0 || saved.session.campaign.completed.length > 0 || saved.session.campaign.phase !== 'playing';
                this.controller.restore(saved.session.campaign, saved.session.state);
                this.cloudWritesAllowed = true;
                migrated = saved.kind === 'migrated';
                if (resume && saved.session.state.status === 'playing') {
                    this.menuOpen = true;
                    const menu = document.querySelector<HTMLElement>('#main-menu');
                    if (menu) menu.hidden = false;
                    if (this.main) this.main.dataset.screen = 'menu';
                }
                this.world?.reset(this.controller.state);
                this.hud.reset();
                this.travelFacing = 1;
                this.cameraPosition = { x: 0, y: 0 };
            } else {
                this.showPlatformNotice('Saved progress could not be read. You can play this session, but progress will not be overwritten.');
                this.host.reportWarning();
            }
        } else {
            this.showPlatformNotice('Cloud save is unavailable. You can play this session, but it will not be saved.');
        }

        this.hostReady = true;
        this.controller.pause(true);

        if (loading) loading.hidden = true;
        if (this.main) this.main.inert = this.hostPaused;
        this.controls?.setEnabled(!this.hostPaused);
        if (this.hostPaused || this.userPaused || this.menuOpen) this.controller.pause(true);
        else this.controller.pause(false);
        this.host.gameReady();
        if (migrated) this.requestCloudSave();
    }

    private showPlatformNotice(message: string): void {
        const notice = document.querySelector<HTMLElement>('#platform-notice');
        if (notice) { notice.textContent = message; notice.hidden = false; }
    }

    private requestCloudSave(): void {
        if (!this.host.active || !this.cloudWritesAllowed || !this.hostReady || !this.alive) return;
        if (this.saveTimer !== undefined) window.clearTimeout(this.saveTimer);
        this.saveTimer = window.setTimeout(() => { this.saveTimer = undefined; void this.flushCloudSave(); }, 850);
    }

    private flushCloudSave(): Promise<void> {
        if (this.saveTimer !== undefined) { window.clearTimeout(this.saveTimer); this.saveTimer = undefined; }
        if (!this.host.active || !this.cloudWritesAllowed || !this.hostReady || !this.alive) return Promise.resolve();
        const campaign = this.controller.campaign;
        if (!campaign) return Promise.resolve();
        let payload: string;
        try {
            payload = serializeSession(campaign, this.controller.state);
            if (this.expeditionSave) payload = JSON.stringify({...JSON.parse(payload),expedition:this.expeditionSave});
            if(new TextEncoder().encode(payload).length>500*1024)throw Error('Combined save too large');
        }
        catch { this.showPlatformNotice('Cloud save is too large. Your progress will continue this session.'); this.host.reportWarning(); return Promise.resolve(); }
        this.saveQueue = this.saveQueue.then(async () => {
            if (!this.cloudWritesAllowed) return;
            const saved = await this.host.saveData(payload);
            if (!saved) {
                this.cloudWritesAllowed = false;
                this.showPlatformNotice('Cloud save failed. Your progress will continue this session.');
            }
        });
        return this.saveQueue;
    }
}
