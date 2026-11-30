import { useState } from 'react';

import {
  ArrowLeftRight,
  Play,
  CheckCircle,
  XCircle,
  Copy,
  BookOpen,
} from 'lucide-react';

import ScheduleTable from './ScheduleTable';

import {
  analyzeDbmsEquivalence,
} from '../../services/api';

const EXAMPLES = {
  equivalent: {
    a: [
      { transactionId: 'T1', type: 'READ', item: 'X' },
      { transactionId: 'T2', type: 'READ', item: 'Y' },
      { transactionId: 'T1', type: 'WRITE', item: 'X' },
      { transactionId: 'T2', type: 'WRITE', item: 'Y' },
    ],

    b: [
      { transactionId: 'T1', type: 'READ', item: 'X' },
      { transactionId: 'T1', type: 'WRITE', item: 'X' },
      { transactionId: 'T2', type: 'READ', item: 'Y' },
      { transactionId: 'T2', type: 'WRITE', item: 'Y' },
    ],
  },

  viewOnly: {
    a: [
      { transactionId: 'T1', type: 'WRITE', item: 'X' },
      { transactionId: 'T2', type: 'WRITE', item: 'X' },
      { transactionId: 'T1', type: 'WRITE', item: 'X' },
    ],

    b: [
      { transactionId: 'T2', type: 'WRITE', item: 'X' },
      { transactionId: 'T1', type: 'WRITE', item: 'X' },
      { transactionId: 'T1', type: 'WRITE', item: 'X' },
    ],
  },

  notEquivalent: {
    a: [
      { transactionId: 'T1', type: 'READ', item: 'X' },
      { transactionId: 'T1', type: 'WRITE', item: 'X' },
      { transactionId: 'T2', type: 'READ', item: 'X' },
      { transactionId: 'T2', type: 'WRITE', item: 'X' },
    ],

    b: [
      { transactionId: 'T2', type: 'READ', item: 'X' },
      { transactionId: 'T2', type: 'WRITE', item: 'X' },
      { transactionId: 'T1', type: 'READ', item: 'X' },
      { transactionId: 'T1', type: 'WRITE', item: 'X' },
    ],
  },
};

function cloneSchedule(schedule) {
  return schedule.map(op => ({ ...op }));
}

