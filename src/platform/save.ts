import { BALANCE } from '../core/config';
import { newCampaign, startLevel, type Campaign } from '../core/campaign';
import { createState } from '../core/levels';
import type { GameState, LevelDefinition, TileKind, Vec2 } from '../core/model';

const SAVE_VERSION = 1;
export const MAX_SAVE_BYTES = 500 * 1024;
type RuntimeState = Omit<GameState, 'level'>;
export type SessionSave = Readonly<{ campaign: Campaign; state: GameState }>;
export type SaveRead = Readonly<{ kind: 'empty' | 'restored' | 'migrated' | 'invalid'; session?: SessionSave }>;

const object = (value: unknown): Record<string, unknown> | null => value !== null && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : null;
const integer = (value: unknown, min = 0, max = Number.MAX_SAFE_INTEGER): value is number => Number.isSafeInteger(value) && (value as number) >= min && (value as number) <= max;
const finite = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value);
const cell = (value: unknown, level: LevelDefinition): value is Vec2 => {
    const c = object(value); return !!c && integer(c.x, 0, level.width - 1) && integer(c.y, 0, level.height - 1);
};
const worldPosition = (value: unknown, level: LevelDefinition): value is Vec2 => {
    const p = object(value); return !!p && finite(p.x) && finite(p.y) && p.x >= 0 && p.x <= level.width * 32 && p.y >= 0 && p.y <= level.killY;
};
const kinds: readonly TileKind[] = ['empty', 'soil', 'ore_soil', 'stone', 'bedrock', 'fragile', 'compacted', 'gravel', 'hard'];

function validCampaign(value: unknown, levels: readonly LevelDefinition[]): value is Campaign {
    const c = object(value);
    if (!c || c.version !== 1 || !integer(c.levelIndex, 0, levels.length - 1) || !integer(c.wallet) || !integer(c.pickaxeTier, 0, BALANCE.pickaxePowers.length - 1) || !Array.isArray(c.completed) || !['playing', 'surface', 'finished'].includes(String(c.phase))) return false;
    if (!c.completed.every(id => typeof id === 'string' && levels.some(level => level.id === id)) || new Set(c.completed).size !== c.completed.length) return false;
    const phase = c.phase as Campaign['phase'];
    if (phase === 'playing') return c.completed.length === c.levelIndex && !c.completed.includes(levels[c.levelIndex]?.id ?? '');
    if (phase === 'surface') return c.levelIndex < levels.length - 1 && c.completed.length === c.levelIndex + 1 && c.completed[c.levelIndex] === levels[c.levelIndex]?.id;
    return c.levelIndex === levels.length - 1 && c.completed.length === levels.length;
}

