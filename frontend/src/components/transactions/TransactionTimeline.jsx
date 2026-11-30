import {
  Database,
  PlayCircle,
  CheckCircle,
  XCircle,
  Eye,
  Pencil,
  PlusCircle,
  Trash2,
  AlertTriangle,
  Lock,
  Clock,
} from 'lucide-react';

const OPERATION_CONFIG = {
  BEGIN: {
    icon: PlayCircle,
    color: 'bg-blue-100 text-blue-700',
  },
  READ: {
    icon: Eye,
    color: 'bg-cyan-100 text-cyan-700',
  },
  WRITE: {
    icon: Pencil,
    color: 'bg-orange-100 text-orange-700',
  },
  INSERT: {
    icon: PlusCircle,
    color: 'bg-purple-100 text-purple-700',
  },
  UPDATE: {
    icon: Pencil,
    color: 'bg-amber-100 text-amber-700',
  },
  DELETE: {
    icon: Trash2,
    color: 'bg-red-100 text-red-700',
  },
  COMMIT: {
    icon: CheckCircle,
    color: 'bg-green-100 text-green-700',
  },
  ROLLBACK: {
    icon: XCircle,
    color: 'bg-red-100 text-red-700',
  },
  ERROR: {
    icon: AlertTriangle,
    color: 'bg-red-100 text-red-700',
  },
};

function formatDate(value) {
  if (!value) return '—';

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return String(value);
  }

  return date.toLocaleString();
}

function Detail({ label, value }) {
  return (
    <div>
      <p className="text-xs text-slate-500">
        {label}
      </p>

      <p className="mt-1 break-words text-sm font-semibold">
        {value ?? '—'}
      </p>
    </div>
  );
}

function ValuePanel({ title, value }) {
  return (
    <div className="rounded-lg border bg-slate-50 p-3">

      <p className="mb-2 text-xs font-semibold">
        {title}
      </p>

      <pre className="whitespace-pre-wrap break-all text-xs">
        {value == null
          ? '—'
          : typeof value === 'string'
            ? value
            : JSON.stringify(value, null, 2)}
      </pre>

    </div>
  );
}

