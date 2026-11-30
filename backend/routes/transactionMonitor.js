const express = require('express');

const transactionMonitorRouter = express.Router();

const authenticateToken = require(
  '../middleware/authenticateToken'
);

const authorizeRole = require(
  '../middleware/authorizeRole'
);

const controller = require(
  '../controllers/transactionMonitorController'
);

// Protect every DBMS endpoint.
transactionMonitorRouter.use(
  '/dbms',
  authenticateToken,
  authorizeRole('admin')
);

// Actual database transaction monitoring.
transactionMonitorRouter.get(
  '/dbms/transactions',
  controller.getTransactions
);

transactionMonitorRouter.get(
  '/dbms/transactions/:transactionId',
  controller.getTransactionDetails
);

transactionMonitorRouter.get(
  '/dbms/statistics',
  controller.getStatistics
);

transactionMonitorRouter.get(
  '/dbms/database',
  controller.getDatabaseInformation
);

// Educational schedule analysis.
transactionMonitorRouter.post(
  '/dbms/analyze/conflict',
  controller.analyzeConflict
);

transactionMonitorRouter.post(
  '/dbms/analyze/view',
  controller.analyzeView
);

transactionMonitorRouter.post(
  '/dbms/analyze/locking',
  controller.analyzeLocking
);

transactionMonitorRouter.post(
  '/dbms/analyze/equivalence',
  controller.analyzeEquivalence
);

transactionMonitorRouter.post(
  '/dbms/analyze/schedule',
  controller.analyzeCompleteSchedule
);

module.exports = transactionMonitorRouter;
