import { lstat, opendir } from 'node:fs/promises';
import { join } from 'node:path';

export const STUDENT_ISU = '506807';

/**
 * Итеративно обходит целевой каталог без перехода по символическим ссылкам.
 * Подсчитывает обычные файлы, вложенные подкаталоги (без корневого) и общий размер файлов в байтах.
 *
 * @param {string} rootPath Абсолютный путь к анализируемому каталогу.
 * @returns {Promise<{files: bigint, directories: bigint, bytes: bigint}>} Сводная статистика каталога.
 */
export async function scanDirectoryTree(rootPath) {
  const rootStat = await lstat(rootPath, { bigint: true });
  if (!rootStat.isDirectory()) {
    throw new Error(`Путь ${rootPath} не является каталогом`);
  }

  let files = 0n;
  let directories = 0n;
  let bytes = 0n;
  const queue = [rootPath];

  while (queue.length > 0) {
    const currentDir = queue.pop();
    const dirHandle = await opendir(currentDir);

    for await (const entry of dirHandle) {
      const fullPath = join(currentDir, entry.name);
      const stat = await lstat(fullPath, { bigint: true });

      if (stat.isDirectory()) {
        directories += 1n;
        queue.push(fullPath);
      } else if (stat.isFile()) {
        files += 1n;
        bytes += stat.size;
      }
      // Символические ссылки, FIFO, сокеты и устройства намеренно игнорируются.
    }
  }

  return { files, directories, bytes };
}

/**
 * Форматирует результат обхода согласно контракту лабораторной работы.
 *
 * @param {{files: bigint, directories: bigint, bytes: bigint}} stats Результат подсчёта.
 * @param {string} [isu=STUDENT_ISU] Номер ИСУ студента.
 * @returns {string} Строка вида ISU-FILES-DIRECTORIES-SIZE.
 */
export function formatReport({ files, directories, bytes }, isu = STUDENT_ISU) {
  return `${isu}-${files}-${directories}-${bytes}`;
}
