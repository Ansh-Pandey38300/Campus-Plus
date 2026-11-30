const db = require('../db');

async function saveTrace(trace) {
  const connection = await db.getConnection();

  try {
    await connection.beginTransaction();

    await connection.execute(
      `INSERT INTO db_transaction_logs (
        transaction_id,
        transaction_name,
        user_id,
        connection_id,
        isolation_level,
        status,
        started_at,
        ended_at,
        duration_ms,
        error_message
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        trace.id,
        trace.name,
        trace.userId,
        trace.connectionId,
        trace.isolationLevel,
        trace.status,
        trace.startedAt,
        trace.endedAt,
        trace.duration,
        trace.error
      ]
    );

    for (const event of trace.operations) {
      await connection.execute(
        `INSERT INTO db_transaction_operations (
          transaction_id,
          operation_order,
          operation_type,
          table_name,
          record_id,
          attribute_name,
          old_value,
          new_value,
          description,
          executed_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          trace.id,
          event.order,
          event.type,
          event.table || null,
          event.recordId || null,
          event.attribute || null,
          event.oldValue == null
            ? null
            : JSON.stringify(event.oldValue),
          event.newValue == null
            ? null
            : JSON.stringify(event.newValue),
          event.description,
          event.time
        ]
      );
    }

    for (const event of trace.locks) {
      await connection.execute(
        `INSERT INTO db_lock_events (
          transaction_id,
          table_name,
          record_id,
          lock_type,
          event_type,
          event_time,
          wait_duration_ms
        ) VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [
          trace.id,
          event.table || null,
          event.recordId || null,
          event.lockType,
          event.eventType,
          event.time,
          event.duration ?? null
        ]
      );
    }

    await connection.commit();

  } catch (error) {
    try {
      await connection.rollback();
    } catch {
      connection.destroy();
    }

    throw error;

  } finally {
    connection.release();
  }
}

module.exports = { saveTrace };