const { spawnSync } = require('child_process');
const path = require('path');
let mongoose;
try {
  mongoose = require('mongoose');
} catch {
  mongoose = require('../services/auth-service/node_modules/mongoose');
}
const { MongoMemoryServer } = require('mongodb-memory-server');

const root = path.resolve(__dirname, '..');
const script = path.join(root, 'scripts/migrations/migrate-domain.js');
let mongo;
let sourceUri;
let targetUri;
let client;
let source;
let target;

function uriFor(database) {
  const uri = new URL(mongo.getUri());
  uri.pathname = `/${database}`;
  return uri.toString();
}

function runMigration(mode, sourceOverride = sourceUri) {
  const env = {
    ...process.env,
    MIGRATION_SOURCE_URI: sourceOverride,
    MIGRATION_TARGET_URI: targetUri,
  };
  const result = spawnSync(process.execPath, [script, 'announcements', mode], { cwd: root, env, encoding: 'utf8' });
  return result;
}

beforeAll(async () => {
  const localBinary = 'C:/Program Files/MongoDB/Server/8.2/bin/mongod.exe';
  const fs = require('fs');
  mongo = await MongoMemoryServer.create(fs.existsSync(localBinary)
    ? { binary: { systemBinary: localBinary }, instance: { launchTimeout: 30000 } }
    : { instance: { launchTimeout: 30000 } });
  sourceUri = uriFor('legacy_migration_test');
  targetUri = uriFor('announcements_migration_test');
  client = new mongoose.mongo.MongoClient(sourceUri);
  await client.connect();
  source = client.db('legacy_migration_test');
  target = client.db('announcements_migration_test');
}, 60000);

beforeEach(async () => {
  await Promise.all([
    source.collection('announcements').deleteMany({}),
    target.collection('announcements').deleteMany({}),
    target.collection('_migration_journal').deleteMany({}),
  ]);
});

afterAll(async () => {
  if (client) await client.close();
  if (mongo) await mongo.stop();
}, 30000);

describe('local-only migration script', () => {
  it('preserves ObjectIds, applies service defaults, reconciles counts, and is idempotent', async () => {
    const id = new mongoose.Types.ObjectId();
    await source.collection('announcements').insertOne({ _id: id, title: 'Migration rehearsal', content: 'Disposable record', publishedAt: new Date('2026-01-01T00:00:00.000Z') });

    const dryRun = runMigration('--dry-run');
    expect(dryRun.status).toBe(0);
    expect(dryRun.stdout).toMatch(/planned inserts=1/);
    expect(await target.collection('announcements').countDocuments()).toBe(0);

    const applied = runMigration('--apply');
    expect(applied.status).toBe(0);
    const imported = await target.collection('announcements').findOne({ _id: id });
    expect(imported).toMatchObject({ visibility: 'all', isPublished: true });
    expect(String(imported._id)).toBe(String(id));

    const repeated = runMigration('--apply');
    expect(repeated.status).toBe(0);
    expect(repeated.stdout).toMatch(/inserted=0, already present=1/);
    expect((await target.collection('_migration_journal').findOne({ _id: 'announcement-service:announcements:v1' })).insertedIds).toHaveLength(1);
  });

  it('rolls back only rows inserted by migration and rejects remote database URIs', async () => {
    const migratedId = new mongoose.Types.ObjectId();
    const preexistingId = new mongoose.Types.ObjectId();
    const preexisting = { _id: preexistingId, title: 'Already present', content: 'Keep this', visibility: 'all', isPublished: true };
    await source.collection('announcements').insertMany([
      { _id: migratedId, title: 'Migrated', content: 'Remove on rollback' },
      preexisting,
    ]);
    await target.collection('announcements').insertOne(preexisting);

    const applied = runMigration('--apply');
    expect(applied.status).toBe(0);
    const rollback = runMigration('--rollback');
    expect(rollback.status).toBe(0);
    expect(await target.collection('announcements').findOne({ _id: migratedId })).toBeNull();
    expect(await target.collection('announcements').findOne({ _id: preexistingId })).not.toBeNull();

    const remote = runMigration('--apply', 'mongodb+srv://example.invalid/source_migration_test');
    expect(remote.status).not.toBe(0);
    expect(remote.stderr).toMatch(/local disposable database/);
  });
});
