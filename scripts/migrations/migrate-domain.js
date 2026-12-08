const path = require('path');
const util = require('util');
let mongoose;
try {
  mongoose = require('mongoose');
} catch {
  mongoose = require('../../services/auth-service/node_modules/mongoose');
}

const domains = {
  auth: { service: 'auth-service', collection: 'users', model: 'User' },
  students: { service: 'student-service', collection: 'students', model: 'Student' },
  faculty: { service: 'faculty-service', collection: 'faculties', model: 'Faculty' },
  courses: { service: 'course-service', collection: 'courses', model: 'Course' },
  attendance: { service: 'attendance-service', collection: 'attendances', model: 'Attendance' },
  announcements: { service: 'announcement-service', collection: 'announcements', model: 'Announcement' },
};

function parseLocalTestUri(name) {
  const raw = process.env[name];
  if (!raw) throw new Error(`${name} is required.`);
  let url;
  try { url = new URL(raw); } catch { throw new Error(`${name} must be a valid MongoDB URI.`); }
  const host = url.hostname.toLowerCase();
  const database = url.pathname.replace(/^\//, '').split('/')[0];
  if (!['mongodb:', 'mongodb+srv:'].includes(url.protocol)) throw new Error(`${name} must use MongoDB.`);
  if (url.protocol === 'mongodb+srv:' || !['localhost', '127.0.0.1', '::1'].includes(host)) {
    throw new Error(`${name} must point to a local disposable database.`);
  }
  if (!database.endsWith('_migration_test')) throw new Error(`${name} database name must end with _migration_test.`);
  return { raw, host, database };
}

function normalized(value) {
  if (value instanceof Date) return { $date: value.toISOString() };
  if (value && typeof value.toHexString === 'function') return { $oid: value.toHexString() };
  if (Buffer.isBuffer(value)) return { $binary: value.toString('base64') };
  if (Array.isArray(value)) return value.map(normalized);
  if (value && typeof value === 'object') {
    return Object.fromEntries(Object.keys(value).sort().map((key) => [key, normalized(value[key])]));
  }
  return value;
}

function transform(domain, document) {
  const copy = { ...document };
  if (domain === 'announcements') {
    if (copy.visibility === undefined) copy.visibility = 'all';
    if (copy.isPublished === undefined) copy.isPublished = true;
  }
  if (domain === 'courses' && copy.enrolledStudents === undefined) copy.enrolledStudents = [];
  return copy;
}

async function run(domain, mode) {
  const spec = domains[domain];
  if (!spec) throw new Error(`Unknown domain: ${domain}`);
  const source = parseLocalTestUri('MIGRATION_SOURCE_URI');
  const target = parseLocalTestUri('MIGRATION_TARGET_URI');
  if (source.host === target.host && source.database === target.database) throw new Error('Source and target databases must differ.');

  const sourceClient = new mongoose.mongo.MongoClient(source.raw);
  const targetClient = new mongoose.mongo.MongoClient(target.raw);
  const journalId = `${spec.service}:${spec.collection}:v1`;
  try {
    await Promise.all([sourceClient.connect(), targetClient.connect()]);
    const sourceDb = sourceClient.db(source.database);
    const targetDb = targetClient.db(target.database);
    const from = sourceDb.collection(spec.collection);
    const to = targetDb.collection(spec.collection);
    const journal = targetDb.collection('_migration_journal');

    if (mode === 'rollback') {
      const record = await journal.findOne({ _id: journalId });
      if (!record) throw new Error(`No rollback journal exists for ${domain}.`);
      const ids = record.insertedIds || [];
      if (ids.length) await to.deleteMany({ _id: { $in: ids } });
      await journal.deleteOne({ _id: journalId });
      const remaining = await to.countDocuments({ _id: { $in: ids } });
      if (remaining !== 0) throw new Error('Rollback reconciliation failed; some migrated IDs remain.');
      process.stdout.write(`${domain}: rolled back ${ids.length} inserted records; verified ${remaining} migrated IDs remain.\n`);
      return;
    }

    const sourceDocs = await from.find({}).toArray();
    const sourceIds = sourceDocs.map((doc) => doc._id);
    const plan = [];
    let alreadyPresent = 0;
    for (const original of sourceDocs) {
      const copy = transform(domain, original);
      const existing = await to.findOne({ _id: original._id });
      if (existing) {
        if (!util.isDeepStrictEqual(normalized(existing), normalized(copy))) {
          throw new Error(`Conflicting target record for source ObjectId ${String(original._id)}.`);
        }
        alreadyPresent += 1;
      } else {
        plan.push(copy);
      }
    }

    if (mode === 'dry-run') {
      process.stdout.write(`${domain}: source=${sourceDocs.length}, matching target IDs=${alreadyPresent}, planned inserts=${plan.length}. No writes made.\n`);
      return;
    }

    const priorJournal = await journal.findOne({ _id: journalId });
    const insertedIds = [...new Map([...(priorJournal?.insertedIds || []), ...plan.map((doc) => doc._id)].map((id) => [String(id), id])).values()];
    await journal.updateOne(
      { _id: journalId },
      { $set: { domain, collection: spec.collection, sourceIds, insertedIds, startedAt: priorJournal?.startedAt || new Date() } },
      { upsert: true }
    );
    if (plan.length) await to.insertMany(plan, { ordered: true });

    const verified = await to.find({ _id: { $in: sourceIds } }).toArray();
    const verifiedById = new Map(verified.map((doc) => [String(doc._id), doc]));
    const mismatches = sourceDocs.filter((doc) => {
      const actual = verifiedById.get(String(doc._id));
      return !actual || !util.isDeepStrictEqual(normalized(actual), normalized(transform(domain, doc)));
    });
    if (mismatches.length) throw new Error(`Record reconciliation failed: ${mismatches.length} source IDs did not match the target.`);

    process.stdout.write(`${domain}: source=${sourceDocs.length}, target IDs verified=${verified.length}, inserted=${plan.length}, already present=${alreadyPresent}.\n`);
  } finally {
    await Promise.allSettled([sourceClient.close(), targetClient.close()]);
  }
}

const [domain, modeArg] = process.argv.slice(2);
const mode = modeArg === '--apply' ? 'apply' : modeArg === '--rollback' ? 'rollback' : 'dry-run';
run(domain, mode).catch((error) => {
  process.stderr.write(`Migration stopped: ${error.message}\n`);
  process.exitCode = 1;
});
