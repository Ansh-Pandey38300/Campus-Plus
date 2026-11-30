import { useState } from 'react';

import {
  Lock,
  Unlock,
  Play,
  Plus,
  Trash2,
  ArrowUp,
  ArrowDown,
  CheckCircle,
  XCircle,
  Clock,
  ShieldCheck,
  AlertTriangle,
} from 'lucide-react';

import {
  analyzeDbmsLocking,
} from '../../services/api';

const OPERATION_TYPES = [
  'BEGIN',
  'LOCK_S',
  'LOCK_X',
  'READ',
  'WRITE',
  'UNLOCK',
  'COMMIT',
  'ROLLBACK',
];

const NO_ITEM_TYPES = [
  'BEGIN',
  'COMMIT',
  'ROLLBACK',
];

const EXAMPLES = {
  strict: [
    { transactionId: 'T1', type: 'BEGIN' },
    { transactionId: 'T1', type: 'LOCK_X', item: 'X' },
    { transactionId: 'T1', type: 'READ', item: 'X' },
    { transactionId: 'T1', type: 'WRITE', item: 'X' },
    { transactionId: 'T2', type: 'BEGIN' },
    { transactionId: 'T2', type: 'LOCK_X', item: 'X' },
    { transactionId: 'T1', type: 'COMMIT' },
    { transactionId: 'T2', type: 'LOCK_X', item: 'X' },
    { transactionId: 'T2', type: 'WRITE', item: 'X' },
    { transactionId: 'T2', type: 'COMMIT' },
  ],

  basic: [
    { transactionId: 'T1', type: 'BEGIN' },
    { transactionId: 'T1', type: 'LOCK_X', item: 'X' },
    { transactionId: 'T1', type: 'LOCK_S', item: 'Y' },
    { transactionId: 'T1', type: 'WRITE', item: 'X' },
    { transactionId: 'T1', type: 'READ', item: 'Y' },
    { transactionId: 'T1', type: 'UNLOCK', item: 'X' },
    { transactionId: 'T1', type: 'UNLOCK', item: 'Y' },
    { transactionId: 'T1', type: 'COMMIT' },
  ],

  violation: [
    { transactionId: 'T1', type: 'BEGIN' },
    { transactionId: 'T1', type: 'LOCK_X', item: 'X' },
    { transactionId: 'T1', type: 'WRITE', item: 'X' },
    { transactionId: 'T1', type: 'UNLOCK', item: 'X' },
    { transactionId: 'T1', type: 'LOCK_X', item: 'Y' },
    { transactionId: 'T1', type: 'COMMIT' },
  ],

  shared: [
    { transactionId: 'T1', type: 'BEGIN' },
    { transactionId: 'T2', type: 'BEGIN' },
    { transactionId: 'T1', type: 'LOCK_S', item: 'X' },
    { transactionId: 'T2', type: 'LOCK_S', item: 'X' },
    { transactionId: 'T1', type: 'READ', item: 'X' },
    { transactionId: 'T2', type: 'READ', item: 'X' },
    { transactionId: 'T1', type: 'COMMIT' },
    { transactionId: 'T2', type: 'COMMIT' },
  ],

  deadlock: [
    { transactionId: 'T1', type: 'BEGIN' },
    { transactionId: 'T2', type: 'BEGIN' },
    { transactionId: 'T1', type: 'LOCK_X', item: 'X' },
    { transactionId: 'T2', type: 'LOCK_X', item: 'Y' },
    { transactionId: 'T1', type: 'LOCK_X', item: 'Y' },
    { transactionId: 'T2', type: 'LOCK_X', item: 'X' },
    { transactionId: 'T2', type: 'ROLLBACK' },
    { transactionId: 'T1', type: 'LOCK_X', item: 'Y' },
    { transactionId: 'T1', type: 'COMMIT' },
  ],
};

function cloneSchedule(schedule) {
  return schedule.map(operation => ({
    ...operation,
  }));
}

