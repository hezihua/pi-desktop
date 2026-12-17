import { spawn, type ChildProcess, execFile } from 'node:child_process';
import { createWriteStream, mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { request } from 'node:http';
import { createServer } from 'node:net';
import { dirname, join } from 'node:path';
import { promisify } from 'node:util';
import { isNode24OrNewer } from './node-version.js';

const execFileAsync = promisify(execFile);

const READY_TIMEOUT_MS = 60_000;
const POLL_MS = 300;

export type HarnessHandlers = {
  onUnexpectedExit: (code: number | null, signal: NodeJS.Signals | null) => void;
};

export class PiHarness {
  url: string | null = null;
  private child: ChildProcess | null = null;
  private generation = 0;

  constructor(
    private readonly appPath: string,
    private readonly logPath: string,
  ) {}

  async start(handlers: HarnessHandlers): Promise<string> {
    await this.stop();
    const generation = ++this.generation;
    const nodeBin = await resolveNodeBin();
    const port = await freePort();
    const entry = piWebEntry(this.appPath);
    mkdirSync(dirname(this.logPath), { recursive: true });
    const log = createWriteStream(this.logPath, { flags: 'a' });
    const env = { ...process.env };
    delete env.ELECTRON_RUN_AS_NODE;
    if (nodeBin === process.execPath) env.ELECTRON_RUN_AS_NODE = '1';
    env.PI_WEB_NO_OPEN = '1';
    env.PI_WEB_SKIP_VERSION_CHECK = '1';
    env.PI_WEB_APP_NAME = 'pi-desktop';

    const child = spawn(
      nodeBin,
      [entry, '--hostname', '127.0.0.1', '--port', String(port), '--no-open'],
      { env, windowsHide: true },
    );
    this.child = child;
    child.stdout?.on('data', (chunk: Buffer) => log.write(chunk));
    child.stderr?.on('data', (chunk: Buffer) => log.write(chunk));
    child.on('exit', (code, signal) => {
      log.end();
      if (generation !== this.generation) return;
      this.child = null;
      this.url = null;
      handlers.onUnexpectedExit(code, signal);
    });

    const url = `http://127.0.0.1:${port}/`;
    await waitForHttp(url);
    this.url = url;
    return url;
  }

  async stop(): Promise<void> {
    this.generation += 1;
    const child = this.child;
    this.child = null;
    this.url = null;
    if (!child?.pid) return;
    const pid = child.pid;
    if (process.platform === 'win32') {
      await execFileAsync('taskkill', ['/pid', String(pid), '/t', '/f'], {
        windowsHide: true,
      }).catch(() => undefined);
      return;
    }
    child.kill('SIGTERM');
  }
}

export async function resolveNodeBin(): Promise<string> {
  const fromEnv = process.env.PI_DESKTOP_NODE?.trim();
  if (fromEnv) {
    const version = await readNodeVersion(fromEnv);
    if (!version || !isNode24OrNewer(version)) {
      throw new Error(
        `需要 Node.js 24 或更高版本，PI_DESKTOP_NODE 是 ${version ?? '未知'}`,
      );
    }
    return fromEnv;
  }
  for (const name of process.platform === 'win32' ? ['node.exe', 'node'] : ['node']) {
    const version = await readNodeVersion(name);
    if (version && isNode24OrNewer(version)) return name;
  }
  if (isNode24OrNewer(`v${process.versions.node}`)) return process.execPath;
  throw new Error(`需要 Node.js 24 或更高版本，当前是 ${process.versions.node}`);
}

function readNodeVersion(executable: string): Promise<string | null> {
  return execFileAsync(executable, ['-p', 'process.versions.node'], {
    windowsHide: true,
    timeout: 8_000,
  })
    .then(({ stdout }) => stdout.trim() || null)
    .catch(() => null);
}

function piWebEntry(appPath: string): string {
  const require = createRequire(join(appPath, 'package.json'));
  const manifest = require.resolve('@agegr/pi-web/package.json');
  return join(dirname(manifest), 'bin', 'pi-web.js');
}

function freePort(): Promise<number> {
  return new Promise((resolve, reject) => {
    const server = createServer();
    server.once('error', reject);
    server.listen(0, '127.0.0.1', () => {
      const address = server.address();
      const port = typeof address === 'object' && address ? address.port : 0;
      server.close(() => resolve(port));
    });
  });
}

function waitForHttp(url: string): Promise<void> {
  const deadline = Date.now() + READY_TIMEOUT_MS;
  return new Promise((resolve, reject) => {
    const poll = () => {
      if (Date.now() > deadline) {
        reject(new Error('Pi Web 在 60 秒内没有就绪'));
        return;
      }
      const req = request(url, { method: 'GET' }, (response) => {
        response.resume();
        const status = response.statusCode ?? 0;
        if (status >= 200 && status < 500) {
          resolve();
          return;
        }
        setTimeout(poll, POLL_MS);
      });
      req.setTimeout(2_000, () => req.destroy());
      req.on('error', () => setTimeout(poll, POLL_MS));
      req.end();
    };
    poll();
  });
}
