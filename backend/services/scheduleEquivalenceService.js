function normalizeSchedule(schedule) {
  if (!Array.isArray(schedule)) {
    throw new Error('Schedule must be an array.');
  }

  if (schedule.length > 200) {
    throw new Error('Maximum 200 operations allowed.');
  }

  const counters = new Map();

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

    const count =
      (counters.get(op.transactionId) || 0) + 1;

    counters.set(op.transactionId, count);

    return {
      transactionId: op.transactionId,
      type: op.type,
      item: op.item,
      operationId: JSON.stringify([
        op.transactionId,
        count
      ])
    };
  });
}

function haveSameOperations(first, second) {
  if (first.length !== second.length) {
    return false;
  }

  const secondMap = new Map(
    second.map(op => [op.operationId, op])
  );

  return first.every(op => {
    const other = secondMap.get(op.operationId);

    return (
      other &&
      op.transactionId === other.transactionId &&
      op.type === other.type &&
      op.item === other.item
    );
  });
}

function getConflictPairs(schedule) {
  const pairs = new Set();

  for (let i = 0; i < schedule.length; i++) {
    for (let j = i + 1; j < schedule.length; j++) {
      const first = schedule[i];
      const second = schedule[j];

      if (
        first.transactionId !== second.transactionId &&
        first.item === second.item &&
        (
          first.type === 'WRITE' ||
          second.type === 'WRITE'
        )
      ) {
        pairs.add(JSON.stringify([
          first.operationId,
          second.operationId
        ]));
      }
    }
  }

  return pairs;
}

function getViewRelationships(schedule) {
  const writers = new Map();
  const reads = new Map();

  for (const op of schedule) {
    if (op.type === 'READ') {
      reads.set(
        op.operationId,
        writers.get(op.item)?.operationId || null
      );
    } else {
      writers.set(op.item, {
        operationId: op.operationId,
        transactionId: op.transactionId
      });
    }
  }

  return {
    reads,
    finalWriters: new Map(
      Array.from(writers.entries())
        .map(([item, writer]) => [
          item,
          writer.transactionId
        ])
    )
  };
}

function compareMaps(first, second) {
  if (first.size !== second.size) {
    return false;
  }

  for (const [key, value] of first) {
    if (!second.has(key) || second.get(key) !== value) {
      return false;
    }
  }

  return true;
}

function analyzeScheduleEquivalence(scheduleA, scheduleB) {
  const first = normalizeSchedule(scheduleA);
  const second = normalizeSchedule(scheduleB);

  const sameOperations =
    haveSameOperations(first, second);

  if (!sameOperations) {
    return {
      sameOperations: false,
      isConflictEquivalent: false,
      isViewEquivalent: false,
      message:
        'Schedules must contain the same transaction operations in the same internal transaction order.'
    };
  }

  const firstConflicts = getConflictPairs(first);
  const secondConflicts = getConflictPairs(second);

  const isConflictEquivalent =
    firstConflicts.size === secondConflicts.size &&
    Array.from(firstConflicts).every(
      pair => secondConflicts.has(pair)
    );

  const firstView = getViewRelationships(first);
  const secondView = getViewRelationships(second);

  const sameReadRelationships = compareMaps(
    firstView.reads,
    secondView.reads
  );

  const sameFinalWriters = compareMaps(
    firstView.finalWriters,
    secondView.finalWriters
  );

  return {
    sameOperations: true,
    isConflictEquivalent,
    isViewEquivalent:
      sameReadRelationships && sameFinalWriters,

    sameReadRelationships,
    sameFinalWriters,

    conflictCountA: firstConflicts.size,
    conflictCountB: secondConflicts.size
  };
}

module.exports = {
  analyzeScheduleEquivalence
};