export default function LockVisualization() {
  const [schedule, setSchedule] = useState(
    cloneSchedule(EXAMPLES.strict)
  );

  const [result, setResult] = useState(null);
  const [selectedStep, setSelectedStep] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const timeline = result?.timeline || [];

  const currentEvent =
    timeline[selectedStep] || null;

  function replaceSchedule(nextSchedule) {
    setSchedule(nextSchedule);
    setResult(null);
    setSelectedStep(0);
    setError('');
  }

  function loadExample(name) {
    replaceSchedule(
      cloneSchedule(EXAMPLES[name])
    );
  }

  function updateOperation(index, field, value) {
    const updated = schedule.map((operation, i) => {
      if (i !== index) return operation;

      const next = {
        ...operation,
        [field]: value,
      };

      if (field === 'type') {
        if (NO_ITEM_TYPES.includes(value)) {
          delete next.item;
        } else if (!next.item) {
          next.item = 'X';
        }
      }

      return next;
    });

    replaceSchedule(updated);
  }

  function addOperation() {
    replaceSchedule([
      ...schedule,
      {
        transactionId: 'T1',
        type: 'LOCK_X',
        item: 'X',
      },
    ]);
  }

  function removeOperation(index) {
    replaceSchedule(
      schedule.filter((_, i) => i !== index)
    );
  }

  function moveOperation(index, direction) {
    const target = index + direction;

    if (
      target < 0 ||
      target >= schedule.length
    ) {
      return;
    }

    const updated = [...schedule];

    [
      updated[index],
      updated[target],
    ] = [
      updated[target],
      updated[index],
    ];

    replaceSchedule(updated);
  }

  async function analyzeSchedule() {
    try {
      setLoading(true);
      setError('');
      setResult(null);

      if (!schedule.length) {
        throw new Error(
          'Add at least one operation.'
        );
      }

      const normalized = schedule.map(
        (operation, index) => {
          const transactionId =
            operation.transactionId.trim();

          if (!transactionId) {
            throw new Error(
              `Transaction ID missing at step ${index + 1}`
            );
          }

          const next = {
            transactionId,
            type: operation.type,
          };

          if (!NO_ITEM_TYPES.includes(operation.type)) {
            const item = (operation.item || '').trim();

            if (!item) {
              throw new Error(
                `Data item missing at step ${index + 1}`
              );
            }

            next.item = item;
          }

          return next;
        }
      );

      const response =
        await analyzeDbmsLocking(normalized);

      const data = response.data;

      if (!data) {
        throw new Error(
          'No analysis result returned.'
        );
      }

      setResult(data);

      const deadlockStep =
        data.deadlockEvents?.[0]?.step;

      setSelectedStep(
        deadlockStep ? deadlockStep - 1 : 0
      );

    } catch (err) {
      setError(
        err.message || 'Analysis failed.'
      );

    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="space-y-6">

      {/* Header */}

      <section className="rounded-2xl border bg-white p-6">

        <div className="flex items-center gap-3">

          <Lock
            size={30}
            className="text-purple-600"
          />

          <div>

            <h2 className="text-2xl font-bold">
              Two-Phase Locking Laboratory
            </h2>

            <p className="mt-2 text-sm text-slate-500">
              Analyze lock compatibility, growing and
              shrinking phases, deadlocks and recovery.
            </p>

          </div>

        </div>

        <div className="mt-5 rounded-xl bg-blue-50 p-4 text-sm text-blue-800">

          Educational Simulation — this laboratory
          simulates database concurrency-control protocols.
          It does not directly execute these operations
          against the production MySQL database.

        </div>

      </section>

      {/* Protocol Explanation */}

      <div className="grid gap-4 md:grid-cols-2">

        <div className="rounded-xl border bg-green-50 p-5">

          <Lock className="mb-3 text-green-600" />

          <h3 className="font-bold">
            Growing Phase
          </h3>

          <p className="mt-2 text-sm">
            A transaction may acquire or upgrade locks,
            but cannot release them.
          </p>

        </div>

        <div className="rounded-xl border bg-orange-50 p-5">

          <Unlock className="mb-3 text-orange-600" />

          <h3 className="font-bold">
            Shrinking Phase
          </h3>

          <p className="mt-2 text-sm">
            A transaction may release locks,
            but cannot acquire new locks.
          </p>

        </div>

      </div>

      {/* Compatibility Matrix */}

      <section className="rounded-2xl border bg-white p-6">

        <h2 className="text-xl font-bold">
          Lock Compatibility Matrix
        </h2>

        <div className="mt-5 overflow-x-auto">

          <table className="w-full text-center text-sm">

            <thead className="bg-slate-100">

              <tr>

                <th className="border p-3">
                  Existing / Requested
                </th>

                <th className="border p-3">
                  Shared Lock
                </th>

                <th className="border p-3">
                  Exclusive Lock
                </th>

              </tr>

            </thead>

            <tbody>

              <tr>

                <td className="border p-3 font-bold">
                  Shared Lock
                </td>

                <td className="border bg-green-50 p-3 font-bold text-green-700">
                  Compatible
                </td>

                <td className="border bg-red-50 p-3 font-bold text-red-700">
                  Blocked
                </td>

              </tr>

              <tr>

                <td className="border p-3 font-bold">
                  Exclusive Lock
                </td>

                <td className="border bg-red-50 p-3 font-bold text-red-700">
                  Blocked
                </td>

                <td className="border bg-red-50 p-3 font-bold text-red-700">
                  Blocked
                </td>

              </tr>

            </tbody>

          </table>

        </div>

      </section>

      {/* Preset Examples */}

      <section className="rounded-2xl border bg-white p-6">

        <h2 className="text-xl font-bold">
          Predefined Examples
        </h2>

        <div className="mt-5 flex flex-wrap gap-3">

          {[
            ['strict', 'Strict 2PL'],
            ['basic', 'Basic 2PL'],
            ['violation', '2PL Violation'],
            ['shared', 'Shared Locks'],
            ['deadlock', 'Deadlock & Recovery'],
          ].map(([name, label]) => (

            <button
              key={name}
              disabled={loading}
              onClick={() => loadExample(name)}
              className="rounded-lg border bg-slate-50 px-4 py-3 text-sm font-semibold hover:bg-blue-50 disabled:opacity-50"
            >

              {label}

            </button>

          ))}

        </div>

      </section>

      {/* Schedule Builder */}

      <section className="rounded-2xl border bg-white p-6">

        <div className="flex flex-wrap items-center justify-between gap-3">

          <h2 className="text-xl font-bold">
            Build Locking Schedule
          </h2>

          <button
            onClick={addOperation}
            disabled={loading || schedule.length >= 200}
            className="flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-white disabled:opacity-50"
          >

            <Plus size={18} />

            Add Operation

          </button>

        </div>

        <fieldset disabled={loading}>

          <div className="mt-5 overflow-x-auto">

            <table className="w-full text-sm">

              <thead className="bg-slate-100">

                <tr>

                  {[
                    'Step',
                    'Transaction',
                    'Operation',
                    'Data Item',
                    'Actions',
                  ].map(label => (

                    <th
                      key={label}
                      className="border p-3 text-left"
                    >
                      {label}
                    </th>

                  ))}

                </tr>

              </thead>

              <tbody>

                {schedule.map((operation, index) => (

                  <tr key={index}>

                    <td className="border p-3 font-bold">
                      {index + 1}
                    </td>

                    <td className="border p-3">

                      <input
                        value={operation.transactionId}
                        maxLength={100}
                        onChange={e =>
                          updateOperation(
                            index,
                            'transactionId',
                            e.target.value
                          )
                        }
                        className="w-24 rounded-lg border p-2"
                      />

                    </td>

                    <td className="border p-3">

                      <select
                        value={operation.type}
                        onChange={e =>
                          updateOperation(
                            index,
                            'type',
                            e.target.value
                          )
                        }
                        className="rounded-lg border p-2"
                      >

                        {OPERATION_TYPES.map(type => (

                          <option
                            key={type}
                            value={type}
                          >
                            {type}
                          </option>

                        ))}

                      </select>

                    </td>

                    <td className="border p-3">

                      <input
                        value={operation.item || ''}
                        maxLength={200}
                        disabled={
                          NO_ITEM_TYPES.includes(operation.type)
                        }
                        onChange={e =>
                          updateOperation(
                            index,
                            'item',
                            e.target.value
                          )
                        }
                        className="w-32 rounded-lg border p-2 disabled:bg-slate-100"
                      />

                    </td>

                    <td className="border p-3">

                      <div className="flex gap-2">

                        <button
                          title="Move up"
                          disabled={index === 0}
                          onClick={() =>
                            moveOperation(index, -1)
                          }
                          className="rounded border p-2 disabled:opacity-30"
                        >

                          <ArrowUp size={16} />

                        </button>

                        <button
                          title="Move down"
                          disabled={
                            index === schedule.length - 1
                          }
                          onClick={() =>
                            moveOperation(index, 1)
                          }
                          className="rounded border p-2 disabled:opacity-30"
                        >

                          <ArrowDown size={16} />

                        </button>

                        <button
                          title="Remove operation"
                          onClick={() =>
                            removeOperation(index)
                          }
                          className="rounded bg-red-50 p-2 text-red-600"
                        >

                          <Trash2 size={16} />

                        </button>

                      </div>

                    </td>

                  </tr>

                ))}

              </tbody>

            </table>

          </div>

        </fieldset>

        <button
          onClick={analyzeSchedule}
          disabled={loading || !schedule.length}
          className="mt-6 flex items-center gap-2 rounded-xl bg-purple-600 px-6 py-3 font-bold text-white disabled:opacity-50"
        >

          <Play size={20} />

          {loading
            ? 'Analyzing...'
            : 'Analyze Two-Phase Locking'}

        </button>

        {error && (

          <div className="mt-5 rounded-xl bg-red-50 p-4 text-red-700">

            {error}

          </div>

        )}

      </section>

      {/* Analysis Results */}

      {result && (

        <>

          <div className="grid gap-4 md:grid-cols-3">

            <ProtocolCard
              title="Basic 2PL"
              passed={result.isTwoPhaseLocking}
              description="No new lock acquisitions after entering the shrinking phase."
            />

            <ProtocolCard
              title="Strict 2PL"
              passed={result.isStrictTwoPhaseLocking}
              description="Exclusive locks remain held until commit or rollback."
            />

            <ProtocolCard
              title="Rigorous 2PL"
              passed={result.isRigorousTwoPhaseLocking}
              description="All shared and exclusive locks remain held until transaction end."
            />

          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">

            <SummaryCard
              title="Transactions"
              value={result.transactionCount}
            />

            <SummaryCard
              title="Total Operations"
              value={result.operationCount}
            />

            <SummaryCard
              title="Waiting Events"
              value={result.waitingEvents?.length || 0}
            />

            <SummaryCard
              title="Deadlock Steps"
              value={result.deadlockEvents?.length || 0}
            />

          </div>

          <section className="rounded-2xl border bg-white p-6">

            <h2 className="text-xl font-bold">
              Deadlock Detection Summary
            </h2>

            <div className="mt-5">

              {result.deadlockEvents?.length > 0 ? (

                <div className="rounded-xl bg-red-50 p-5 text-red-700">

                  <div className="flex items-center gap-3">

                    <AlertTriangle size={26} />

                    <h3 className="text-lg font-bold">
                      Deadlock Detected
                    </h3>

                  </div>

                  <p className="mt-3">

                    Circular wait:

                    {' '}

                    {result.deadlockEvents[0].cycle.join(' → ')}

                  </p>

                  <p className="mt-2">

                    First detected at step

                    {' '}

                    {result.deadlockEvents[0].step}

                  </p>

                  <p className="mt-3 font-semibold">

                    Final state:

                    {' '}

                    {result.waitForGraph?.hasDeadlock
                      ? 'Deadlock remains unresolved'
                      : 'Deadlock resolved'}

                  </p>

                </div>

              ) : (

                <div className="rounded-xl bg-green-50 p-5 text-green-700">

                  <CheckCircle className="mb-3" />

                  No deadlock detected in this schedule.

                </div>

              )}

            </div>

            <p className="mt-4 text-sm text-slate-500">

              {result.allTransactionsFinished
                ? 'All transactions have finished.'
                : 'Some transactions remain active or waiting.'}

            </p>

          </section>

          {/* Step-by-Step Visualization */}

          {currentEvent && (

            <section className="rounded-2xl border bg-white p-6">

              <div className="flex flex-wrap items-center justify-between gap-4">

                <h2 className="text-xl font-bold">
                  Step-by-Step Execution
                </h2>

                <span className="rounded-lg bg-slate-100 px-4 py-2 font-bold">

                  Step {selectedStep + 1} / {timeline.length}

                </span>

              </div>

              <input
                type="range"
                min={0}
                max={Math.max(0, timeline.length - 1)}
                value={selectedStep}
                onChange={e =>
                  setSelectedStep(Number(e.target.value))
                }
                className="mt-6 w-full"
              />

              <div className="mt-4 flex justify-between">

                <button
                  disabled={selectedStep === 0}
                  onClick={() =>
                    setSelectedStep(step => step - 1)
                  }
                  className="rounded-lg border px-4 py-2 disabled:opacity-30"
                >

                  Previous Step

                </button>

                <button
                  disabled={
                    selectedStep === timeline.length - 1
                  }
                  onClick={() =>
                    setSelectedStep(step => step + 1)
                  }
                  className="rounded-lg bg-blue-600 px-4 py-2 text-white disabled:opacity-30"
                >

                  Next Step

                </button>

              </div>

              <div className="mt-6 rounded-xl border bg-slate-50 p-5">

                <div className="flex flex-wrap items-center gap-3">

                  <span className="text-lg font-bold">

                    {currentEvent.transactionId}

                  </span>

                  <OperationBadge
                    operation={currentEvent}
                  />

                  <EventBadge
                    result={currentEvent.result}
                  />

                </div>

                <p className="mt-4">

                  {currentEvent.message}

                </p>

                <p className="mt-3 text-sm font-semibold">

                  Phase: {currentEvent.phase}

                </p>

                {currentEvent.blockedBy?.length > 0 && (

                  <div className="mt-4 flex items-center gap-2 rounded-lg bg-amber-100 p-3 text-amber-800">

                    <Clock size={18} />

                    Waiting for:

                    {' '}

                    {currentEvent.blockedBy.join(', ')}

                  </div>

                )}

              </div>

              <h3 className="mb-4 mt-6 font-bold">
                Current Lock Table
              </h3>

              <LockTable
                lockTable={currentEvent.lockTable}
              />

            </section>

          )}

          {/* Wait-for Graph */}

          <WaitForGraph
            graph={
              currentEvent?.waitForGraph ||
              result.waitForGraph
            }
            events={result.deadlockEvents || []}
            onStep={step =>
              setSelectedStep(step - 1)
            }
          />

          {/* Transaction Information */}

          <section className="rounded-2xl border bg-white p-6">

            <h2 className="text-xl font-bold">
              Transaction Status and Lock Points
            </h2>

            <div className="mt-5 overflow-x-auto">

              <table className="w-full text-sm">

                <thead className="bg-slate-100">

                  <tr>

                    {[
                      'Transaction',
                      'Status',
                      'Phase',
                      'Lock Point',
                      'Shrinking Started',
                    ].map(label => (

                      <th
                        key={label}
                        className="border p-3"
                      >
                        {label}
                      </th>

                    ))}

                  </tr>

                </thead>

                <tbody>

                  {(result.transactions || []).map(
                    (transaction, index) => (

                      <tr key={index}>

                        <td className="border p-3 text-center font-bold">

                          {transaction.id}

                        </td>

                        <td className="border p-3 text-center">

                          {transaction.status}

                        </td>

                        <td className="border p-3 text-center">

                          {transaction.phase}

                        </td>

                        <td className="border p-3 text-center">

                          {transaction.lockPoint ?? '—'}

                        </td>

                        <td className="border p-3 text-center">

                          {transaction.shrinkingStartedAt ?? '—'}

                        </td>

                      </tr>

                    )
                  )}

                </tbody>

              </table>

            </div>

          </section>

          {/* Complete Timeline */}

          <section className="rounded-2xl border bg-white p-6">

            <h2 className="text-xl font-bold">
              Complete Locking Timeline
            </h2>

            <div className="mt-5 space-y-3">

              {timeline.map((event, index) => (

                <button
                  key={index}
                  onClick={() =>
                    setSelectedStep(index)
                  }
                  className={`w-full rounded-xl border p-4 text-left ${
                    selectedStep === index
                      ? 'border-blue-400 bg-blue-50'
                      : 'bg-white'
                  }`}
                >

                  <div className="flex flex-wrap items-center gap-3">

                    <span className="font-bold">

                      Step {event.step}

                    </span>

                    <span className="rounded bg-slate-100 px-2 py-1 font-semibold">

                      {event.transactionId}

                    </span>

                    <OperationBadge operation={event} />

                    <EventBadge result={event.result} />

                    {event.waitForGraph?.hasDeadlock && (

                      <span className="rounded bg-red-100 px-3 py-2 font-bold text-red-700">

                        DEADLOCK

                      </span>

                    )}

                  </div>

                  <p className="mt-3 text-sm text-slate-600">

                    {event.message}

                  </p>

                </button>

              ))}

            </div>

          </section>

          {/* Violations */}

          <ViolationSection
            title="Basic 2PL Violations"
            violations={result.violations}
          />

          <ViolationSection
            title="Strict 2PL Violations"
            violations={result.strictViolations}
          />

          <ViolationSection
            title="Rigorous 2PL Violations"
            violations={result.rigorousViolations}
          />

          {/* Final Lock Table */}

          <section className="rounded-2xl border bg-white p-6">

            <h2 className="mb-5 text-xl font-bold">
              Final Lock Table
            </h2>

            <LockTable
              lockTable={result.finalLockTable}
            />

          </section>

        </>

      )}

    </div>
  );
}

function OperationBadge({ operation }) {
  const colors = {
    BEGIN: 'bg-slate-100 text-slate-700',
    LOCK_S: 'bg-blue-100 text-blue-700',
    LOCK_X: 'bg-purple-100 text-purple-700',
    READ: 'bg-cyan-100 text-cyan-700',
    WRITE: 'bg-orange-100 text-orange-700',
    UNLOCK: 'bg-yellow-100 text-yellow-700',
    COMMIT: 'bg-green-100 text-green-700',
    ROLLBACK: 'bg-red-100 text-red-700',
  };

  return (
    <span
      className={`inline-block rounded-lg px-3 py-2 text-sm font-semibold ${
        colors[operation.type] || 'bg-slate-100'
      }`}
    >

      {operation.type}

      {operation.item
        ? `(${operation.item})`
        : ''}

    </span>
  );
}

function EventBadge({ result }) {
  const colors = {
    SUCCESS: 'bg-green-100 text-green-700',
    WAITING: 'bg-amber-100 text-amber-700',
    VIOLATION: 'bg-red-100 text-red-700',
  };

  return (
    <span
      className={`rounded-lg px-3 py-2 text-sm font-bold ${
        colors[result] || 'bg-slate-100'
      }`}
    >

      {result || '—'}

    </span>
  );
}

function ProtocolCard({
  title,
  passed,
  description,
}) {
  return (
    <div
      className={`rounded-2xl border p-5 ${
        passed
          ? 'border-green-200 bg-green-50'
          : 'border-red-200 bg-red-50'
      }`}
    >

      <div className="flex items-center gap-3">

        {passed
          ? <ShieldCheck className="text-green-600" />
          : <XCircle className="text-red-600" />}

        <h3 className="font-bold">

          {title}

        </h3>

      </div>

      <p className="mt-3 text-2xl font-bold">

        {passed ? 'VALID' : 'INVALID'}

      </p>

      <p className="mt-3 text-sm text-slate-600">

        {description}

      </p>

    </div>
  );
}

function SummaryCard({ title, value }) {
  return (
    <div className="rounded-xl border bg-white p-5">

      <p className="text-sm text-slate-500">

        {title}

      </p>

      <p className="mt-3 text-2xl font-bold">

        {value}

      </p>

    </div>
  );
}

function LockTable({ lockTable }) {
  const rows = Array.isArray(lockTable)
    ? lockTable
    : [];

  if (!rows.length) {
    return (
      <div className="rounded-xl bg-green-50 p-5 text-green-700">

        No locks held in this snapshot.

      </div>
    );
  }

  return (
    <div className="overflow-x-auto">

      <table className="w-full text-sm">

        <thead className="bg-slate-100">

          <tr>

            <th className="border p-3">
              Data Item
            </th>

            <th className="border p-3">
              Transaction
            </th>

            <th className="border p-3">
              Lock Type
            </th>

          </tr>

        </thead>

        <tbody>

          {rows.flatMap(row =>
            (row.holders || []).map(
              (holder, index) => (

                <tr key={`${row.item}-${index}`}>

                  <td className="border p-3 text-center font-bold">

                    {row.item}

                  </td>

                  <td className="border p-3 text-center">

                    {holder.transactionId}

                  </td>

                  <td className="border p-3 text-center">

                    <span
                      className={`rounded-lg px-3 py-2 font-bold ${
                        holder.lockType === 'EXCLUSIVE'
                          ? 'bg-purple-100 text-purple-700'
                          : 'bg-blue-100 text-blue-700'
                      }`}
                    >

                      {holder.lockType}

                    </span>

                  </td>

                </tr>

              )
            )
          )}

        </tbody>

      </table>

    </div>
  );
}

function ViolationSection({
  title,
  violations,
}) {
  const entries = Array.isArray(violations)
    ? violations
    : [];

  return (
    <section className="rounded-2xl border bg-white p-6">

      <div className="flex items-center gap-3">

        {entries.length
          ? <AlertTriangle className="text-red-600" />
          : <CheckCircle className="text-green-600" />}

        <h2 className="text-xl font-bold">

          {title}

        </h2>

      </div>

      <div className="mt-5 space-y-3">

        {entries.map((entry, index) => (

          <div
            key={index}
            className="rounded-xl bg-red-50 p-4 text-red-700"
          >

            <p className="font-bold">

              Step {entry.step} — {entry.transactionId}

            </p>

            <p className="mt-2">

              {entry.message || JSON.stringify(entry)}

            </p>

          </div>

        ))}

        {!entries.length && (

          <p className="rounded-xl bg-green-50 p-4 text-green-700">

            No violations reported.

          </p>

        )}

      </div>

    </section>
  );
}

function WaitForGraph({
  graph,
  events = [],
  onStep,
}) {
  if (!graph) return null;

  const nodes = graph.nodes || [];
  const edges = graph.edges || [];
  const pending = graph.pending || [];

  const positions = new Map(
    nodes.map((id, index) => [
      id,
      {
        x:
          220 +
          150 * Math.cos(
            2 * Math.PI * index /
            Math.max(1, nodes.length)
          ),

        y:
          180 +
          125 * Math.sin(
            2 * Math.PI * index /
            Math.max(1, nodes.length)
          ),
      },
    ])
  );

  return (
    <section className="rounded-2xl border bg-white p-6">

      <h2 className="text-xl font-bold">
        Wait-for Graph
      </h2>

      <div
        className={`mt-4 rounded-xl p-4 font-bold ${
          graph.hasDeadlock
            ? 'bg-red-50 text-red-700'
            : 'bg-green-50 text-green-700'
        }`}
      >

        {graph.hasDeadlock
          ? `Deadlock: ${graph.cycle.join(' → ')}`
          : 'No circular wait at this step'}

      </div>

      {nodes.length > 0 ? (

        <svg
          viewBox="0 0 440 360"
          className="mx-auto mt-5 w-full max-w-xl"
          role="img"
          aria-label="Wait-for graph"
        >

          <defs>

            <marker
              id="waitArrow"
              markerWidth="8"
              markerHeight="8"
              refX="7"
              refY="4"
              orient="auto"
            >

              <path
                d="M0 0 L8 4 L0 8 Z"
                fill="#dc2626"
              />

            </marker>

          </defs>

          {edges.map((edge, index) => {
            const a = positions.get(edge.source);
            const b = positions.get(edge.target);

            if (!a || !b) return null;

            const dx = b.x - a.x;
            const dy = b.y - a.y;

            const distance =
              Math.hypot(dx, dy) || 1;

            const x = dx / distance;
            const y = dy / distance;

            return (

              <g key={index}>

                <path
                  d={`
                    M ${a.x + x * 25} ${a.y + y * 25}
                    Q ${(a.x + b.x) / 2 - y * 45}
                      ${(a.y + b.y) / 2 + x * 45}
                      ${b.x - x * 30}
                      ${b.y - y * 30}
                  `}
                  fill="none"
                  stroke="#dc2626"
                  strokeWidth="2.5"
                  markerEnd="url(#waitArrow)"
                />

                <text
                  x={(a.x + b.x) / 2 - y * 27}
                  y={(a.y + b.y) / 2 + x * 27}
                  fontSize="12"
                  textAnchor="middle"
                  fill="#dc2626"
                >

                  {edge.item}

                </text>

              </g>

            );
          })}

          {nodes.map(id => {
            const position = positions.get(id);

            const waiting = pending.some(
              request => request.transactionId === id
            );

            return (

              <g key={id}>

                <circle
                  cx={position.x}
                  cy={position.y}
                  r="24"
                  fill={
                    waiting
                      ? '#dc2626'
                      : '#2563eb'
                  }
                />

                <text
                  x={position.x}
                  y={position.y + 4}
                  fill="white"
                  fontSize="12"
                  fontWeight="bold"
                  textAnchor="middle"
                >

                  {id}

                </text>

              </g>

            );
          })}

        </svg>

      ) : (

        <div className="mt-5 rounded-xl bg-slate-50 p-6 text-center text-slate-500">

          No active transactions.

        </div>

      )}

      <p className="mt-4 text-sm text-slate-600">

        Each arrow points from a waiting transaction
        to the transaction blocking its lock request.
        A directed cycle indicates deadlock.

      </p>

      <h3 className="mt-6 font-bold">
        Pending Lock Requests
      </h3>

      <div className="mt-3 space-y-2">

        {pending.map(request => (

          <div
            key={request.transactionId}
            className="rounded-lg bg-amber-50 p-3 text-amber-800"
          >

            {request.transactionId}

            {' is waiting for '}

            {request.mode}

            {' lock on '}

            {request.item}

          </div>

        ))}

        {!pending.length && (

          <p className="text-sm text-slate-500">

            No pending lock requests.

          </p>

        )}

      </div>

      <h3 className="mt-6 font-bold">
        Detected Deadlock Steps
      </h3>

      <div className="mt-3 flex flex-wrap gap-3">

        {events.map(event => (

          <button
            key={event.step}
            onClick={() => onStep(event.step)}
            className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 font-semibold text-red-700"
          >

            Step {event.step}:

            {' '}

            {event.cycle.join(' → ')}

          </button>

        ))}

        {!events.length && (

          <p className="text-sm text-slate-500">

            No deadlock detected in this schedule.

          </p>

        )}

      </div>

      <div className="mt-6 rounded-xl bg-blue-50 p-4 text-sm text-blue-800">

        Recovery: Roll back one blocked transaction
        to release its locks. The surviving transaction
        must explicitly retry its pending lock request.

      </div>

    </section>
  );
}