const { spawn } = require('child_process');
const path = require('path');

const rootDir = path.resolve(__dirname, '..');

function start(name, cmd, args) {
  const proc = spawn(cmd, args, {
    cwd: rootDir,
    stdio: 'inherit',
    shell: true,
  });
  proc.on('exit', (code) => {
    console.log(`[${name}] berhenti dengan kode ${code}`);
  });
  return proc;
}

const backend = start('backend', 'npm', ['--prefix', 'backend', 'run', 'dev']);
const frontend = start('frontend', 'npm', ['--prefix', 'frontend', 'run', 'dev']);

process.on('SIGINT', () => {
  backend.kill('SIGINT');
  frontend.kill('SIGINT');
  process.exit(0);
});
