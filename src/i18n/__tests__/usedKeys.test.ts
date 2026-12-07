import { hasMessage } from '../translate';

// The app has no Node type definitions; these are the few file-system calls this test needs.
const { readdirSync, readFileSync, statSync } = jest.requireActual<{
    readdirSync: (path: string) => string[];
    readFileSync: (path: string, encoding: 'utf8') => string;
    statSync: (path: string) => { isDirectory: () => boolean };
}>('fs');
const join = (...parts: string[]) => parts.join('/');
const srcDir = `${process.cwd()}/src`;
declare const process: { cwd: () => string };

// Every literal t('key') in the app must exist in the message catalogue: the web app sometimes renames
// or removes keys, and a missing one would show its raw name on screen.
function sources(dir: string): string[] {
    return readdirSync(dir).flatMap((name) => {
        const path = join(dir, name);
        if (statSync(path).isDirectory()) return name === 'messages' || name === '__tests__' ? [] : sources(path);
        return /\.tsx?$/.test(name) ? [path] : [];
    });
}

test('every translation key used in the app exists', () => {
    const missing = new Set<string>();
    for (const file of sources(srcDir)) {
        const code = readFileSync(file, 'utf8');
        for (const match of code.matchAll(/\bt\(\s*'([A-Za-z0-9_]+)'/g)) {
            if (!hasMessage(match[1])) missing.add(`${match[1]} (${file.split('/src/')[1]})`);
        }
    }
    expect([...missing]).toEqual([]);
});
