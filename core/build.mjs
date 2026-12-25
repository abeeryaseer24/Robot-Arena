// Builds the Rust core and puts the result beside the TypeScript that loads it.
import { execFileSync } from 'node:child_process';
import { copyFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { delimiter, join } from 'node:path';
const cwd = import.meta.dirname, PATH = join(homedir(), '.cargo', 'bin') + delimiter + (process.env.PATH ?? process.env.Path);
execFileSync('cargo', ['build', '--release', '--quiet'], { cwd, stdio: 'inherit', env: { ...process.env, PATH, Path: PATH } });
copyFileSync(join(cwd, 'target/wasm32-unknown-unknown/release/core.wasm'), join(cwd, '../src/model/core.wasm'));
