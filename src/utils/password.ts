import { getRandomValues } from 'expo-crypto';

// passwordGenerator.js: a strong random password from the system's cryptographic generator, 24 characters with
// at least one lowercase letter, capital, digit and symbol (about 150 bits). Look-alikes (l, I, O, 0, 1) are left out.
const SETS = ['abcdefghijkmnopqrstuvwxyz', 'ABCDEFGHJKLMNPQRSTUVWXYZ', '23456789', '!@#$%^&*-_=+?'];
const ALL = SETS.join('');

/** Uniform integer in [0, max): rejection sampling avoids the modulo bias. */
function randomBelow(max: number): number {
    const limit = Math.floor(0x100000000 / max) * max;
    const buffer = new Uint32Array(1);
    do {
        getRandomValues(buffer);
    } while (buffer[0] >= limit);
    return buffer[0] % max;
}

const pick = (chars: string) => chars[randomBelow(chars.length)];

export function generatePassword(length = 24): string {
    const chars = SETS.map(pick);
    while (chars.length < length) chars.push(pick(ALL));
    // Fisher–Yates, so the guaranteed characters are not always first.
    for (let i = chars.length - 1; i > 0; i -= 1) {
        const j = randomBelow(i + 1);
        [chars[i], chars[j]] = [chars[j], chars[i]];
    }
    return chars.join('');
}
