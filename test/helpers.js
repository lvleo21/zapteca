import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createApp } from '../src/app.js';
import { AppConfig } from '../src/config/AppConfig.js';
import { Container } from '../src/container.js';
import { SystemMessageTranslator } from '../src/parsing/SystemMessageTranslator.js';
import { WhatsAppParser } from '../src/parsing/WhatsAppParser.js';

export const FIXTURES_DATA_DIR = path.join(path.dirname(fileURLToPath(import.meta.url)), 'fixtures', 'data');
export const FIXTURE_OWNER = 'Dono Teste';

/** Configuração apontando para as fixtures, sem watcher e sem logs. */
export function createTestConfig(env = {}) {
  return AppConfig.fromEnv({ NODE_ENV: 'test', DATA_DIR: FIXTURES_DATA_DIR, OWNER_NAME: FIXTURE_OWNER, ...env });
}

/** App Express pronta para supertest. */
export function createTestApp(env = {}) {
  const container = new Container(createTestConfig(env));
  return { app: createApp(container), container };
}

export function createParser() {
  return new WhatsAppParser({ translator: new SystemMessageTranslator() });
}