function validRuntime(value: unknown, level: LevelDefinition, entryWallet: number): value is RuntimeState {
    const s = object(value), totalGold = level.tiles.reduce((sum, tile) => sum + (tile.lootValue ?? 0), 0) + level.overlays.filter(o => o.kind === 'gem').reduce((sum, o) => sum + o.value, 0);
    if (!s || !integer(s.tick) || !Array.isArray(s.discovered) || s.discovered.length !== Math.ceil(level.width * level.height / 32) || !s.discovered.every(n => integer(n, 0, 0xffffffff))) return false;
    if (!Array.isArray(s.tiles) || s.tiles.length !== level.tiles.length || !s.tiles.every(raw => {
        const t = object(raw); return !!t && kinds.includes(t.kind as TileKind) && (t.maxIntegrity === undefined || integer(t.maxIntegrity, 1)) && (t.currentIntegrity === undefined || integer(t.currentIntegrity, 0, Number(t.maxIntegrity ?? 99))) && (t.lastHitTick === undefined || integer(t.lastHitTick));
    })) return false;
    const p = object(s.player), pos = object(p?.position), vel = object(p?.velocity);
    if (!p || !pos || !vel || !finite(pos.x) || !finite(pos.y) || !finite(vel.x) || !finite(vel.y) || pos.x < 0 || pos.x > level.width * 32 || pos.y < 0 || pos.y > level.killY || ![-1, 1].includes(Number(p.facing)) || typeof p.grounded !== 'boolean' || typeof p.alive !== 'boolean' || typeof p.climbing !== 'boolean') return false;
    if (!['playing', 'failed'].includes(String(s.status)) || !integer(s.wallet) || !integer(s.levelGoldCollected, 0, totalGold) || !integer(s.spentCoins) || s.wallet + s.spentCoins < entryWallet || !integer(s.nextDigTick) || !integer(s.pickaxePower, 1, BALANCE.pickaxePowers.at(-1))) return false;
    if (!Array.isArray(s.collectedLootIds) || !s.collectedLootIds.every(id => typeof id === 'string') || new Set(s.collectedLootIds).size !== s.collectedLootIds.length) return false;
    const knownIds = new Set([...level.tiles.flatMap(t => t.lootId ? [t.lootId] : []), ...level.overlays.filter(o => o.kind === 'gem').map(o => o.id)]);
    if (s.collectedLootIds.some(id => !knownIds.has(id))) return false;
    const lootValues = new Map([...level.tiles.flatMap(tile => tile.lootId ? [[tile.lootId, tile.lootValue ?? 0] as const] : []), ...level.overlays.filter(o => o.kind === 'gem').map(overlay => [overlay.id, overlay.value] as const)]);
    const collectedValue = s.collectedLootIds.reduce((sum, id) => sum + (lootValues.get(id) ?? 0), 0);
    if (collectedValue !== s.levelGoldCollected || s.wallet + s.spentCoins !== entryWallet + collectedValue) return false;
    if (!['platform', 'support', 'explosive'].includes(String(s.selectedTool ?? 'platform'))) return false;
    if (!Array.isArray(s.ladders) || !s.ladders.every(c => cell(c, level)) || !Array.isArray(s.ladderProcessedCells) || !s.ladderProcessedCells.every(c => cell(c, level))) return false;
    for (const key of ['platforms', 'ignoredPlatforms', 'supports'] as const) if (s[key] !== undefined && (!Array.isArray(s[key]) || !(s[key] as unknown[]).every(c => cell(c, level)))) return false;
    if (!Array.isArray(s.boulders) || !s.boulders.every(raw => {
        const b = object(raw), position = object(b?.position); return !!b && typeof b.id === 'string' && !!position && finite(position.x) && finite(position.y) && finite(b.velocityY) && typeof b.falling === 'boolean' && integer(b.warningTicks, 0, 100000);
    })) return false;
    if (s.explosives !== undefined && (!Array.isArray(s.explosives) || !s.explosives.every(raw => { const charge = object(raw); return !!charge && typeof charge.id === 'string' && cell(charge.cell, level) && integer(charge.detonateTick); }))) return false;
    const inv = object(s.inventory); if (!inv || !integer(inv.platforms) || !integer(inv.supports ?? 0) || !integer(inv.explosives ?? 0)) return false;
    const traversal = s.traversal;
    if (traversal !== null) { const t = object(traversal); if (!t || !worldPosition(t.from, level) || !integer(t.startedTick) || !integer(t.ticks, 1) || !['walk', 'climb', 'fall'].includes(String(t.kind)) || (t.dropRequested !== undefined && typeof t.dropRequested !== 'boolean')) return false; }
    const mining = s.miningContact;
    if (mining !== null) { const m = object(mining); if (!m || !cell(m.cell, level) || !['left', 'right', 'down'].includes(String(m.direction))) return false; }
    return true;
}

function materialize(campaign: Campaign, runtime: unknown, level: LevelDefinition): SessionSave | null {
    if (campaign.phase === 'playing') {
        if (runtime === undefined) return { campaign, state: createState(level, campaign.wallet, BALANCE.pickaxePowers[campaign.pickaxeTier] ?? 1) };
        if (!validRuntime(runtime, level, campaign.wallet)) return null;
        return { campaign, state: { ...runtime, level } };
    }
    const state = createState(level, campaign.wallet, BALANCE.pickaxePowers[campaign.pickaxeTier] ?? 1);
    return { campaign, state: { ...state, status: 'won' } };
}

export function serializeSession(campaign: Campaign, state: GameState): string {
    const { level, ...runtime } = state;
    const text = JSON.stringify({ schemaVersion: SAVE_VERSION, campaign, levelId: level.id, runtime });
    if (new TextEncoder().encode(text).byteLength > MAX_SAVE_BYTES) throw new Error('Playables save exceeds 500 KiB.');
    return text;
}

export function readSession(data: string, levels: readonly LevelDefinition[]): SaveRead {
    if (!data.trim()) return { kind: 'empty' };
    let parsed: unknown;
    try { parsed = JSON.parse(data); } catch { return { kind: 'invalid' }; }
    const root = object(parsed); if (!root) return { kind: 'invalid' };
    const schema = root.schemaVersion;
    if (schema === SAVE_VERSION) {
        if (!validCampaign(root.campaign, levels)) return { kind: 'invalid' };
        const campaign = root.campaign, level = levels[campaign.levelIndex];
        if (!level || root.levelId !== level.id) return { kind: 'invalid' };
        const session = materialize(campaign, root.runtime, level);
        return session ? { kind: 'restored', session } : { kind: 'invalid' };
    }
    // Migration from the campaign-only prototype save shape. It resumes at the
    // current mine, because earlier builds did not persist the live mine state.
    if (schema === undefined && validCampaign(root, levels)) {
        const campaign = root, level = levels[campaign.levelIndex];
        if (!level) return { kind: 'invalid' };
        const session = materialize(campaign, undefined, level);
        return session ? { kind: 'migrated', session } : { kind: 'invalid' };
    }
    return { kind: 'invalid' };
}

export function freshSession(levels: readonly LevelDefinition[]): SessionSave {
    const campaign = newCampaign(); return { campaign, state: startLevel(campaign, levels) };
}
