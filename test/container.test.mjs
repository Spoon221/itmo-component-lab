import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { chmodSync, linkSync, mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { STUDENT_ISU } from '../src/scanner.mjs';

const IMAGE = process.env.FS_IMAGE ?? 'student-fs';

function runContainer(hostDataDir) {
  return spawnSync(
    'docker',
    [
      'run',
      '--rm',
      '--network',
      'none',
      '--read-only',
      '--mount',
      `type=bind,source=${hostDataDir},target=/data,readonly`,
      IMAGE,
    ],
    { encoding: 'utf8', timeout: 30_000 },
  );
}

function withCaseDir(setupFn) {
  const dir = mkdtempSync(join(tmpdir(), 'itmo-fs-docker-'));
  chmodSync(dir, 0o755);
  try {
    setupFn(dir);
    return runContainer(dir);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

test('контейнер обрабатывает пустой каталог /data', () => {
  const res = withCaseDir(() => {});
  assert.ifError(res.error);
  assert.equal(res.status, 0, res.stderr);
  assert.equal(res.stderr, '');
  assert.equal(res.stdout, `${STUDENT_ISU}-0-0-0\n`);
});

test('контейнер корректно считает вложенные файлы, пустые каталоги и нулевые файлы', () => {
  const res = withCaseDir((dir) => {
    mkdirSync(join(dir, 'docs', 'old'), { recursive: true });
    mkdirSync(join(dir, 'empty'));
    writeFileSync(join(dir, 'a.txt'), Buffer.alloc(100));
    writeFileSync(join(dir, 'b.txt'), Buffer.alloc(500));
    writeFileSync(join(dir, 'docs', 'c.txt'), Buffer.alloc(200));
    writeFileSync(join(dir, 'docs', 'old', 'd.txt'), Buffer.alloc(50));
    writeFileSync(join(dir, 'zero file.txt'), Buffer.alloc(0));
  });
  assert.ifError(res.error);
  assert.equal(res.status, 0, res.stderr);
  assert.equal(res.stderr, '');
  assert.equal(res.stdout, `${STUDENT_ISU}-5-3-850\n`);
});

test('контейнер обрабатывает кириллицу, скрытые каталоги, симлинки и FIFO', () => {
  const res = withCaseDir((dir) => {
    mkdirSync(join(dir, '.hidden'));
    writeFileSync(join(dir, '.hidden', 'привет мир.txt'), 'тест'); // 8 байт UTF-8
    linkSync(join(dir, '.hidden', 'привет мир.txt'), join(dir, 'copy.txt')); // +8 байт
    symlinkSync('.hidden', join(dir, 'dir-link'));
    symlinkSync('.', join(dir, 'cycle-link'));
    symlinkSync('missing', join(dir, 'broken-link'));
    const fifo = spawnSync('mkfifo', [join(dir, 'fifo-pipe')]);
    assert.equal(fifo.status, 0);
  });
  assert.ifError(res.error);
  assert.equal(res.status, 0, res.stderr);
  assert.equal(res.stderr, '');
  assert.equal(res.stdout, `${STUDENT_ISU}-2-1-16\n`);
});

test('без смонтированного /data контейнер завершается с ошибкой и пустым stdout', () => {
  const res = spawnSync('docker', ['run', '--rm', '--network', 'none', '--read-only', IMAGE], {
    encoding: 'utf8',
    timeout: 30_000,
  });
  assert.ifError(res.error);
  assert.notEqual(res.status, 0);
  assert.equal(res.stdout, '');
  assert.notEqual(res.stderr.trim(), '');
});
