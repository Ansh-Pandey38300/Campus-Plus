import { useState } from 'react';

import {
  Eye,
  Play,
  CheckCircle,
  XCircle,
  Database,
  ArrowRight,
  AlertTriangle,
  BookOpen,
} from 'lucide-react';

import ScheduleTable from './ScheduleTable';

import {
  analyzeDbmsView,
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

  blindWrite: [
    { transactionId: 'T1', type: 'WRITE', item: 'X' },
    { transactionId: 'T2', type: 'WRITE', item: 'X' },
    { transactionId: 'T1', type: 'WRITE', item: 'X' },
  ],

  notSerializable: [
    { transactionId: 'T1', type: 'READ', item: 'X' },
    { transactionId: 'T2', type: 'READ', item: 'X' },
    { transactionId: 'T1', type: 'WRITE', item: 'X' },
    { transactionId: 'T2', type: 'WRITE', item: 'X' },
  ],

  multipleItems: [
    { transactionId: 'T1', type: 'READ', item: 'X' },
    { transactionId: 'T1', type: 'WRITE', item: 'X' },
    { transactionId: 'T2', type: 'READ', item: 'X' },
    { transactionId: 'T2', type: 'WRITE', item: 'Y' },
    { transactionId: 'T3', type: 'READ', item: 'Y' },
    { transactionId: 'T3', type: 'WRITE', item: 'Z' },
  ],
};

