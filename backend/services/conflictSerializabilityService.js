function analyzeConflictSerializability(schedule) {
  if (!Array.isArray(schedule)) {
    throw new Error('Schedule must be an array.');
  }

  const operations = schedule.map((op, index) => {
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
      item: op.item
    };
  });

  const transactions = [
    ...new Set(
      operations.map(op => op.transactionId)
    )
  ];

  const graph = new Map();
  const indegree = new Map();
  const conflicts = [];
  const edges = [];

  for (const transaction of transactions) {
    graph.set(transaction, new Set());
    indegree.set(transaction, 0);
  }

  // Identify conflicting operations.
  for (let i = 0; i < operations.length; i++) {
    for (let j = i + 1; j < operations.length; j++) {
      const first = operations[i];
      const second = operations[j];

      if (
        first.transactionId === second.transactionId
      ) {
        continue;
      }

      if (first.item !== second.item) {
        continue;
      }

      if (
        first.type === 'READ' &&
        second.type === 'READ'
      ) {
        continue;
      }

      conflicts.push({
        firstOperation: i + 1,
        secondOperation: j + 1,
        from: first.transactionId,
        to: second.transactionId,
        item: first.item,
        conflictType:
          `${first.type}-${second.type}`
      });

      if (
        !graph.get(first.transactionId)
          .has(second.transactionId)
      ) {
        graph.get(first.transactionId)
          .add(second.transactionId);

        indegree.set(
          second.transactionId,
          indegree.get(second.transactionId) + 1
        );

        edges.push({
          source: first.transactionId,
          target: second.transactionId
        });
      }
    }
  }

  // Topological sorting using Kahn's algorithm.
  const queue = [];
  const serialOrder = [];

  for (const transaction of transactions) {
    if (indegree.get(transaction) === 0) {
      queue.push(transaction);
    }
  }

  let front = 0;

  while (front < queue.length) {
    const current = queue[front++];

    serialOrder.push(current);

    for (const next of graph.get(current)) {
      indegree.set(
        next,
        indegree.get(next) - 1
      );

      if (indegree.get(next) === 0) {
        queue.push(next);
      }
    }
  }

  const isConflictSerializable =
    serialOrder.length === transactions.length;

  // Check whether transaction operations interleave.
  const completedBlocks = new Set();

  let previousTransaction = null;
  let isSerial = true;

  for (const op of operations) {
    if (
      op.transactionId !== previousTransaction
    ) {
      if (
        completedBlocks.has(op.transactionId)
      ) {
        isSerial = false;
      }

      if (previousTransaction !== null) {
        completedBlocks.add(previousTransaction);
      }

      previousTransaction = op.transactionId;
    }
  }

  return {
    transactionCount: transactions.length,
    operationCount: operations.length,

    scheduleType: isSerial
      ? 'SERIAL'
      : 'NON_SERIAL',

    isSerial,
    isConflictSerializable,

    hasCycle: !isConflictSerializable,

    equivalentSerialOrder:
      isConflictSerializable
        ? serialOrder
        : null,

    conflicts,

    precedenceGraph: {
      nodes: transactions.map(id => ({
        id,
        label: id
      })),

      edges
    }
  };
}

module.exports = {
  analyzeConflictSerializability
};