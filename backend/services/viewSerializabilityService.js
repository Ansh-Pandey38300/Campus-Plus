const {
  analyzeConflictSerializability
} = require('./conflictSerializabilityService');

const MAX_TRANSACTIONS = 7;
const MAX_OPERATIONS = 200;

// Validate and normalize a schedule.
function normalizeSchedule(schedule) {
  if (!Array.isArray(schedule)) {
    throw new Error('Schedule must be an array.');
  }

  if (schedule.length > MAX_OPERATIONS) {
    throw new Error('Maximum 200 operations are supported.');
  }

  return schedule.map((op, index) => {
    if (
      !op ||
      typeof op.transactionId !== 'string' ||
      !op.transactionId.trim() ||
      !['READ', 'WRITE'].includes(op.type) ||
      typeof op.item !== 'string' ||
      !op.item.trim()
    ) {
      throw new Error(`Invalid operation at index ${index}`);
    }

    return {
      transactionId: op.transactionId,
      type: op.type,
      item: op.item,
      operationId: index + 1
    };
  });
}

// Identify initial reads, updated reads, blind writes
// and final writes.
function analyzeReadWriteRelationships(operations) {
  const lastWriter = new Map();
  const readItems = new Map();

  const initialReads = [];
  const updatedReads = [];
  const blindWrites = [];
  const readRelationships = [];

  for (const op of operations) {
    const transactionId = op.transactionId;
    const item = op.item;

    if (!readItems.has(transactionId)) {
      readItems.set(transactionId, new Set());
    }

    if (op.type === 'READ') {
      const writer = lastWriter.get(item);

      const relationship = {
        operationId: op.operationId,
        transactionId,
        item,
        sourceTransaction: writer
          ? writer.transactionId
          : null,
        sourceOperation: writer
          ? writer.operationId
          : null,
        readType: writer
          ? 'UPDATED_READ'
          : 'INITIAL_READ'
      };

      readRelationships.push(relationship);

      if (writer) {
        updatedReads.push(relationship);
      } else {
        initialReads.push(relationship);
      }

      readItems.get(transactionId).add(item);
    }

    if (op.type === 'WRITE') {
      if (!readItems.get(transactionId).has(item)) {
        blindWrites.push({
          operationId: op.operationId,
          transactionId,
          item
        });
      }

      lastWriter.set(item, {
        transactionId,
        operationId: op.operationId
      });
    }
  }

  const finalWrites = Array.from(
    lastWriter.entries()
  ).map(([item, writer]) => ({
    item,
    transactionId: writer.transactionId,
    operationId: writer.operationId
  }));

  return {
    initialReads,
    updatedReads,
    blindWrites,
    finalWrites,
    readRelationships
  };
}

// Compare the read-from relationships and final writers
// of two schedules containing the same operations.
function areRelationshipsEquivalent(first, second) {
  if (
    first.readRelationships.length !==
    second.readRelationships.length
  ) {
    return false;
  }

  const secondReads = new Map(
    second.readRelationships.map(read => [
      read.operationId,
      read
    ])
  );

  for (const read of first.readRelationships) {
    const other = secondReads.get(read.operationId);

    if (!other) {
      return false;
    }

    if (
      read.transactionId !== other.transactionId ||
      read.item !== other.item ||
      read.sourceTransaction !== other.sourceTransaction ||
      read.sourceOperation !== other.sourceOperation
    ) {
      return false;
    }
  }

  if (
    first.finalWrites.length !==
    second.finalWrites.length
  ) {
    return false;
  }

  const secondWrites = new Map(
    second.finalWrites.map(write => [
      write.item,
      write
    ])
  );

  for (const write of first.finalWrites) {
    const other = secondWrites.get(write.item);

    if (
      !other ||
      write.transactionId !== other.transactionId
    ) {
      return false;
    }
  }

  return true;
}

// Build a serial schedule while preserving
// each transaction's internal operation order.
function buildSerialSchedule(operations, order) {
  const grouped = new Map();

  for (const op of operations) {
    if (!grouped.has(op.transactionId)) {
      grouped.set(op.transactionId, []);
    }

    grouped.get(op.transactionId).push(op);
  }

  return order.flatMap(
    transactionId => grouped.get(transactionId) || []
  );
}

// Generate permutations one at a time.
function* generatePermutations(items, prefix = []) {
  if (items.length === 0) {
    yield prefix;
    return;
  }

  for (let i = 0; i < items.length; i++) {
    const remaining = [
      ...items.slice(0, i),
      ...items.slice(i + 1)
    ];

    yield* generatePermutations(
      remaining,
      [...prefix, items[i]]
    );
  }
}

// Main view serializability algorithm.
function analyzeViewSerializability(schedule) {
  const operations = normalizeSchedule(schedule);

  const transactions = [
    ...new Set(
      operations.map(op => op.transactionId)
    )
  ];

  const relationships =
    analyzeReadWriteRelationships(operations);

  const conflictAnalysis =
    analyzeConflictSerializability(operations);

  let equivalentSerialOrder = null;
  let equivalentSerialSchedule = null;
  let testedSchedules = 0;

  // Every conflict-serializable schedule is also
  // view serializable.
  if (conflictAnalysis.isConflictSerializable) {
    equivalentSerialOrder =
      conflictAnalysis.equivalentSerialOrder;

    equivalentSerialSchedule = buildSerialSchedule(
      operations,
      equivalentSerialOrder
    );

    return {
      analysisStatus: 'COMPLETE',
      transactionCount: transactions.length,
      operationCount: operations.length,
      scheduleType: conflictAnalysis.scheduleType,
      isConflictSerializable: true,
      isViewSerializable: true,
      equivalentSerialOrder,
      equivalentSerialSchedule,
      testedSchedules,
      analysisMethod: 'CONFLICT_SERIALIZABILITY',
      ...relationships
    };
  }

  // Prevent factorial search from becoming too expensive.
  if (transactions.length > MAX_TRANSACTIONS) {
    return {
      analysisStatus: 'LIMIT_EXCEEDED',
      transactionCount: transactions.length,
      operationCount: operations.length,
      scheduleType: conflictAnalysis.scheduleType,
      isConflictSerializable: false,
      isViewSerializable: null,
      equivalentSerialOrder: null,
      equivalentSerialSchedule: null,
      testedSchedules,
      analysisMethod: 'BOUNDED_SEARCH',
      message:
        'Exhaustive analysis supports at most 7 transactions.',
      ...relationships
    };
  }

  // Test possible serial transaction orders.
  for (const order of generatePermutations(transactions)) {
    testedSchedules++;

    const serialSchedule = buildSerialSchedule(
      operations,
      order
    );

    const serialRelationships =
      analyzeReadWriteRelationships(serialSchedule);

    if (
      areRelationshipsEquivalent(
        relationships,
        serialRelationships
      )
    ) {
      equivalentSerialOrder = order;
      equivalentSerialSchedule = serialSchedule;
      break;
    }
  }

  return {
    analysisStatus: 'COMPLETE',
    transactionCount: transactions.length,
    operationCount: operations.length,
    scheduleType: conflictAnalysis.scheduleType,
    isConflictSerializable: false,
    isViewSerializable: equivalentSerialOrder !== null,
    equivalentSerialOrder,
    equivalentSerialSchedule,
    testedSchedules,
    analysisMethod: 'PERMUTATION_SEARCH',
    ...relationships
  };
}

module.exports = {
  analyzeViewSerializability
};