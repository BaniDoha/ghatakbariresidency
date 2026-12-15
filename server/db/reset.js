import { closeDatabase, databasePath, usingTurso } from './connection.js';
import { initializeDatabase } from './init.js';
import { resetAndSeedDatabase } from './seed.js';

try {
  await initializeDatabase();
  await resetAndSeedDatabase();
  console.log(usingTurso ? 'Turso database reset and seeded.' : `Database reset and seeded at ${databasePath}`);
} finally {
  await closeDatabase();
}
