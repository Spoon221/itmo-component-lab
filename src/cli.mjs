import { formatReport, scanDirectoryTree } from './scanner.mjs';

const TARGET_DIR = '/data';

try {
  const stats = await scanDirectoryTree(TARGET_DIR);
  process.stdout.write(`${formatReport(stats)}\n`);
} catch (error) {
  const message = error instanceof Error ? error.message : String(error);
  process.stderr.write(`Ошибка анализа ${TARGET_DIR}: ${message}\n`);
  process.exitCode = 1;
}
