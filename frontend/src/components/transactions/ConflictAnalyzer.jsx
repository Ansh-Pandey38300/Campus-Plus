import { useState } from 'react';

import {
  Play,
  CheckCircle,
  XCircle,
  GitBranch,
  Activity,
} from 'lucide-react';

import ScheduleTable from './ScheduleTable';
import PrecedenceGraph from './PrecedenceGraph';

import {
  analyzeDbmsConflict,
} from '../../services/api';

const EXAMPLES = {

  serial: [
    { transactionId: 'T1', type: 'READ', item: 'X' },
    { transactionId: 'T1', type: 'WRITE', item: 'X' },
    { transactionId: 'T2', type: 'READ', item: 'X' },
    { transactionId: 'T2', type: 'WRITE', item: 'X' },
  ],

  serializable: [
    { transactionId: 'T1', type: 'READ', item: 'X' },
    { transactionId: 'T2', type: 'READ', item: 'Y' },
    { transactionId: 'T1', type: 'WRITE', item: 'X' },
    { transactionId: 'T2', type: 'READ', item: 'X' },
    { transactionId: 'T2', type: 'WRITE', item: 'X' },
  ],

  nonSerializable: [
    { transactionId: 'T1', type: 'READ', item: 'X' },
    { transactionId: 'T2', type: 'READ', item: 'X' },
    { transactionId: 'T1', type: 'WRITE', item: 'X' },
    { transactionId: 'T2', type: 'WRITE', item: 'X' },
  ],

  threeTransactions: [
    { transactionId: 'T1', type: 'READ', item: 'X' },
    { transactionId: 'T2', type: 'READ', item: 'Y' },
    { transactionId: 'T1', type: 'WRITE', item: 'X' },
    { transactionId: 'T2', type: 'READ', item: 'X' },
    { transactionId: 'T2', type: 'WRITE', item: 'Y' },
    { transactionId: 'T3', type: 'READ', item: 'Y' },
    { transactionId: 'T3', type: 'WRITE', item: 'Z' },
  ],

  blindWrites: [
    { transactionId: 'T1', type: 'WRITE', item: 'X' },
    { transactionId: 'T2', type: 'WRITE', item: 'X' },
    { transactionId: 'T1', type: 'WRITE', item: 'X' },
  ],

};

