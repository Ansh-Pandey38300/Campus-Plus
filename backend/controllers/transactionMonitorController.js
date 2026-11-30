const monitorService = require(
  '../services/transactionMonitorService'
);

const {
  analyzeConflictSerializability
} = require(
  '../services/conflictSerializabilityService'
);

const {
  analyzeViewSerializability
} = require(
  '../services/viewSerializabilityService'
);

const {
  analyzeTwoPhaseLocking
} = require(
  '../services/twoPhaseLockingService'
);

const {
  analyzeScheduleEquivalence
} = require(
  '../services/scheduleEquivalenceService'
);

async function getTransactions(req, res, next) {
  try {
    const data = await monitorService.getTransactions(
      req.query.limit
    );

    return res.json({
      success: true,
      data
    });

  } catch (error) {
    next(error);
  }
}

async function getTransactionDetails(req, res, next) {
  try {
    const data =
      await monitorService.getTransactionDetails(
        req.params.transactionId
      );

    if (!data) {
      return res.status(404).json({
        success: false,
        message: 'Transaction not found.'
      });
    }

    return res.json({
      success: true,
      data
    });

  } catch (error) {
    next(error);
  }
}

async function getStatistics(req, res, next) {
  try {
    const data = await monitorService.getStatistics();

    return res.json({
      success: true,
      data
    });

  } catch (error) {
    next(error);
  }
}

async function getDatabaseInformation(req, res, next) {
  try {
    const data =
      await monitorService.getDatabaseInformation();

    return res.json({
      success: true,
      data
    });

  } catch (error) {
    next(error);
  }
}

function validateSchedule(schedule) {
  if (
    !Array.isArray(schedule) ||
    schedule.length === 0 ||
    schedule.length > 200
  ) {
    throw new Error(
      'Schedule must contain between 1 and 200 operations.'
    );
  }

  for (const op of schedule) {
    if (
      !op ||
      typeof op.transactionId !== 'string' ||
      op.transactionId.length > 100 ||
      (
        op.item !== undefined &&
        op.item !== null &&
        (
          typeof op.item !== 'string' ||
          op.item.length > 200
        )
      )
    ) {
      throw new Error('Invalid schedule operation.');
    }
  }
}

function analyzeConflict(req, res) {
  try {
    const { schedule } = req.body || {};

    validateSchedule(schedule);

    const data =
      analyzeConflictSerializability(schedule);

    return res.json({
      success: true,
      mode: 'SIMULATION',
      data
    });

  } catch (error) {
    return res.status(400).json({
      success: false,
      message: error.message
    });
  }
}

function analyzeView(req, res) {
  try {
    const { schedule } = req.body || {};

    validateSchedule(schedule);

    const data =
      analyzeViewSerializability(schedule);

    return res.json({
      success: true,
      mode: 'SIMULATION',
      data
    });

  } catch (error) {
    return res.status(400).json({
      success: false,
      message: error.message
    });
  }
}

function analyzeLocking(req, res) {
  try {
    const { schedule } = req.body || {};

    validateSchedule(schedule);

    const data =
      analyzeTwoPhaseLocking(schedule);

    return res.json({
      success: true,
      mode: 'SIMULATION',
      data
    });

  } catch (error) {
    return res.status(400).json({
      success: false,
      message: error.message
    });
  }
}

function analyzeEquivalence(req, res) {
  try {
    const {
      scheduleA,
      scheduleB
    } = req.body || {};

    validateSchedule(scheduleA);
    validateSchedule(scheduleB);

    const data =
      analyzeScheduleEquivalence(
        scheduleA,
        scheduleB
      );

    return res.json({
      success: true,
      mode: 'SIMULATION',
      data
    });

  } catch (error) {
    return res.status(400).json({
      success: false,
      message: error.message
    });
  }
}

function analyzeCompleteSchedule(req, res) {
  try {
    const { schedule } = req.body || {};

    validateSchedule(schedule);

    const conflict =
      analyzeConflictSerializability(schedule);

    const view =
      analyzeViewSerializability(schedule);

    return res.json({
      success: true,
      mode: 'SIMULATION',
      data: {
        conflict,
        view
      }
    });

  } catch (error) {
    return res.status(400).json({
      success: false,
      message: error.message
    });
  }
}

module.exports = {
  getTransactions,
  getTransactionDetails,
  getStatistics,
  getDatabaseInformation,
  analyzeConflict,
  analyzeView,
  analyzeLocking,
  analyzeEquivalence,
  analyzeCompleteSchedule
};