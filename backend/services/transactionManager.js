const db = require('../db');
const { randomUUID } = require('crypto');
const { performance } = require('perf_hooks');
const transactionLogModel =
  require('../models/transactionLogModel');

async function runTransaction(
  work,
  {
    name = 'DATABASE_TRANSACTION',
    userId = null
  } = {}
) {
  const connection = await db.getConnection();

  const start = performance.now();

  const trace = {
    id: randomUUID(),
    name,
    userId,
    connectionId: null,
    isolationLevel: null,
    status: 'UNKNOWN',
    startedAt: new Date(),
    endedAt: null,
    duration: null,
    error: null,
    operations: [],
    locks: []
  };

  const acquiredLocks = [];

  let started = false;
  let commitAttempted = false;
  let destroyed = false;

  function record(type, description, extra = {}) {
    trace.operations.push({
      order: trace.operations.length + 1,
      type,
      description,
      time: new Date(),
      ...extra
    });
  }

  function lockEvent(
    table,
    recordId,
    lockType,
    eventType,
    duration = null
  ) {
    trace.locks.push({
      table,
      recordId,
      lockType,
      eventType,
      duration,
      time: new Date()
    });
  }

  function releaseObservedLocks() {
    for (const lock of acquiredLocks) {
      lockEvent(
        lock.table,
        lock.recordId,
        lock.lockType,
        'RELEASED'
      );
    }
  }

  const monitoredConnection = new Proxy(connection, {
    get(target, property) {
      if (
        property !== 'execute' &&
        property !== 'query'
      ) {
        const value = Reflect.get(
          target,
          property,
          target
        );

        return typeof value === 'function'
          ? value.bind(target)
          : value;
      }

      return async function (...args) {
        const sql = typeof args[0] === 'string'
          ? args[0]
          : args[0]?.sql || '';

        const normalized = sql.trim();

        const command = normalized
          .split(/\s+/)[0]
          .toUpperCase();

        const tableMatch = normalized.match(
          /\b(?:FROM|INTO|UPDATE)\s+`?([a-zA-Z_][a-zA-Z0-9_]*)`?/i
        );

        const table = tableMatch?.[1] || null;

        const typeMap = {
          SELECT: 'READ',
          INSERT: 'INSERT',
          UPDATE: 'UPDATE',
          DELETE: 'DELETE'
        };

        const type = typeMap[command];

        const exclusive =
          /\bFOR\s+UPDATE\b/i.test(normalized);

        const shared =
          /\bFOR\s+SHARE\b/i.test(normalized) ||
          /\bLOCK\s+IN\s+SHARE\s+MODE\b/i.test(normalized);

        const lockType = exclusive
          ? 'EXCLUSIVE'
          : shared
            ? 'SHARED'
            : null;

        const queryStart = performance.now();

        if (lockType) {
          lockEvent(
            table,
            null,
            lockType,
            'REQUESTED'
          );
        }

        try {
          const result = await target[property](...args);

          const duration =
            performance.now() - queryStart;

          const rows = result[0];

          if (lockType && Array.isArray(rows)) {
            for (const row of rows) {
              const recordId = row.id == null
                ? null
                : String(row.id);

              lockEvent(
                table,
                recordId,
                lockType,
                'ACQUIRED',
                duration
              );

              acquiredLocks.push({
                table,
                recordId,
                lockType
              });
            }
          }

          if (type) {
            if (
              type === 'READ' &&
              Array.isArray(rows) &&
              rows.length > 0
            ) {
              for (const row of rows) {
                record(
                  type,
                  `SELECT completed on ${table || 'database'}`,
                  {
                    table,
                    recordId: row.id == null
                      ? null
                      : String(row.id)
                  }
                );
              }
            } else {
              record(
                type,
                `${command} completed on ${table || 'database'}`,
                {
                  table,
                  recordId:
                    type === 'INSERT' && rows?.insertId
                      ? String(rows.insertId)
                      : null
                }
              );
            }
          }

          return result;

        } catch (error) {
          record(
            'ERROR',
            `${command || 'SQL'} operation failed`,
            { table }
          );

          if (lockType) {
            lockEvent(
              table,
              null,
              lockType,
              'FAILED',
              performance.now() - queryStart
            );
          }

          throw error;
        }
      };
    }
  });

  try {
    const [metadata] = await connection.query(
      `SELECT
        CONNECTION_ID() AS connection_id,
        @@transaction_isolation AS isolation_level`
    );

    trace.connectionId = metadata[0].connection_id;

    trace.isolationLevel =
      metadata[0].isolation_level;

    await connection.beginTransaction();

    started = true;
    trace.status = 'ACTIVE';

    record('BEGIN', 'Database transaction started');

    const result = await work(monitoredConnection);

    commitAttempted = true;

    await connection.commit();

    trace.status = 'COMMITTED';

    record('COMMIT', 'Transaction committed successfully');

    releaseObservedLocks();

    return result;

  } catch (error) {
    trace.error = String(
      error.code ||
      (Number.isInteger(error.statusCode)
        ? `HTTP_${error.statusCode}`
        : 'TRANSACTION_ERROR')
    ).slice(0, 100);

    if (started) {
      try {
        await connection.rollback();

        trace.status = commitAttempted
          ? 'UNKNOWN'
          : 'ROLLED_BACK';

        record(
          'ROLLBACK',
          'Rollback command completed'
        );

        releaseObservedLocks();

      } catch {
        trace.status = 'UNKNOWN';

        record(
          'ERROR',
          'Transaction outcome could not be confirmed'
        );

        connection.destroy();
        destroyed = true;
      }
    }

    throw error;

  } finally {
    trace.endedAt = new Date();

    trace.duration =
      performance.now() - start;

    if (!destroyed) {
      connection.release();
    }

    try {
      await transactionLogModel.saveTrace(trace);
    } catch (loggingError) {
      console.error(
        'Transaction logging failed:',
        loggingError.code || 'LOG_ERROR'
      );
    }
  }
}

module.exports = { runTransaction };