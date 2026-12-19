/// <reference types="vite/client" />
import { crazy } from './crazyGames';
import { Preferences } from './preferences';
import { YouTubePlayables } from './youtube-playables';

type Snapshot = {data: string; stars: number};

// One document, one host lifecycle, including trips back to the main menu.
class PlayablesSession {
    readonly host = crazy ?? new YouTubePlayables();
    readonly prefs = new Preferences(true);
    paused = false;
    inMenu = false;
    suspendMenu?: (paused: boolean) => void;
    showMenu?: (visible: boolean) => void;
    enter?: (firstMine?:boolean) => void;
    suspendScene?: (paused: boolean) => void;
    checkpoint?: () => void;
    private pending?: Snapshot;
    private writing = false;
    private reported = 0;
    private lastSaved = '';

    start() {
        this.host.onPause(() => {
            if (this.paused) return;
            this.checkpoint?.();
            this.paused = true;
            if (this.inMenu) this.suspendMenu?.(true);
            this.suspendScene?.(true);
        });
        this.host.onResume(() => {
            if (!this.paused) return;
            this.paused = false;
            this.suspendScene?.(false);
            if (this.inMenu) this.suspendMenu?.(false);
            void this.flush();
        });
        this.host.firstFrameReady();
    }

    // Keep only the newest complete snapshot while an SDK write is outstanding.
    save(data: string, stars: number) {
        this.pending = {data, stars};
        void this.flush();
    }

    private async flush() {
        if (this.paused || this.writing || !this.pending) return;
        this.writing = true;
        try {
            while (this.pending && !this.paused) {
                const snapshot: Snapshot = this.pending;
                delete this.pending;
                if (this.lastSaved !== snapshot.data) {
                    if (!await this.host.saveData(snapshot.data)) {
                        this.pending ??= snapshot;
                        break; // Retry at the next checkpoint or resume.
                    }
                    this.lastSaved = snapshot.data;
                }
                if (this.paused) this.pending ??= snapshot;
                else if (snapshot.stars > this.reported && await this.host.sendScore(snapshot.stars))
                    this.reported = snapshot.stars;
            }
        } finally {
            this.writing = false;
        }
    }
}

export const session = import.meta.env.MODE === 'playables' || crazy ? new PlayablesSession() : undefined;
