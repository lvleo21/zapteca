import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { after, before, describe, it } from 'node:test';
import { Logger } from '../../src/core/Logger.js';
import { ChatSourceScanner } from '../../src/infrastructure/ChatSourceScanner.js';
import { OwnerDetector } from '../../src/parsing/OwnerDetector.js';
import { ChatRepository } from '../../src/repositories/ChatRepository.js';
import { OwnerResolver } from '../../src/repositories/OwnerResolver.js';
import { createParser } from '../helpers.js';

describe('ChatRepository', () => {
  let dir;
  let repository;
  const write = (folder, text) => fs.writeFile(path.join(dir, folder, `${folder}.txt`), text);

  before(async () => {
    dir = await fs.mkdtemp(path.join(os.tmpdir(), 'repo-'));
    await fs.mkdir(path.join(dir, 'Alfa'));
    await write('Alfa', '1/1/26, 10:00 - A: primeira\n');
    const logger = new Logger({ level: 'silent' });
    repository = new ChatRepository({
      scanner: new ChatSourceScanner({ dataDir: dir }),
      parser: createParser(),
      ownerResolver: new OwnerResolver({ configuredOwner: null, detector: new OwnerDetector(), logger }),
      logger,
    });
  });

  after(() => fs.rm(dir, { recursive: true, force: true }));

  it('reaproveita a conversa processada enquanto o arquivo não muda', async () => {
    const first = await repository.findById('alfa');
    const second = await repository.findById('alfa');
    assert.equal(first, second);
  });

  it('reprocessa quando o .txt é alterado', async () => {
    const before = await repository.findById('alfa');
    await write('Alfa', '1/1/26, 10:00 - A: primeira\n1/1/26, 10:01 - A: segunda\n');
    const future = new Date(Date.now() + 5000);
    await fs.utimes(path.join(dir, 'Alfa', 'Alfa.txt'), future, future);

    const after = await repository.findById('alfa');
    assert.notEqual(after, before);
    assert.equal(after.size, 2);
  });

  it('só enxerga pastas novas depois de invalidate()', async () => {
    await fs.mkdir(path.join(dir, 'Beta'));
    await write('Beta', '1/2/26, 10:00 - B: oi\n');

    assert.equal(await repository.findById('beta'), null);
    repository.invalidate();
    assert.equal((await repository.findById('beta')).title, 'Beta');
    assert.equal((await repository.findAll()).length, 2);
  });

  it('retorna null para id inexistente', async () => {
    assert.equal(await repository.findById('nao-existe'), null);
  });
});