export default function ConflictAnalyzer() {

  const [schedule, setSchedule] = useState(
    EXAMPLES.serializable
  );

  const [result, setResult] = useState(null);

  const [loading, setLoading] = useState(false);

  const [error, setError] = useState('');

  function updateSchedule(nextSchedule) {
    setSchedule(nextSchedule);
    setResult(null);
    setError('');
  }

  function loadExample(name) {
    updateSchedule(
      EXAMPLES[name].map(op => ({ ...op }))
    );
  }

  async function analyzeSchedule() {

    if (!schedule.length) {
      setError('Add at least one operation.');
      return;
    }

    setLoading(true);
    setError('');
    setResult(null);

    try {

      const response =
        await analyzeDbmsConflict(schedule);

      setResult(response.data);

    } catch (err) {

      setError(
        err.message || 'Schedule analysis failed.'
      );

    } finally {

      setLoading(false);

    }
  }

  return (
    <div className="space-y-6">

      <section className="rounded-2xl border bg-white p-6">

        <div className="flex items-center gap-3">

          <GitBranch
            size={28}
            className="text-blue-600"
          />

          <h2 className="text-2xl font-bold">
            Conflict Serializability Laboratory
          </h2>

        </div>

        <p className="mt-3 text-slate-500">
          Analyze transaction schedules using
          conflicting operations and directed
          precedence graphs.
        </p>

        <div className="mt-5 rounded-xl bg-amber-50 p-4 text-sm text-amber-800">

          Educational simulation: operations in this
          laboratory are analyzed mathematically.
          They do not execute SQL statements or
          modify the actual database.

        </div>

        <h3 className="mt-6 font-semibold">
          Example Schedules
        </h3>

        <div className="mt-3 flex flex-wrap gap-3">

          {[
            ['serial', 'Serial Schedule'],
            ['serializable', 'Serializable Non-Serial'],
            ['nonSerializable', 'Non-Serializable'],
            ['threeTransactions', 'Three Transactions'],
            ['blindWrites', 'Blind Writes'],
          ].map(([key, label]) => (

            <button
              key={key}
              disabled={loading}
              onClick={() => loadExample(key)}
              className="rounded-lg border border-blue-200 bg-blue-50 px-4 py-2 text-sm font-semibold text-blue-700 hover:bg-blue-100 disabled:opacity-50"
            >
              {label}
            </button>

          ))}

        </div>

      </section>

      <fieldset disabled={loading}>

        <ScheduleTable
          schedule={schedule}
          setSchedule={updateSchedule}
        />

      </fieldset>

      <button
        onClick={analyzeSchedule}
        disabled={loading || !schedule.length}
        className="flex items-center gap-3 rounded-xl bg-blue-600 px-6 py-3 font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
      >

        <Play size={20} />

        {loading
          ? 'Analyzing Schedule...'
          : 'Analyze Conflict Serializability'}

      </button>

      {error && (

        <div className="rounded-xl bg-red-100 p-4 text-red-700">
          {error}
        </div>

      )}

      {result && (

        <>

          <section className="grid gap-4 md:grid-cols-4">

            <ResultCard
              title="Schedule Type"
              value={result.scheduleType}
            />

            <ResultCard
              title="Transactions"
              value={result.transactionCount}
            />

            <ResultCard
              title="Total Operations"
              value={result.operationCount}
            />

            <ResultCard
              title="Conflicting Pairs"
              value={result.conflicts.length}
            />

          </section>

          <section
            className={
              result.isConflictSerializable
                ? 'rounded-2xl border border-green-200 bg-green-50 p-6'
                : 'rounded-2xl border border-red-200 bg-red-50 p-6'
            }
          >

            <div className="flex items-center gap-3">

              {result.isConflictSerializable ? (

                <CheckCircle
                  size={32}
                  className="text-green-600"
                />

              ) : (

                <XCircle
                  size={32}
                  className="text-red-600"
                />

              )}

              <h2 className="text-2xl font-bold">

                {result.isConflictSerializable
                  ? 'Conflict Serializable'
                  : 'Not Conflict Serializable'}

              </h2>

            </div>

            <p className="mt-4">

              {result.hasCycle
                ? 'A cycle exists in the precedence graph.'
                : 'No cycle exists in the precedence graph.'}

            </p>

            <p className="mt-4 font-semibold">
              Equivalent Serial Order:
            </p>

            <p className="mt-2 text-xl font-bold">

              {result.equivalentSerialOrder
                ? result.equivalentSerialOrder.join(' → ')
                : 'Not Possible'}

            </p>

          </section>

          <PrecedenceGraph
            graph={result.precedenceGraph}
            hasCycle={result.hasCycle}
          />

          <section className="rounded-2xl border bg-white p-6">

            <div className="flex items-center gap-3">

              <Activity
                size={24}
                className="text-blue-600"
              />

              <h2 className="text-xl font-bold">
                Conflicting Operations
              </h2>

            </div>

            <div className="mt-5 overflow-x-auto">

              <table className="w-full text-left text-sm">

                <thead className="bg-slate-100">

                  <tr>

                    {[
                      'First Operation',
                      'Second Operation',
                      'Data Item',
                      'Conflict Type',
                      'Dependency',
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

                  {result.conflicts.map(
                    (conflict, index) => (

                      <tr key={index}>

                        <td className="border p-3">
                          Step {conflict.firstOperation}
                        </td>

                        <td className="border p-3">
                          Step {conflict.secondOperation}
                        </td>

                        <td className="border p-3 font-semibold">
                          {conflict.item}
                        </td>

                        <td className="border p-3">

                          <span className="rounded bg-orange-100 px-2 py-1 font-semibold text-orange-700">

                            {conflict.conflictType}

                          </span>

                        </td>

                        <td className="border p-3 font-semibold text-blue-700">

                          {conflict.from}
                          {' → '}
                          {conflict.to}

                        </td>

                      </tr>

                    )
                  )}

                </tbody>

              </table>

            </div>

            {result.conflicts.length === 0 && (

              <p className="mt-5 text-slate-500">
                No conflicting operation pairs found.
              </p>

            )}

          </section>

          <section className="rounded-2xl border bg-white p-6">

            <h2 className="text-xl font-bold">
              Conflict Rules
            </h2>

            <div className="mt-5 overflow-x-auto">

              <table className="w-full text-sm">

                <thead className="bg-slate-100">

                  <tr>
                    <th className="border p-3">
                      Operation 1
                    </th>

                    <th className="border p-3">
                      Operation 2
                    </th>

                    <th className="border p-3">
                      Conflict?
                    </th>
                  </tr>

                </thead>

                <tbody>

                  {[
                    ['READ(X)', 'READ(X)', false],
                    ['READ(X)', 'WRITE(X)', true],
                    ['WRITE(X)', 'READ(X)', true],
                    ['WRITE(X)', 'WRITE(X)', true],
                    ['WRITE(X)', 'WRITE(Y)', false],
                  ].map(([first, second, conflict], i) => (

                    <tr key={i}>

                      <td className="border p-3 text-center">
                        {first}
                      </td>

                      <td className="border p-3 text-center">
                        {second}
                      </td>

                      <td
                        className={
                          conflict
                            ? 'border p-3 text-center font-bold text-red-600'
                            : 'border p-3 text-center font-bold text-green-600'
                        }
                      >

                        {conflict ? 'YES' : 'NO'}

                      </td>

                    </tr>

                  ))}

                </tbody>

              </table>

            </div>

            <p className="mt-4 text-sm text-slate-500">
              Two operations conflict when they belong
              to different transactions, access the
              same data item, and at least one
              operation is a write.
            </p>

          </section>

        </>

      )}

    </div>
  );
}

function ResultCard({ title, value }) {

  return (
    <div className="rounded-xl border bg-white p-5 shadow-sm">

      <p className="text-sm text-slate-500">
        {title}
      </p>

      <p className="mt-3 text-xl font-bold text-slate-900">
        {value}
      </p>

    </div>
  );
}