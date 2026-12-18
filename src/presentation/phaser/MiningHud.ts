const icon = (d: string) => '<svg viewBox="0 0 40 40" fill="#fff0bd" stroke="#542537" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round">' + d + '</svg>';
const pack = '<rect x="6" y="8" width="28" height="28" rx="8" fill="#f3a347"/><path d="M15 8V4H25V8M7 16Q20 22 33 16M11 25H29V33H11Z" fill="#bd5634"/><rect x="17" y="16" width="6" height="7" fill="#ffda59"/>';
const ore = '<path fill="#ffb318" d="M3 28L8 16L21 12L27 27L23 33H8Z M18 25L24 15L33 17L38 28L32 32H21Z"/><path fill="#fff282" stroke="none" d="M7 23L10 17L19 15L16 21ZM23 22L26 17L32 19L29 23Z"/>';
function stat(d: string, n: string, label: string) {
    return '<span class="stat" aria-label="' + label + ' ' + n + '">' + icon(d) + '<span class="sr">' + label + ' </span>' + n + '</span>';
}
export function meters(money: number, bag: number, max: number, energy: number, depth: number) {
    return stat(ore, String(money), 'Gold') + stat(pack, bag + '/' + max, 'Pack') + stat('<path d="M22 2L6 24H18L15 38L34 14H22L28 2Z" fill="#ffe152"/>', String(energy), 'Energy') + stat('<path d="M14 4H26V20H34L20 35L6 20H14Z" fill="#7be8e0"/>', depth + ' m', 'Depth');
}
export const pauseButton = '<button class="round" data-cmd="pause" aria-label="Pause">' + icon('<path d="M9 8H16V32H9ZM24 8H31V32H24Z" fill="#ffefbf" stroke="none"/>') + '</button>';
const tool = (d: string, n: string) => '<button class="tool" data-cmd="' + (n === 'Kits' ? 'tools' : n.toLowerCase()) + '">' + icon(d) + n + '</button>';
export const dock = tool(pack, 'Kits') + tool('<path d="M6 17H34V36H6Z" fill="#ffc16c"/><path d="M16 36V23H25V36Z" fill="#813d35"/><path d="M3 14L8 4H32L37 14V19H3Z" fill="#ff6750"/><path fill="none" stroke="#fff4cc" stroke-width="5" d="M15 7L13 16M25 7L27 16"/>', 'Shop') + tool('<path d="M3 9L14 4L26 9L37 4V31L26 36L14 31L3 36Z" fill="#ffedb2"/><path d="M14 5V30L26 35V9Z" stroke="none" fill="#e7b767"/><path d="M8 26Q12 14 23 19M25 12L31 18M31 12L25 18" fill="none" stroke="#d64b38" stroke-width="3"/>', 'Map') +
    tool('<path d="M22 5H6V35H22" fill="#84432c" stroke="#ffe0a2" stroke-width="4"/><path d="M14 16H25V9L38 20L25 31V24H14Z" fill="#fff1ab"/>','Leave');
