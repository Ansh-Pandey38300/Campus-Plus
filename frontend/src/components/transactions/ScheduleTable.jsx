import {
  Plus,
  Trash2,
  ArrowUp,
  ArrowDown,
  Database,
} from 'lucide-react';

export default function ScheduleTable({
  schedule = [],
  setSchedule,
}) {
  const transactions = [
    ...new Set(
      schedule.map(operation => operation.transactionId)
    ),
  ];

  const readCount = schedule.filter(
    operation => operation.type === 'READ'
  ).length;

  const writeCount = schedule.filter(
    operation => operation.type === 'WRITE'
  ).length;

  function addOperation() {
    if (schedule.length >= 200) return;

    setSchedule([
      ...schedule,
      {
        transactionId: 'T1',
        type: 'READ',
        item: 'X',
      },
    ]);
  }

  function updateOperation(index, field, value) {
    setSchedule(
      schedule.map((operation, i) =>
        i === index
          ? {
              ...operation,
              [field]: value,
            }
          : operation
      )
    );
  }

  function removeOperation(index) {
    setSchedule(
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

    setSchedule(updated);
  }

  function clearSchedule() {
    setSchedule([]);
  }

  return (
    <div className="space-y-6">

      {/* Schedule Builder */}

      <section className="rounded-2xl border bg-white p-6">

        <div className="flex flex-wrap items-center justify-between gap-4">

          <div>

            <h2 className="text-xl font-bold text-slate-900">
              Transaction Schedule Builder
            </h2>

            <p className="mt-2 text-sm text-slate-500">
              Create, modify and reorder transaction operations.
            </p>

          </div>

          <div className="flex flex-wrap gap-3">

            <button
              type="button"
              onClick={clearSchedule}
              className="flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 px-4 py-2 font-semibold text-red-700 hover:bg-red-100"
            >
              <Trash2 size={17} />

              Clear
            </button>

            <button
              type="button"
              onClick={addOperation}
              disabled={schedule.length >= 200}
              className="flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
            >
              <Plus size={18} />

              Add Operation
            </button>

          </div>

        </div>

        {/* Schedule Statistics */}

        <div className="mt-5 grid gap-4 sm:grid-cols-3">

          <div className="rounded-xl bg-blue-50 p-4">

            <p className="text-sm text-blue-700">
              Transactions
            </p>

            <p className="mt-2 text-2xl font-bold text-blue-900">
              {transactions.length}
            </p>

          </div>

          <div className="rounded-xl bg-green-50 p-4">

            <p className="text-sm text-green-700">
              Read Operations
            </p>

            <p className="mt-2 text-2xl font-bold text-green-900">
              {readCount}
            </p>

          </div>

          <div className="rounded-xl bg-orange-50 p-4">

            <p className="text-sm text-orange-700">
              Write Operations
            </p>

            <p className="mt-2 text-2xl font-bold text-orange-900">
              {writeCount}
            </p>

          </div>

        </div>

        {/* Editable Operations Table */}

        <div className="mt-6 overflow-x-auto">

          <table className="w-full text-sm">

            <thead className="bg-slate-100">

              <tr>

                {[
                  'Step',
                  'Transaction',
                  'Operation',
                  'Data Item',
                  'Notation',
                  'Actions',
                ].map(label => (

                  <th
                    key={label}
                    className="border border-slate-200 p-3 text-left font-semibold"
                  >
                    {label}
                  </th>

                ))}

              </tr>

            </thead>

            <tbody>

              {schedule.map((operation, index) => (

                <tr
                  key={index}
                  className="hover:bg-slate-50"
                >

                  <td className="border border-slate-200 p-3 font-bold">
                    {index + 1}
                  </td>

                  <td className="border border-slate-200 p-3">

                    <input
                      type="text"
                      value={operation.transactionId}
                      maxLength={100}
                      placeholder="T1"
                      onChange={event =>
                        updateOperation(
                          index,
                          'transactionId',
                          event.target.value
                        )
                      }
                      className="w-24 rounded-lg border border-slate-300 px-3 py-2 outline-none focus:border-blue-500"
                    />

                  </td>

                  <td className="border border-slate-200 p-3">

                    <select
                      value={operation.type}
                      onChange={event =>
                        updateOperation(
                          index,
                          'type',
                          event.target.value
                        )
                      }
                      className="rounded-lg border border-slate-300 px-3 py-2"
                    >

                      <option value="READ">
                        READ
                      </option>

                      <option value="WRITE">
                        WRITE
                      </option>

                    </select>

                  </td>

                  <td className="border border-slate-200 p-3">

                    <input
                      type="text"
                      value={operation.item}
                      maxLength={200}
                      placeholder="X"
                      onChange={event =>
                        updateOperation(
                          index,
                          'item',
                          event.target.value
                        )
                      }
                      className="w-28 rounded-lg border border-slate-300 px-3 py-2 outline-none focus:border-blue-500"
                    />

                  </td>

                  <td className="border border-slate-200 p-3">

                    <OperationNotation
                      operation={operation}
                    />

                  </td>

                  <td className="border border-slate-200 p-3">

                    <div className="flex items-center gap-2">

                      <button
                        type="button"
                        title="Move operation up"
                        disabled={index === 0}
                        onClick={() =>
                          moveOperation(index, -1)
                        }
                        className="rounded-lg border p-2 hover:bg-blue-50 disabled:opacity-30"
                      >
                        <ArrowUp size={16} />
                      </button>

                      <button
                        type="button"
                        title="Move operation down"
                        disabled={
                          index === schedule.length - 1
                        }
                        onClick={() =>
                          moveOperation(index, 1)
                        }
                        className="rounded-lg border p-2 hover:bg-blue-50 disabled:opacity-30"
                      >
                        <ArrowDown size={16} />
                      </button>

                      <button
                        type="button"
                        title="Delete operation"
                        onClick={() =>
                          removeOperation(index)
                        }
                        className="rounded-lg bg-red-50 p-2 text-red-600 hover:bg-red-100"
                      >
                        <Trash2 size={16} />
                      </button>

                    </div>

                  </td>

                </tr>

              ))}

              {!schedule.length && (

                <tr>

                  <td
                    colSpan={6}
                    className="border p-8 text-center text-slate-500"
                  >
                    No operations added.
                    Click Add Operation to begin.
                  </td>

                </tr>

              )}

            </tbody>

          </table>

        </div>

      </section>

      {/* Transaction Schedule Visualization */}

      <section className="rounded-2xl border bg-white p-6">

        <div className="flex items-center gap-3">

          <Database
            size={25}
            className="text-blue-600"
          />

          <h2 className="text-xl font-bold">
            Transaction Schedule Visualization
          </h2>

        </div>

        <p className="mt-3 text-sm text-slate-500">
          Operations are displayed in execution order,
          with a separate column for each transaction.
        </p>

        <div className="mt-5 overflow-x-auto">

          <table className="w-full text-sm">

            <thead>

              <tr className="bg-slate-100">

                <th className="border border-slate-200 p-4">
                  Time / Step
                </th>

                {transactions.map(
                  (transaction, index) => (

                    <th
                      key={transaction}
                      className={`border border-slate-200 p-4 font-bold ${
                        index % 2 === 0
                          ? 'bg-blue-100 text-blue-800'
                          : 'bg-purple-100 text-purple-800'
                      }`}
                    >
                      {transaction || 'Unnamed'}
                    </th>

                  )
                )}

              </tr>

            </thead>

            <tbody>

              {schedule.map((operation, index) => (

                <tr key={index}>

                  <td className="border border-slate-200 bg-slate-50 p-4 text-center font-bold">
                    {index + 1}
                  </td>

                  {transactions.map(transaction => (

                    <td
                      key={transaction}
                      className="border border-slate-200 p-4 text-center"
                    >

                      {operation.transactionId === transaction
                        ? (
                          <OperationNotation
                            operation={operation}
                          />
                        )
                        : (
                          <span className="text-slate-300">
                            —
                          </span>
                        )}

                    </td>

                  ))}

                </tr>

              ))}

              {!schedule.length && (

                <tr>

                  <td className="border p-6 text-center text-slate-500">
                    Add operations to visualize the schedule.
                  </td>

                </tr>

              )}

            </tbody>

          </table>

        </div>

        {/* Legend */}

        <div className="mt-5 flex flex-wrap gap-4">

          <div className="flex items-center gap-2">

            <span className="h-4 w-4 rounded bg-green-200" />

            <span className="text-sm text-slate-600">
              Read operation
            </span>

          </div>

          <div className="flex items-center gap-2">

            <span className="h-4 w-4 rounded bg-orange-200" />

            <span className="text-sm text-slate-600">
              Write operation
            </span>

          </div>

        </div>

      </section>

      {/* Mathematical Schedule Representation */}

      <section className="rounded-2xl border bg-slate-900 p-6 text-white">

        <h2 className="text-lg font-bold">
          Mathematical Schedule Representation
        </h2>

        <div className="mt-5 flex flex-wrap items-center gap-3">

          {schedule.map((operation, index) => (

            <span
              key={index}
              className="inline-flex items-center gap-3"
            >

              {index > 0 && (

                <span className="text-slate-400">
                  →
                </span>

              )}

              <span
                className={`rounded-lg px-3 py-2 font-mono font-semibold ${
                  operation.type === 'READ'
                    ? 'bg-green-900 text-green-200'
                    : 'bg-orange-900 text-orange-200'
                }`}
              >

                {operation.type === 'READ' ? 'R' : 'W'}

                <sub>
                  {operation.transactionId}
                </sub>

                ({operation.item})

              </span>

            </span>

          ))}

          {!schedule.length && (

            <p className="text-slate-400">
              Schedule is empty.
            </p>

          )}

        </div>

      </section>

    </div>
  );
}

function OperationNotation({ operation }) {
  const isRead = operation.type === 'READ';

  return (
    <span
      className={`inline-block rounded-lg px-3 py-2 font-mono text-sm font-bold ${
        isRead
          ? 'bg-green-100 text-green-800'
          : 'bg-orange-100 text-orange-800'
      }`}
    >

      {isRead ? 'R' : 'W'}

      <sub>
        {operation.transactionId}
      </sub>

      ({operation.item})

    </span>
  );
}