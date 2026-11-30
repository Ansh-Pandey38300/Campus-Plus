const VALID_TYPES = new Set([
  'BEGIN',
  'LOCK_S',
  'LOCK_X',
  'READ',
  'WRITE',
  'UNLOCK',
  'COMMIT',
  'ROLLBACK'
]);

function analyzeTwoPhaseLocking(schedule) {
  if (!Array.isArray(schedule)) {
    throw new Error('Schedule must be an array.');
  }

  if (schedule.length > 200) {
    throw new Error('Maximum 200 operations allowed.');
  }

  const transactions = new Map();
  const lockTable = new Map();
  const timeline = [];
  const pending = new Map();
  const deadlockEvents = [];
  const violations = [];
  const strictViolations = [];
  const rigorousViolations = [];

  function waitGraph() {
    const edges = [];

    for (const [id, request] of pending) {
      for (const [holder, mode] of getHolders(request.item)) {
        if (
          holder !== id &&
          (
            request.mode === 'EXCLUSIVE' ||
            mode === 'EXCLUSIVE'
          )
        ) {
          edges.push({
            source: id,
            target: holder,
            item: request.item
          });
        }
      }
    }

    const nodes = [...transactions.values()]
      .filter(t => t.status === 'ACTIVE')
      .map(t => t.id);

    const visiting = new Set();
    const done = new Set();
    const stack = [];

    let cycle = null;

    function visit(id) {
      if (visiting.has(id)) {
        cycle = [
          ...stack.slice(stack.indexOf(id)),
          id
        ];

        return true;
      }

      if (done.has(id)) {
        return false;
      }

      visiting.add(id);
      stack.push(id);

      for (const edge of edges) {
        if (
          edge.source === id &&
          visit(edge.target)
        ) {
          return true;
        }
      }

      stack.pop();
      visiting.delete(id);
      done.add(id);

      return false;
    }

    for (const id of nodes) {
      if (visit(id)) break;
    }

    return {
      nodes,
      edges,
      cycle,
      hasDeadlock: !!cycle,

      pending: [...pending].map(
        ([transactionId, request]) => ({
          transactionId,
          ...request
        })
      )
    };
  }

  function getTransaction(id) {
    if (!transactions.has(id)) {
      transactions.set(id, {
        id,
        phase: 'GROWING',
        status: 'ACTIVE',
        locks: new Map(),
        lockPoint: null,
        shrinkingStartedAt: null,
        operations: 0
      });
    }

    return transactions.get(id);
  }

  function getHolders(item) {
    if (!lockTable.has(item)) {
      lockTable.set(item, new Map());
    }

    return lockTable.get(item);
  }

  function snapshotLocks() {
    return Array.from(lockTable.entries())
      .filter(([, holders]) => holders.size > 0)
      .map(([item, holders]) => ({
        item,

        holders: Array.from(holders.entries())
          .map(([transactionId, lockType]) => ({
            transactionId,
            lockType
          }))
      }));
  }

  function addViolation(step, transactionId, message) {
    violations.push({
      step,
      transactionId,
      message
    });
  }

  for (let i = 0; i < schedule.length; i++) {
    const op = schedule[i];
    const step = i + 1;

    if (
      !op ||
      typeof op.transactionId !== 'string' ||
      !op.transactionId.trim() ||
      !VALID_TYPES.has(op.type)
    ) {
      throw new Error(
        `Invalid operation at step ${step}`
      );
    }

    const { transactionId, type } = op;
    const item = op.item || null;

    if (
      [
        'LOCK_S',
        'LOCK_X',
        'READ',
        'WRITE',
        'UNLOCK'
      ].includes(type) &&
      (
        typeof item !== 'string' ||
        !item.trim()
      )
    ) {
      throw new Error(
        `Missing item at step ${step}`
      );
    }

    const existed = transactions.has(transactionId);
    const transaction = getTransaction(transactionId);

    transaction.operations++;

    let result = 'SUCCESS';
    let message = '';
    let blockedBy = [];

    if (transaction.status !== 'ACTIVE') {
      result = 'VIOLATION';

      message = 'Transaction has already ended.';

      addViolation(
        step,
        transactionId,
        message
      );

    } else if (
      pending.has(transactionId) &&
      type !== 'ROLLBACK' &&
      !(
        type === pending.get(transactionId).type &&
        item === pending.get(transactionId).item
      )
    ) {
      result = 'VIOLATION';

      message =
        'Transaction is blocked: retry its pending lock or roll back.';

      addViolation(
        step,
        transactionId,
        message
      );

    } else if (type === 'BEGIN') {
      if (existed) {
        result = 'VIOLATION';

        message = 'Transaction has already started.';

        addViolation(
          step,
          transactionId,
          message
        );

      } else {
        message = 'Transaction started.';
      }

    } else if (
      type === 'LOCK_S' ||
      type === 'LOCK_X'
    ) {
      const requestedType = type === 'LOCK_S'
        ? 'SHARED'
        : 'EXCLUSIVE';

      const existingLock =
        transaction.locks.get(item);

      if (
        existingLock === 'EXCLUSIVE' ||
        existingLock === requestedType
      ) {
        message = 'Required lock is already held.';

      } else if (
        transaction.phase === 'SHRINKING'
      ) {
        result = 'VIOLATION';

        message =
          'Cannot acquire or upgrade locks during shrinking phase.';

        addViolation(
          step,
          transactionId,
          message
        );

      } else {
        const holders = getHolders(item);

        for (const [holderId, holderType] of holders) {
          if (holderId === transactionId) {
            continue;
          }

          if (
            requestedType === 'EXCLUSIVE' ||
            holderType === 'EXCLUSIVE'
          ) {
            blockedBy.push(holderId);
          }
        }

        if (blockedBy.length > 0) {
          pending.set(transactionId, {
            item,
            type,
            mode: requestedType
          });

          result = 'WAITING';

          message =
            `Lock request blocked by ${blockedBy.join(', ')}.`;

        } else {
          pending.delete(transactionId);

          holders.set(
            transactionId,
            requestedType
          );

          transaction.locks.set(
            item,
            requestedType
          );

          transaction.lockPoint = step;

          message = existingLock
            ? `Lock upgraded to ${requestedType}.`
            : `${requestedType} lock acquired.`;
        }
      }

    } else if (type === 'READ') {
      const heldLock =
        transaction.locks.get(item);

      if (
        heldLock !== 'SHARED' &&
        heldLock !== 'EXCLUSIVE'
      ) {
        result = 'VIOLATION';

        message =
          'READ requires a shared or exclusive lock.';

        addViolation(
          step,
          transactionId,
          message
        );

      } else {
        message = `Read ${item} successfully.`;
      }

    } else if (type === 'WRITE') {
      const heldLock =
        transaction.locks.get(item);

      if (heldLock !== 'EXCLUSIVE') {
        result = 'VIOLATION';

        message =
          'WRITE requires an exclusive lock.';

        addViolation(
          step,
          transactionId,
          message
        );

      } else {
        message = `Write ${item} successfully.`;
      }

    } else if (type === 'UNLOCK') {
      const heldLock =
        transaction.locks.get(item);

      if (!heldLock) {
        result = 'VIOLATION';

        message =
          'Cannot release a lock that is not held.';

        addViolation(
          step,
          transactionId,
          message
        );

      } else {
        if (heldLock === 'EXCLUSIVE') {
          strictViolations.push({
            step,
            transactionId,
            item,

            message:
              'Exclusive lock released before transaction end.'
          });
        }

        rigorousViolations.push({
          step,
          transactionId,
          item,

          message:
            'Lock released before transaction end.'
        });

        transaction.locks.delete(item);

        getHolders(item).delete(transactionId);

        if (transaction.phase === 'GROWING') {
          transaction.phase = 'SHRINKING';

          transaction.shrinkingStartedAt = step;
        }

        message = `Lock on ${item} released.`;
      }

    } else if (
      type === 'COMMIT' ||
      type === 'ROLLBACK'
    ) {
      const releasedLocks = [];

      for (const [lockedItem] of transaction.locks) {
        getHolders(lockedItem)
          .delete(transactionId);

        releasedLocks.push(lockedItem);
      }

      pending.delete(transactionId);

      transaction.locks.clear();

      transaction.phase = 'FINISHED';

      transaction.status = type === 'COMMIT'
        ? 'COMMITTED'
        : 'ROLLED_BACK';

      message =
        `${type} completed. Released locks: ` +
        (releasedLocks.join(', ') || 'none');
    }

    const graph = waitGraph();

    if (graph.hasDeadlock) {
      deadlockEvents.push({
        step,
        cycle: graph.cycle
      });
    }

    timeline.push({
      waitForGraph: graph,
      step,
      transactionId,
      type,
      item,
      result,
      message,
      blockedBy,
      phase: transaction.phase,
      lockTable: snapshotLocks()
    });
  }

  const isTwoPhaseLocking =
    violations.length === 0;

  const isStrictTwoPhaseLocking =
    isTwoPhaseLocking &&
    strictViolations.length === 0;

  const isRigorousTwoPhaseLocking =
    isTwoPhaseLocking &&
    rigorousViolations.length === 0;

  const allTransactionsFinished =
    Array.from(transactions.values())
      .every(t => t.status !== 'ACTIVE');

  return {
    transactionCount: transactions.size,
    operationCount: schedule.length,

    isTwoPhaseLocking,
    isStrictTwoPhaseLocking,
    isRigorousTwoPhaseLocking,
    allTransactionsFinished,

    waitingEvents: timeline.filter(
      event => event.result === 'WAITING'
    ),

    violations,
    strictViolations,
    rigorousViolations,

    transactions: Array.from(
      transactions.values()
    ).map(t => ({
      ...t,

      locks: Array.from(t.locks.entries())
        .map(([item, lockType]) => ({
          item,
          lockType
        }))
    })),

    timeline,
    deadlockEvents,
    waitForGraph: waitGraph(),
    finalLockTable: snapshotLocks()
  };
}

module.exports = {
  analyzeTwoPhaseLocking
};