export default function TransactionTimeline({
  transaction,
  operations = [],
  locks = [],
}) {
  const orderedOperations = [...operations].sort(
    (a, b) =>
      Number(a.operation_order) -
      Number(b.operation_order)
  );

  return (
    <div className="space-y-6">

      {/* Transaction Information */}

      {transaction && (

        <section className="rounded-2xl border bg-white p-6">

          <div className="flex items-center gap-3">

            <Database
              size={28}
              className="text-blue-600"
            />

            <h2 className="text-xl font-bold">
              {transaction.transaction_name}
            </h2>

          </div>

          <p className="mt-3 break-all text-xs text-slate-500">
            Transaction ID: {transaction.transaction_id}
          </p>

          <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">

            <Detail
              label="Status"
              value={transaction.status}
            />

            <Detail
              label="User"
              value={transaction.user_name || 'System'}
            />

            <Detail
              label="Connection ID"
              value={transaction.connection_id}
            />

            <Detail
              label="Isolation Level"
              value={transaction.isolation_level}
            />

            <Detail
              label="Duration"
              value={
                transaction.duration_ms != null
                  ? `${transaction.duration_ms} ms`
                  : '—'
              }
            />

            <Detail
              label="Started At"
              value={formatDate(transaction.started_at)}
            />

            <Detail
              label="Ended At"
              value={formatDate(transaction.ended_at)}
            />

            <Detail
              label="Recorded Operations"
              value={orderedOperations.length}
            />

          </div>

          {transaction.error_message && (

            <div className="mt-5 rounded-xl bg-red-50 p-4 text-sm text-red-700">

              <p className="font-bold">
                Transaction Error
              </p>

              <p className="mt-2">
                {transaction.error_message}
              </p>

            </div>

          )}

        </section>

      )}

      {/* SQL Operation Timeline */}

      <section className="rounded-2xl border bg-white p-6">

        <div className="flex items-center gap-3">

          <Database className="text-blue-600" />

          <h2 className="text-xl font-bold">
            Actual SQL Operation Timeline
          </h2>

        </div>

        <p className="mt-3 text-sm text-slate-500">
          Application-level database operations recorded
          during transaction execution.
        </p>

        <div className="mt-6">

          {orderedOperations.map((operation, index) => {

            const config =
              OPERATION_CONFIG[operation.operation_type] ||
              {
                icon: Database,
                color: 'bg-slate-100 text-slate-700',
              };

            const Icon = config.icon;

            return (

              <div
                key={operation.id ?? index}
                className="relative flex gap-4 pb-6"
              >

                {index < orderedOperations.length - 1 && (

                  <div className="absolute bottom-0 left-5 top-10 w-0.5 bg-slate-200" />

                )}

                <div
                  className={`relative z-10 flex h-10 w-10 shrink-0 items-center justify-center rounded-full ${config.color}`}
                >

                  <Icon size={20} />

                </div>

                <div className="min-w-0 flex-1 rounded-xl border bg-white p-4">

                  <div className="flex flex-wrap items-center justify-between gap-3">

                    <h3 className="font-bold">

                      Step {operation.operation_order}
                      {' — '}
                      {operation.operation_type}

                    </h3>

                    <span className="flex items-center gap-1 text-xs text-slate-500">

                      <Clock size={14} />

                      {formatDate(operation.executed_at)}

                    </span>

                  </div>

                  <div className="mt-4 grid gap-4 sm:grid-cols-3">

                    <Detail
                      label="Table Name"
                      value={operation.table_name}
                    />

                    <Detail
                      label="Record ID"
                      value={operation.record_id}
                    />

                    <Detail
                      label="Attribute"
                      value={operation.attribute_name}
                    />

                  </div>

                  {operation.description && (

                    <div className="mt-4 break-words rounded-lg bg-slate-50 p-3 text-sm text-slate-600">

                      {operation.description}

                    </div>

                  )}

                  {(operation.old_value != null ||
                    operation.new_value != null) && (

                    <div className="mt-4 grid gap-3 md:grid-cols-2">

                      <ValuePanel
                        title="Old Value"
                        value={operation.old_value}
                      />

                      <ValuePanel
                        title="New Value"
                        value={operation.new_value}
                      />

                    </div>

                  )}

                </div>

              </div>

            );
          })}

          {!orderedOperations.length && (

            <div className="rounded-xl bg-slate-50 p-6 text-center text-slate-500">

              No SQL operations recorded.

            </div>

          )}

        </div>

      </section>

      {/* Lock Events */}

      <section className="rounded-2xl border bg-white p-6">

        <div className="flex items-center gap-3">

          <Lock className="text-purple-600" />

          <h2 className="text-xl font-bold">
            Observed Database Lock Events
          </h2>

        </div>

        <p className="mt-3 text-sm text-slate-500">
          Explicit locking query events observed by the
          application. This is not a complete inventory
          of internal MySQL InnoDB locks.
        </p>

        <div className="mt-6 overflow-x-auto">

          <table className="w-full text-sm">

            <thead className="bg-slate-100">

              <tr>

                {[
                  'Table',
                  'Record ID',
                  'Lock Type',
                  'Event Type',
                  'Event Time',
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

              {locks.map((lock, index) => (

                <tr
                  key={lock.id ?? index}
                  className="hover:bg-slate-50"
                >

                  <td className="border p-3">
                    {lock.table_name || '—'}
                  </td>

                  <td className="border p-3">
                    {lock.record_id ?? '—'}
                  </td>

                  <td className="border p-3">

                    <span
                      className={`rounded-lg px-3 py-1 font-semibold ${
                        lock.lock_type === 'EXCLUSIVE'
                          ? 'bg-purple-100 text-purple-700'
                          : 'bg-blue-100 text-blue-700'
                      }`}
                    >

                      {lock.lock_type}

                    </span>

                  </td>

                  <td className="border p-3">

                    <span
                      className={`rounded-lg px-3 py-1 font-semibold ${
                        lock.event_type === 'ACQUIRED'
                          ? 'bg-green-100 text-green-700'
                          : lock.event_type === 'WAITING'
                            ? 'bg-amber-100 text-amber-700'
                            : lock.event_type === 'FAILED'
                              ? 'bg-red-100 text-red-700'
                              : 'bg-slate-100 text-slate-700'
                      }`}
                    >

                      {lock.event_type}

                    </span>

                  </td>

                  <td className="border p-3">
                    {formatDate(lock.event_time)}
                  </td>

                </tr>

              ))}

            </tbody>

          </table>

        </div>

        {!locks.length && (

          <div className="mt-5 rounded-xl bg-slate-50 p-5 text-center text-slate-500">

            No explicit lock events recorded.

          </div>

        )}

      </section>

    </div>
  );
}