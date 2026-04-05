import { spawn, ChildProcess } from 'child_process';
import * as net from 'net';
import * as path from 'path';
import * as fs from 'fs';
import { app } from 'electron';
import { is } from '@electron-toolkit/utils';

let pythonProcess: ChildProcess | null = null;
let serverPort: number | null = null;
let startupError: string | null = null;

async function findFreePort(): Promise<number> {
  return new Promise((resolve, reject) => {
    const server = net.createServer();
    server.listen(0, '127.0.0.1', () => {
      const port = (server.address() as net.AddressInfo).port;
      server.close(() => resolve(port));
    });
    server.on('error', reject);
  });
}

async function waitForReady(port: number, timeoutMs = 30000): Promise<void> {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(`http://127.0.0.1:${port}/health`);
      if (res.ok) return;
    } catch {
      /* not up yet */
    }
    await new Promise((r) => setTimeout(r, 300));
  }
  throw new Error(
    `Python server did not respond on port ${port} within ${timeoutMs / 1000}s`
  );
}

function getProjectRoot(): string {
  let dir = __dirname;
  for (let i = 0; i < 5; i++) {
    if (fs.existsSync(path.join(dir, 'package.json'))) return dir;
    dir = path.dirname(dir);
  }
  return app.getAppPath();
}

function getVenvPython(): string {
  const venvPython = path.join(getProjectRoot(), '.venv', 'bin', 'python3');
  if (!fs.existsSync(venvPython)) {
    throw new Error(
      'Python virtual environment not found.\n' +
        'Run: npm run backend:update -- ../tex-parse'
    );
  }
  return venvPython;
}

interface PythonCommand {
  command: string;
  args: string[];
  cwd?: string;
}

function getPythonCommand(port: number, dbPath: string): PythonCommand {
  if (is.dev) {
    const python = getVenvPython();
    return {
      command: python,
      args: ['-m', 'tex_parse.app_api', '--port', String(port), '--db', dbPath],
    };
  }

  // Production: use the PyInstaller-bundled binary from extraResources
  const bundledBinaryDir = path.join(process.resourcesPath, 'tex-parse-api');
  const bundledBinary = path.join(bundledBinaryDir, 'tex-parse-api');

  if (!fs.existsSync(bundledBinary)) {
    throw new Error(
      `Bundled Python backend not found at ${bundledBinary}. ` +
        'The application may not have been packaged correctly.'
    );
  }

  return {
    command: bundledBinary,
    args: ['--port', String(port), '--db', dbPath],
    cwd: bundledBinaryDir,
  };
}

export async function startPythonServer(dbPath: string): Promise<number> {
  startupError = null;
  const port = await findFreePort();

  let cmd: PythonCommand;
  try {
    cmd = getPythonCommand(port, dbPath);
  } catch (err) {
    startupError = err instanceof Error ? err.message : String(err);
    throw err;
  }

  pythonProcess = spawn(cmd.command, cmd.args, {
    stdio: ['ignore', 'pipe', 'pipe'],
    cwd: cmd.cwd,
  });

  let stderrOutput = '';
  pythonProcess.stderr?.on('data', (chunk) => {
    const text = chunk.toString();
    stderrOutput += text;
    console.error('[python]', text);
  });

  pythonProcess.on('exit', (code) => {
    console.error(`Python exited: ${code}`);
    if (code !== 0 && code !== null) {
      startupError = `Python backend exited with code ${code}.\n${stderrOutput.slice(-500)}`;
    }
  });

  try {
    await waitForReady(port);
  } catch (err) {
    startupError =
      `Backend failed to start.\n` +
      `Command: ${cmd.command} ${cmd.args.join(' ')}\n` +
      (stderrOutput ? `Stderr: ${stderrOutput.slice(-500)}` : '');
    // Kill the hung process
    if (pythonProcess) {
      pythonProcess.kill();
      pythonProcess = null;
    }
    throw new Error(startupError);
  }

  serverPort = port;
  return port;
}

export function stopPythonServer(): void {
  if (pythonProcess) {
    pythonProcess.kill();
    pythonProcess = null;
    serverPort = null;
  }
}

export function getPort(): number | null {
  return serverPort;
}

export function getStartupError(): string | null {
  return startupError;
}
