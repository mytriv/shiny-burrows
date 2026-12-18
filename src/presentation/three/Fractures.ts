import type { Run } from '../../core/expedition';

// In tile coordinates, a strike enters from the top. Forks start when the
// parent fracture reaches their junction. The last point is always a fine tip.
type Branch = [start: number, end: number, width: number, ...points: [number, number][]];
const fractures: Branch[] = [
    [0, .86, 4, [31, 3], [26, 15], [34, 19], [29, 29], [38, 35], [33, 45], [41, 50], [38, 62]],
    [.13, .52, 2.4, [26, 15], [18, 19], [15, 16], [4, 23]],
    [.25, .65, 2.7, [34, 19], [44, 17], [47, 11], [58, 7]],
    [.37, .82, 3, [29, 29], [19, 36], [20, 42], [10, 45], [3, 54]],
    [.5, .95, 2.8, [38, 35], [46, 30], [51, 36], [61, 34]],
    [.63, .97, 2, [33, 45], [25, 50], [26, 55], [18, 61]],
    [.73, 1, 1.8, [41, 50], [50, 47], [57, 55]],
    [.78, 1, 1.4, [19, 36], [13, 30], [6, 32]],
];

export function drawFractures(c: CanvasRenderingContext2D, s: Run, fraction = 0) {
    const progress = 1 - (s.left - fraction) / s.duration;
    const delta = s.target - s.at;
    c.save();
    c.translate(32, 32);
    c.rotate(delta === 1 ? -Math.PI / 2 : delta === -1 ? Math.PI / 2 : delta < 0 ? Math.PI : 0);
    c.scale(s.target % 2 ? -1 : 1, 1);
    c.translate(-32, -32);
    c.lineCap = 'round';
    // Offset a light stone lip behind the dark cut to give the split depth.
    for (const lip of [true, false]) {
        c.save();
        if (lip) c.translate(1, 1);
        c.strokeStyle = lip ? 'rgba(255,215,145,.65)' : '#231320';
        for (const [start, end, width, ...points] of fractures) {
            if (progress <= start) continue;
            const count = points.length - 1;
            const reach = count * Math.min(1, (progress - start) / (end - start));
            for (let i = 0; i < reach; i++) {
                const a = points[i], b = points[i + 1];
                if (!a || !b) break;
                const [x, y] = a, [u, v] = b;
                const f = Math.min(1, reach - i);
                c.lineWidth = width * (.55 + .55 * progress) * (1 - .85 * i / count) * f;
                c.beginPath();
                c.moveTo(x, y);
                c.lineTo(x + (u - x) * f, y + (v - y) * f);
                c.stroke();
            }
        }
        c.restore();
    }
    c.restore();
}

