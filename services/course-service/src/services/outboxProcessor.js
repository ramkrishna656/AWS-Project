const crypto = require('crypto');
const OutboxEvent = require('../models/OutboxEvent');
const { callService } = require('../utils/internalClient');
const logger = require('../utils/logger');
const { resolveServiceUrl } = require('../config/security');

const SERVICE_URL_MAP = {
  'auth-service': () => resolveServiceUrl('AUTH_SERVICE_URL', 'http://localhost:5001'),
  'student-service': () => resolveServiceUrl('STUDENT_SERVICE_URL', 'http://localhost:5002'),
  'faculty-service': () => resolveServiceUrl('FACULTY_SERVICE_URL', 'http://localhost:5003'),
  'course-service': () => resolveServiceUrl('COURSE_SERVICE_URL', 'http://localhost:5004'),
  'attendance-service': () => resolveServiceUrl('ATTENDANCE_SERVICE_URL', 'http://localhost:5005'),
};

const computeBackoffMs = (attempts) => {
  const baseMs = parseInt(process.env.OUTBOX_BACKOFF_BASE_MS, 10) || 1000;
  const maxMs = parseInt(process.env.OUTBOX_BACKOFF_MAX_MS, 10) || 60000;
  const exp = Math.min(baseMs * Math.pow(2, Math.max(0, attempts - 1)), maxMs);
  const jitter = Math.floor(Math.random() * 250);
  return exp + jitter;
};

const isNonRetryableClientError = (err) =>
  err &&
  typeof err.statusCode === 'number' &&
  err.statusCode >= 400 &&
  err.statusCode < 500 &&
  err.statusCode !== 408 &&
  err.statusCode !== 429;

async function dispatchEvent(eventDoc) {
  const resolver = SERVICE_URL_MAP[eventDoc.targetService];
  if (!resolver) {
    await OutboxEvent.findByIdAndUpdate(eventDoc._id, {
      status: 'failed',
      lastError: `Unknown target service: ${eventDoc.targetService}`,
      $inc: { attempts: 1 },
    });
    return false;
  }

  const baseUrl = resolver();
  const nextAttempts = (eventDoc.attempts || 0) + 1;

  try {
    await callService(baseUrl, eventDoc.path, {
      method: eventDoc.method,
      body: eventDoc.payload,
      requestId: eventDoc.requestId,
      retries: 1,
      headers: {
        'X-Event-Id': eventDoc.eventId,
        'X-Idempotency-Key': eventDoc.eventId,
      },
    });

    await OutboxEvent.findByIdAndUpdate(eventDoc._id, {
      status: 'completed',
      attempts: nextAttempts,
      completedAt: new Date(),
      lastError: '',
    });
    return true;
  } catch (err) {
    const permanent = isNonRetryableClientError(err) || nextAttempts >= eventDoc.maxAttempts;
    const nextRetryAt = new Date(Date.now() + computeBackoffMs(nextAttempts));

    await OutboxEvent.findByIdAndUpdate(eventDoc._id, {
      status: permanent ? 'failed' : 'pending',
      attempts: nextAttempts,
      nextRetryAt,
      lastError: err.message || 'Unknown dispatch error',
    });

    logger.warn(
      `Outbox event ${eventDoc.eventType} -> ${eventDoc.targetService} (${eventDoc.eventId}) ${
        permanent ? 'failed permanently' : `scheduled retry #${nextAttempts}`
      }: ${err.message}`
    );
    return false;
  }
}

async function enqueueAndDispatch(items = []) {
  if (!items.length) return [];
  const docs = await OutboxEvent.insertMany(
    items.map((item) => ({
      eventId: item.eventId || crypto.randomUUID(),
      eventType: item.eventType,
      targetService: item.targetService,
      method: item.method,
      path: item.path,
      payload: item.payload || null,
      requestId: item.requestId || null,
      status: 'processing',
      nextRetryAt: new Date(),
    }))
  );

  await Promise.allSettled(docs.map((doc) => dispatchEvent(doc)));
  return docs.map((d) => d.eventId);
}

async function processPendingEvents({ limit = 20, force = false } = {}) {
  let processed = 0;
  let succeeded = 0;

  for (let i = 0; i < limit; i++) {
    const filter = {
      status: 'pending',
      ...(force ? {} : { nextRetryAt: { $lte: new Date() } }),
    };

    const claimed = await OutboxEvent.findOneAndUpdate(
      filter,
      { $set: { status: 'processing' } },
      { sort: { nextRetryAt: 1, createdAt: 1 }, new: true }
    );

    if (!claimed) break;
    processed++;
    const ok = await dispatchEvent(claimed);
    if (ok) succeeded++;
  }

  return { processed, succeeded };
}

async function getOutboxStats() {
  const [counts, recentPendingOrFailed] = await Promise.all([
    OutboxEvent.aggregate([{ $group: { _id: '$status', count: { $sum: 1 } } }]),
    OutboxEvent.find({ status: { $in: ['pending', 'failed'] } })
      .sort({ createdAt: -1 })
      .limit(20)
      .lean(),
  ]);

  const summary = { pending: 0, processing: 0, completed: 0, failed: 0 };
  for (const row of counts) {
    summary[row._id] = row.count;
  }
  return { summary, events: recentPendingOrFailed };
}

let workerTimer = null;
let isRunning = false;

function startOutboxWorker(intervalMs) {
  if (workerTimer || process.env.NODE_ENV === 'test') return;
  const pollMs = intervalMs || parseInt(process.env.OUTBOX_POLL_INTERVAL_MS, 10) || 5000;
  workerTimer = setInterval(async () => {
    if (isRunning) return;
    isRunning = true;
    try {
      await processPendingEvents();
    } catch (err) {
      logger.error(`Outbox worker poll error: ${err.message}`);
    } finally {
      isRunning = false;
    }
  }, pollMs);
  if (workerTimer.unref) workerTimer.unref();
  logger.info(`Outbox worker started (interval ${pollMs}ms)`);
}

function stopOutboxWorker() {
  if (workerTimer) {
    clearInterval(workerTimer);
    workerTimer = null;
  }
}

module.exports = {
  enqueueAndDispatch,
  processPendingEvents,
  getOutboxStats,
  startOutboxWorker,
  stopOutboxWorker,
  computeBackoffMs,
};
