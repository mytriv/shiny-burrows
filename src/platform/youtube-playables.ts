export type PlayablesSdk = Readonly<{
    IN_PLAYABLES_ENV: boolean;
    game: Readonly<{
        firstFrameReady(): void;
        gameReady(): void;
        loadData(): Promise<string>;
        saveData(data: string): Promise<void>;
    }>;
    system: Readonly<{
        getLanguage?(): Promise<string>;
        isAudioEnabled(): boolean;
        onAudioEnabledChange(callback: (enabled: boolean) => void): () => void;
        onPause(callback: () => void): () => void;
        onResume(callback: () => void): () => void;
    }>;
    engagement?: Readonly<{ sendScore(score: { value: number }): Promise<void> }>;
    health?: Readonly<{ logError(): void; logWarning(): void }>;
}>;

declare global {
    interface Window { ytgame?: PlayablesSdk; }
}

export type CloudLoad =
    | Readonly<{ kind: 'local' }>
    | Readonly<{ kind: 'loaded'; data: string }>
    | Readonly<{ kind: 'error' }>;

/** Small boundary around the documented host SDK. Missing SDK means standalone web play. */
export class YouTubePlayables {
    private readonly sdk: PlayablesSdk | undefined;
    private loaded = false;
    constructor(sdk: PlayablesSdk | undefined = typeof window === 'undefined' ? undefined : window.ytgame) { this.sdk = sdk; }
    get active(): boolean { return this.sdk?.IN_PLAYABLES_ENV === true; }
    get audioEnabled(): boolean { try { return this.active ? this.sdk?.system.isAudioEnabled() ?? true : true; } catch { this.warn(); return false; } }

    async loadData(): Promise<CloudLoad> {
        if (!this.active) return { kind: 'local' };
        try {
            const data = await this.sdk?.game.loadData();
            this.loaded = true;
            return { kind: 'loaded', data: data ?? '' };
        } catch {
            this.warn();
            return { kind: 'error' };
        }
    }

    async saveData(data: string): Promise<boolean> {
        if (!this.active || !this.loaded || !this.sdk) return Promise.resolve(false);
        try { await this.sdk.game.saveData(data); return true; }
        catch { this.warn(); return false; }
    }

    async sendScore(value: number): Promise<boolean> {
        if (!this.active || !this.loaded || !this.sdk?.engagement?.sendScore) return false;
        try { await this.sdk.engagement.sendScore({value}); return true; }
        catch { this.warn(); return false; }
    }

    firstFrameReady(): void { try { if (this.active) this.sdk?.game.firstFrameReady(); } catch { this.reportError(); } }
    gameReady(): void { try { if (this.active) this.sdk?.game.gameReady(); } catch { this.reportError(); } }
    onPause(callback: () => void): () => void { return this.active ? this.sdk?.system.onPause(callback) ?? (() => undefined) : () => undefined; }
    onResume(callback: () => void): () => void { return this.active ? this.sdk?.system.onResume(callback) ?? (() => undefined) : () => undefined; }
    onAudioEnabledChange(callback: (enabled: boolean) => void): () => void { return this.active ? this.sdk?.system.onAudioEnabledChange(callback) ?? (() => undefined) : () => undefined; }
    reportError(): void { if (this.active) this.sdk?.health?.logError(); }
    reportWarning(): void { this.warn(); }
    private warn(): void { if (this.active) this.sdk?.health?.logWarning(); }
}