export default function ScheduleEquivalence() {
  const [scheduleA, setScheduleA] = useState(
    cloneSchedule(EXAMPLES.equivalent.a)
  );

  const [scheduleB, setScheduleB] = useState(
    cloneSchedule(EXAMPLES.equivalent.b)
  );

  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  function resetResult() {
    setResult(null);
    setError('');
  }

  function updateA(schedule) {
    setScheduleA(schedule);
    resetResult();
  }

  function updateB(schedule) {
    setScheduleB(schedule);
    resetResult();
  }

  function loadExample(name) {
    const example = EXAMPLES[name];

    setScheduleA(cloneSchedule(example.a));
    setScheduleB(cloneSchedule(example.b));

    resetResult();
  }

  async function compare() {
    if (!scheduleA.length || !scheduleB.length) {
      setError('Both schedules must contain operations.');
      return;
    }

    setLoading(true);
    setError('');
    setResult(null);

    try {
      const response = await analyzeDbmsEquivalence(
        scheduleA,
        scheduleB
      );

      setResult(response.data);
    } catch (err) {
      setError(
        err.message || 'Schedule comparison failed.'
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="space-y-6">

      <section className="rounded-2xl border bg-white p-6">

        <div className="flex items-center gap-3">

          <ArrowLeftRight
            size={30}
            className="text-blue-600"
          />

          <h2 className="text-2xl font-bold">
            Schedule Equivalence Laboratory
          </h2>

        </div>

        <p className="mt-3 text-slate-500">
          Compare two schedules using conflict
          equivalence and view equivalence.
        </p>

        <div className="mt-5 rounded-xl bg-amber-50 p-4 text-sm text-amber-800">
          Educational simulation. Both schedules
          are analyzed without modifying MySQL data.
        </div>

        <div className="mt-6 flex flex-wrap gap-3">

          {[
            ['equivalent', 'Conflict & View Equivalent'],
            ['viewOnly', 'Only View Equivalent'],
            ['notEquivalent', 'Not Equivalent'],
          ].map(([key, label]) => (

            <button
              key={key}
              disabled={loading}
              onClick={() => loadExample(key)}
              className="rounded-lg border border-blue-200 bg-blue-50 px-4 py-2 text-sm font-semibold text-blue-700 disabled:opacity-50"
            >
              {label}
            </button>

          ))}

        </div>

      </section>

      <fieldset
        disabled={loading}
        className="space-y-6"
      >

        <div className="rounded-xl border-l-4 border-blue-600 bg-blue-50 p-4">

          <h2 className="text-xl font-bold text-blue-800">
            Schedule S1
          </h2>

        </div>

        <ScheduleTable
          schedule={scheduleA}
          setSchedule={updateA}
        />

        <button
          onClick={() =>
            updateB(cloneSchedule(scheduleA))
          }
          className="flex items-center gap-2 rounded-lg border bg-white px-4 py-2 font-semibold text-slate-700"
        >

          <Copy size={17} />

          Copy S1 to S2

        </button>

        <div className="rounded-xl border-l-4 border-purple-600 bg-purple-50 p-4">

          <h2 className="text-xl font-bold text-purple-800">
            Schedule S2
          </h2>

        </div>

        <ScheduleTable
          schedule={scheduleB}
          setSchedule={updateB}
        />

      </fieldset>

      <button
        onClick={compare}
        disabled={
          loading ||
          !scheduleA.length ||
          !scheduleB.length
        }
        className="flex items-center gap-3 rounded-xl bg-blue-600 px-6 py-3 font-semibold text-white disabled:opacity-50"
      >

        <Play size={20} />

        {loading
          ? 'Comparing Schedules...'
          : 'Compare S1 and S2'}

      </button>

      {error && (

        <div className="rounded-xl bg-red-100 p-4 text-red-700">
          {error}
        </div>

      )}

      {result && (

        <>

          <section className="grid gap-4 md:grid-cols-2">

            <ResultCard
              title="Conflict Equivalent"
              value={result.isConflictEquivalent}
            />

            <ResultCard
              title="View Equivalent"
              value={result.isViewEquivalent}
            />

          </section>

          <section className="rounded-2xl border bg-white p-6">

            <h2 className="text-xl font-bold">
              Equivalence Conditions
            </h2>

            <div className="mt-5 space-y-3">

              <Condition
                title="Same Transaction Operations"
                description="Both schedules must contain the same operations in each transaction's program order."
                passed={result.sameOperations}
              />

              <Condition
                title="Same Read-from Relationships"
                description="Corresponding reads must obtain values from the same corresponding writes or initial values."
                passed={result.sameReadRelationships}
              />

              <Condition
                title="Same Final Writers"
                description="The final writer of every data item must be identical."
                passed={result.sameFinalWriters}
              />

              <Condition
                title="Same Relative Order of Conflicts"
                description="Every conflicting operation pair must appear in the same relative order."
                passed={result.isConflictEquivalent}
              />

            </div>

          </section>

          <section className="rounded-2xl border bg-white p-6">

            <h2 className="text-xl font-bold">
              Schedule Comparison Statistics
            </h2>

            <div className="mt-5 overflow-x-auto">

              <table className="w-full text-sm">

                <thead className="bg-slate-100">

                  <tr>
                    <th className="border p-3">Property</th>
                    <th className="border p-3">Schedule S1</th>
                    <th className="border p-3">Schedule S2</th>
                  </tr>

                </thead>

                <tbody>

                  <tr>
                    <td className="border p-3">Operations</td>
                    <td className="border p-3 text-center">
                      {scheduleA.length}
                    </td>
                    <td className="border p-3 text-center">
                      {scheduleB.length}
                    </td>
                  </tr>

                  <tr>
                    <td className="border p-3">Conflicting Pairs</td>
                    <td className="border p-3 text-center">
                      {result.conflictCountA ?? '—'}
                    </td>
                    <td className="border p-3 text-center">
                      {result.conflictCountB ?? '—'}
                    </td>
                  </tr>

                  <tr>
                    <td className="border p-3">Transactions</td>
                    <td className="border p-3 text-center">
                      {new Set(scheduleA.map(op => op.transactionId)).size}
                    </td>
                    <td className="border p-3 text-center">
                      {new Set(scheduleB.map(op => op.transactionId)).size}
                    </td>
                  </tr>

                </tbody>

              </table>

            </div>

          </section>

          <section className="rounded-2xl border bg-white p-6">

            <div className="flex items-center gap-3">

              <BookOpen className="text-blue-600" />

              <h2 className="text-xl font-bold">
                Final Conclusion
              </h2>

            </div>

            <div className="mt-5 rounded-xl bg-slate-50 p-5">

              {result.isConflictEquivalent ? (

                <p className="font-semibold text-green-700">
                  S1 and S2 are conflict equivalent.
                  Therefore, they are also view equivalent.
                </p>

              ) : result.isViewEquivalent ? (

                <p className="font-semibold text-purple-700">
                  S1 and S2 are view equivalent but not
                  conflict equivalent.
                </p>

              ) : (

                <p className="font-semibold text-red-700">
                  S1 and S2 are neither conflict equivalent
                  nor view equivalent.
                </p>

              )}

            </div>

          </section>

        </>

      )}

    </div>
  );
}

function ResultCard({ title, value }) {
  return (
    <div
      className={`rounded-2xl border p-6 ${
        value
          ? 'border-green-200 bg-green-50'
          : 'border-red-200 bg-red-50'
      }`}
    >

      <p className="font-semibold">
        {title}
      </p>

      <div className="mt-4 flex items-center gap-3">

        {value
          ? <CheckCircle className="text-green-600" size={30} />
          : <XCircle className="text-red-600" size={30} />}

        <p className="text-2xl font-bold">
          {value ? 'YES' : 'NO'}
        </p>

      </div>

    </div>
  );
}

function Condition({ title, description, passed }) {
  return (
    <div className="flex items-start gap-4 rounded-xl border p-4">

      <div className="mt-1">

        {passed
          ? <CheckCircle className="text-green-600" />
          : <XCircle className="text-red-600" />}

      </div>

      <div>

        <h3 className="font-semibold">
          {title}
        </h3>

        <p className="mt-1 text-sm text-slate-500">
          {description}
        </p>

      </div>

    </div>
  );
}