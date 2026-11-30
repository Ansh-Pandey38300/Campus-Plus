const db = require('../db');

async function getTransactions(limit = 50) {
  const parsed = Number(limit);

  const safeLimit = Number.isSafeInteger(parsed)
    ? Math.min(Math.max(parsed, 1), 200)
    : 50;

  const [rows] = await db.execute(
    `SELECT
       l.id,
       l.transaction_id,
       l.transaction_name,
       l.user_id,
       u.name AS user_name,
       l.connection_id,
       l.isolation_level,
       l.status,
       l.started_at,
       l.ended_at,
       l.duration_ms,
       l.error_message
     FROM db_transaction_logs l
     LEFT JOIN users u ON u.id = l.user_id
     ORDER BY l.id DESC
     LIMIT ?`,
    [safeLimit]
  );

  return rows;
}

async function getTransactionDetails(transactionId) {
  const [transactions] = await db.execute(
    `SELECT
       l.*,
       u.name AS user_name
     FROM db_transaction_logs l
     LEFT JOIN users u ON u.id = l.user_id
     WHERE l.transaction_id = ?
     LIMIT 1`,
    [transactionId]
  );

  if (transactions.length === 0) {
    return null;
  }

  const [operations] = await db.execute(
    `SELECT *
     FROM db_transaction_operations
     WHERE transaction_id = ?
     ORDER BY operation_order ASC`,
    [transactionId]
  );

  const [locks] = await db.execute(
    `SELECT *
     FROM db_lock_events
     WHERE transaction_id = ?
     ORDER BY id ASC`,
    [transactionId]
  );

  return {
    transaction: transactions[0],
    operations,
    locks
  };
}

async function getStatistics() {
  const [summary] = await db.execute(
    `SELECT
       COUNT(*) AS total_transactions,

       COALESCE(SUM(
         status = 'COMMITTED'
       ), 0) AS committed_transactions,

       COALESCE(SUM(
         status = 'ROLLED_BACK'
       ), 0) AS rolled_back_transactions,

       COALESCE(SUM(
         status = 'ACTIVE'
       ), 0) AS active_transactions,

       COALESCE(SUM(
         status = 'UNKNOWN'
       ), 0) AS unknown_transactions,

       COALESCE(
         ROUND(AVG(duration_ms), 2), 0
       ) AS average_duration_ms

     FROM db_transaction_logs`
  );

  const [operations] = await db.execute(
    `SELECT
       operation_type,
       COUNT(*) AS total
     FROM db_transaction_operations
     GROUP BY operation_type
     ORDER BY total DESC`
  );

  const [locks] = await db.execute(
    `SELECT
       lock_type,
       event_type,
       COUNT(*) AS total
     FROM db_lock_events
     GROUP BY lock_type, event_type`
  );

  const [transactionTypes] = await db.execute(
    `SELECT
       transaction_name,
       COUNT(*) AS total,
       COALESCE(SUM(
         status = 'COMMITTED'
       ), 0) AS committed,
       COALESCE(SUM(
         status = 'ROLLED_BACK'
       ), 0) AS rolled_back
     FROM db_transaction_logs
     GROUP BY transaction_name
     ORDER BY total DESC`
  );

  return {
    summary: summary[0],
    operations,
    locks,
    transactionTypes
  };
}

async function getDatabaseInformation() {
  const [rows] = await db.execute(
    `SELECT
       VERSION() AS mysql_version,
       DATABASE() AS database_name,
       @@transaction_isolation AS isolation_level,
       @@autocommit AS autocommit_status`
  );

  return rows[0];
}

module.exports = {
  getTransactions,
  getTransactionDetails,
  getStatistics,
  getDatabaseInformation
};
