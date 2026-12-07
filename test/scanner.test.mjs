import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { linkSync, mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { STUDENT_ISU, formatReport, scanDirectoryTree } from '../src/scanner.mjs';

async function withTempDir(fn) {
  const dir = mkdtempSync(join(tmpdir(), 'itmo-fs-unit-'));
  try {
    return await fn(dir);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

test('пустой корневой каталог даёт 0-0-0', async () => {
  await withTempDir(async (dir) => {
    const stats = await scanDirectoryTree(dir);
    assert.equal(formatReport(stats), `${STUDENT_ISU}-0-0-0`);
  });
});

test('пример с вложенными и пустыми каталогами (4 файла, 3 каталога, 850 байт)', async () => {
  await withTempDir(async (dir) => {
    mkdirSync(join(dir, 'docs', 'old'), { recursive: true });
    mkdirSync(join(dir, 'empty'));
    writeFileSync(join(dir, 'a.txt'), Buffer.alloc(100));
    writeFileSync(join(dir, 'b.txt'), Buffer.alloc(500));
    writeFileSync(join(dir, 'docs', 'c.txt'), Buffer.alloc(200));
    writeFileSync(join(dir, 'docs', 'old', 'd.txt'), Buffer.alloc(50));

    const stats = await scanDirectoryTree(dir);
    assert.equal(formatReport(stats), `${STUDENT_ISU}-4-3-850`);
  });
});

test('скрытые элементы, пробелы, кириллица, пустые и бинарные файлы', async () => {
  await withTempDir(async (dir) => {
    mkdirSync(join(dir, '.скрытый каталог'));
    writeFileSync(join(dir, '.скрытый каталог', 'файл с пробелами.txt'), 'Привет', 'utf8'); // 12 байт UTF-8
    writeFileSync(join(dir, 'empty.bin'), Buffer.alloc(0));
    writeFileSync(join(dir, 'raw.bin'), Buffer.from([0x00, 0xff, 0x0a, 0x0d])); // 4 байта

    const stats = await scanDirectoryTree(dir);
    assert.equal(formatReport(stats), `${STUDENT_ISU}-3-1-16`);
  });
});

test('игнорирует симлинки (включая циклы и битые) и FIFO, считает жёсткие ссылки', async () => {
  await withTempDir(async (dir) => {
    mkdirSync(join(dir, 'sub'));
    writeFileSync(join(dir, 'source.txt'), 'abc');
    linkSync(join(dir, 'source.txt'), join(dir, 'hardlink.txt'));
    symlinkSync('source.txt', join(dir, 'symlink-file'));
    symlinkSync('sub', join(dir, 'symlink-dir'));
    symlinkSync('.', join(dir, 'symlink-loop'));
    symlinkSync('does-not-exist', join(dir, 'symlink-broken'));

    const fifo = spawnSync('mkfifo', [join(dir, 'named-pipe')]);
    assert.equal(fifo.status, 0);

    const stats = await scanDirectoryTree(dir);
    assert.equal(formatReport(stats), `${STUDENT_ISU}-2-1-6`);
  });
});

test('глубокая вложенность без переполнения стека вызовов', async () => {
  await withTempDir(async (dir) => {
    const deepPath = join(dir, ...Array.from({ length: 150 }, () => 'lvl'));
    mkdirSync(deepPath, { recursive: true });
    writeFileSync(join(deepPath, 'leaf.txt'), 'ok!!');

    const stats = await scanDirectoryTree(dir);
    assert.equal(formatReport(stats), `${STUDENT_ISU}-1-150-4`);
  });
});