export default function ViewSerializability() {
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

  async function analyze() {
    if (!schedule.length) {
      setError('Please add operations first.');
      return;
    }

    setLoading(true);
    setError('');
    setResult(null);

    try {
      const response = await analyzeDbmsView(schedule);

      setResult(response.data);
    } catch (err) {
      setError(
        err.message || 'View serializability analysis failed.'
      );
    } finally {
      setLoading(false);
    }
  }

  const initialReads = result?.initialReads || [];
  const updatedReads = result?.updatedReads || [];
  const finalWrites = result?.finalWrites || [];
  const blindWrites = result?.blindWrites || [];

  return (
    <div className="space-y-6">

      <section className="rounded-2xl border bg-white p-6">

        <div className="flex items-center gap-3">
          <Eye size={30} className="text-blue-600" />

          <h2 className="text-2xl font-bold">
            View Serializability Laboratory
          </h2>
        </div>

        <p className="mt-3 text-slate-500">
          Analyze initial reads, updated reads, final
          writes and blind writes to determine whether
          a schedule is view serializable.
        </p>

        <div className="mt-5 rounded-xl bg-amber-50 p-4 text-sm text-amber-800">
          Educational simulation. These operations
          do not execute SQL statements or modify
          the actual Campus Plus database.
        </div>

        <div className="mt-6 flex flex-wrap gap-3">

          {[
            ['serial', 'Serial Schedule'],
            ['serializable', 'Serializable Non-Serial'],
            ['blindWrite', 'Blind Write Example'],
            ['notSerializable', 'Not Serializable'],
            ['multipleItems', 'Multiple Data Items'],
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
        onClick={analyze}
        disabled={loading || !schedule.length}
        className="flex items-center gap-3 rounded-xl bg-blue-600 px-6 py-3 font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
      >
        <Play size={20} />

        {loading
          ? 'Analyzing...'
          : 'Analyze View Serializability'}
      </button>

      {error && (
        <div className="rounded-xl bg-red-100 p-4 text-red-700">
          {error}
        </div>
      )}

      {result && (
        <>

          {/* Statistics */}

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">

            <StatCard
              title="Initial Reads"
              value={initialReads.length}
              color="blue"
            />

            <StatCard
              title="Updated Reads"
              value={updatedReads.length}
              color="green"
            />

            <StatCard
              title="Final Writes"
              value={finalWrites.length}
              color="purple"
            />

            <StatCard
              title="Blind Writes"
              value={blindWrites.length}
              color="orange"
            />

          </div>

          {/* Main Analysis Result */}

          <section className="rounded-2xl border bg-white p-6">

            <h2 className="text-xl font-bold">
              Serializability Result
            </h2>

            <div className="mt-5 grid gap-4 md:grid-cols-2">

              <BooleanResult
                title="Conflict Serializable"
                value={result.isConflictSerializable}
              />

              <BooleanResult
                title="View Serializable"
                value={result.isViewSerializable}
              />

            </div>

            <div className="mt-5 rounded-xl bg-slate-50 p-5">

              <p className="text-sm text-slate-500">
                Equivalent Serial Order
              </p>

              <p className="mt-2 text-2xl font-bold">

                {result.equivalentSerialOrder
                  ? result.equivalentSerialOrder.join(' → ')
                  : result.isViewSerializable == null
                    ? 'Analysis limit reached'
                    : 'Not Possible'}

              </p>

              <p className="mt-3 text-sm text-slate-500">
                Analysis method: {result.analysisMethod || '—'}
              </p>

              <p className="mt-1 text-sm text-slate-500">
                Serial schedules tested: {result.testedSchedules ?? 0}
              </p>

            </div>

            {result.isViewSerializable === true &&
              result.isConflictSerializable === false && (

                <div className="mt-5 rounded-xl bg-purple-50 p-5 text-purple-800">

                  <h3 className="font-bold">
                    View Serializable but Not Conflict Serializable
                  </h3>

                  <p className="mt-2 text-sm">
                    This schedule demonstrates that view
                    serializability is more general than
                    conflict serializability.
                  </p>

                </div>

              )}

            {result.isViewSerializable == null && (

              <div className="mt-5 rounded-xl bg-amber-50 p-4 text-amber-800">

                The analyzer could not determine the result
                within its configured analysis limits.
                This does not mean the schedule is
                non-serializable.

              </div>

            )}

          </section>

          {/* Initial Reads */}

          <AnalysisSection
            title="1. Initial Read Analysis"
            description="A transaction reads the original value of a data item before any transaction writes to that item."
            icon={<Database size={25} />}
          >

            <div className="space-y-3">

              {initialReads.map((read, index) => (

                <div
                  key={index}
                  className="flex flex-wrap items-center gap-4 rounded-xl border border-blue-200 bg-blue-50 p-4"
                >

                  <div className="rounded-lg bg-slate-700 px-4 py-3 font-bold text-white">
                    Initial {read.item}
                  </div>

                  <ArrowRight className="text-blue-600" />

                  <div className="rounded-lg bg-blue-600 px-4 py-3 font-bold text-white">
                    {read.transactionId}
                  </div>

                  <div>
                    <p className="font-semibold">
                      READ({read.item})
                    </p>

                    <p className="text-sm text-slate-500">
                      Operation {read.operationId}
                    </p>
                  </div>

                </div>

              ))}

              {!initialReads.length && (
                <EmptyMessage text="No initial reads found." />
              )}

            </div>

          </AnalysisSection>

          {/* Updated Reads */}

          <AnalysisSection
            title="2. Updated Read Analysis"
            description="A transaction reads a value previously written by a transaction in the schedule."
            icon={<ArrowRight size={25} />}
          >

            <div className="space-y-3">

              {updatedReads.map((read, index) => (

                <div
                  key={index}
                  className="flex flex-wrap items-center gap-4 rounded-xl border border-green-200 bg-green-50 p-4"
                >

                  <div className="rounded-lg bg-orange-500 px-4 py-3 font-bold text-white">
                    {read.sourceTransaction}
                  </div>

                  <div>
                    <p className="text-sm font-semibold">
                      WRITE({read.item})
                    </p>

                    <p className="text-xs text-slate-500">
                      Step {read.sourceOperation}
                    </p>
                  </div>

                  <ArrowRight className="text-green-600" />

                  <div className="rounded-lg bg-blue-600 px-4 py-3 font-bold text-white">
                    {read.transactionId}
                  </div>

                  <div>
                    <p className="text-sm font-semibold">
                      READ({read.item})
                    </p>

                    <p className="text-xs text-slate-500">
                      Step {read.operationId}
                    </p>
                  </div>

                </div>

              ))}

              {!updatedReads.length && (
                <EmptyMessage text="No updated reads found." />
              )}

            </div>

          </AnalysisSection>

          {/* Final Writes */}

          <AnalysisSection
            title="3. Final Write Analysis"
            description="The last write operation on each data item determines its final writer."
            icon={<Database size={25} />}
          >

            <div className="overflow-x-auto">

              <table className="w-full text-sm">

                <thead className="bg-slate-100">

                  <tr>
                    <th className="border p-3">Data Item</th>
                    <th className="border p-3">Final Writer</th>
                    <th className="border p-3">Operation</th>
                  </tr>

                </thead>

                <tbody>

                  {finalWrites.map((write, index) => (

                    <tr key={index}>

                      <td className="border p-3 text-center font-bold">
                        {write.item}
                      </td>

                      <td className="border p-3 text-center">

                        <span className="rounded-lg bg-purple-100 px-3 py-2 font-semibold text-purple-700">
                          {write.transactionId}
                        </span>

                      </td>

                      <td className="border p-3 text-center">
                        Step {write.operationId}
                      </td>

                    </tr>

                  ))}

                </tbody>

              </table>

            </div>

            {!finalWrites.length && (
              <EmptyMessage text="No write operations found." />
            )}

          </AnalysisSection>

          {/* Blind Writes */}

          <AnalysisSection
            title="4. Blind Write Analysis"
            description="A transaction writes a data item without previously reading that item within the same transaction."
            icon={<AlertTriangle size={25} />}
          >

            <div className="space-y-3">

              {blindWrites.map((write, index) => (

                <div
                  key={index}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-orange-200 bg-orange-50 p-4"
                >

                  <div>

                    <p className="font-bold text-orange-800">
                      {write.transactionId}: WRITE({write.item})
                    </p>

                    <p className="mt-1 text-sm text-orange-700">
                      Operation {write.operationId}
                    </p>

                  </div>

                  <span className="rounded-lg bg-orange-200 px-3 py-2 text-sm font-semibold text-orange-800">
                    Blind Write
                  </span>

                </div>

              ))}

              {!blindWrites.length && (
                <EmptyMessage text="No blind writes detected." />
              )}

            </div>

          </AnalysisSection>

          {/* Equivalent Serial Schedule */}

          {result.equivalentSerialSchedule?.length > 0 && (

            <AnalysisSection
              title="5. Equivalent Serial Schedule"
              description="A serial schedule satisfying the required view-equivalence relationships."
              icon={<CheckCircle size={25} />}
            >

              <div className="overflow-x-auto">

                <table className="w-full text-sm">

                  <thead className="bg-slate-100">

                    <tr>
                      <th className="border p-3">Step</th>
                      <th className="border p-3">Transaction</th>
                      <th className="border p-3">Operation</th>
                      <th className="border p-3">Data Item</th>
                    </tr>

                  </thead>

                  <tbody>

                    {result.equivalentSerialSchedule.map(
                      (op, index) => (

                        <tr key={index}>

                          <td className="border p-3 text-center">
                            {index + 1}
                          </td>

                          <td className="border p-3 text-center font-semibold">
                            {op.transactionId}
                          </td>

                          <td className="border p-3 text-center">
                            {op.type}
                          </td>

                          <td className="border p-3 text-center">
                            {op.item}
                          </td>

                        </tr>

                      )
                    )}

                  </tbody>

                </table>

              </div>

            </AnalysisSection>

          )}

          {/* Theory */}

          <section className="rounded-2xl border bg-white p-6">

            <div className="flex items-center gap-3">

              <BookOpen className="text-blue-600" />

              <h2 className="text-xl font-bold">
                Conditions of View Equivalence
              </h2>

            </div>

            <div className="mt-5 space-y-4">

              {[
                [
                  'Initial Read',
                  'The same transactions must read the initial values of the same data items in both schedules.',
                ],
                [
                  'Read-from Relationship',
                  'Every read must obtain its value from the corresponding write in both schedules.',
                ],
                [
                  'Final Write',
                  'The final writer of every data item must be the same in both schedules.',
                ],
              ].map(([title, description], index) => (

                <div
                  key={title}
                  className="rounded-xl bg-slate-50 p-5"
                >

                  <h3 className="font-bold">
                    {index + 1}. {title}
                  </h3>

                  <p className="mt-2 text-sm text-slate-600">
                    {description}
                  </p>

                </div>

              ))}

            </div>

          </section>

        </>
      )}

    </div>
  );
}

function StatCard({ title, value, color }) {
  const colors = {
    blue: 'text-blue-700',
    green: 'text-green-700',
    purple: 'text-purple-700',
    orange: 'text-orange-700',
  };

  return (
    <div className="rounded-xl border bg-white p-5">

      <p className="text-sm text-slate-500">
        {title}
      </p>

      <p className={`mt-3 text-3xl font-bold ${colors[color]}`}>
        {value}
      </p>

    </div>
  );
}

function BooleanResult({ title, value }) {
  const unknown = value == null;

  return (
    <div
      className={`rounded-xl border p-5 ${
        unknown
          ? 'bg-amber-50 border-amber-200'
          : value
            ? 'bg-green-50 border-green-200'
            : 'bg-red-50 border-red-200'
      }`}
    >

      <p className="font-semibold">{title}</p>

      <div className="mt-3 flex items-center gap-3">

        {unknown
          ? <AlertTriangle className="text-amber-600" />
          : value
            ? <CheckCircle className="text-green-600" />
            : <XCircle className="text-red-600" />}

        <span className="text-xl font-bold">
          {unknown ? 'UNDETERMINED' : value ? 'YES' : 'NO'}
        </span>

      </div>

    </div>
  );
}

function AnalysisSection({
  title,
  description,
  icon,
  children,
}) {
  return (
    <section className="rounded-2xl border bg-white p-6">

      <div className="flex items-center gap-3">

        <div className="text-blue-600">
          {icon}
        </div>

        <h2 className="text-xl font-bold">
          {title}
        </h2>

      </div>

      <p className="mb-5 mt-3 text-sm text-slate-500">
        {description}
      </p>

      {children}

    </section>
  );
}

function EmptyMessage({ text }) {
  return (
    <p className="rounded-xl bg-slate-50 p-5 text-center text-sm text-slate-500">
      {text}
    </p>
  );
}