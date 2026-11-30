import { useEffect, useState } from 'react';

import { Link } from 'react-router';

import {
  Database,
  Activity,
  RefreshCw,
  ArrowLeft,
  CheckCircle,
  XCircle,
  Clock,
  Eye,
} from 'lucide-react';

import {
  getDbmsTransactions,
  getDbmsStatistics,
  getDbmsDatabaseInformation,
  getDbmsTransactionDetails,
} from '../services/api';

import TransactionTimeline from
  '../components/transactions/TransactionTimeline';

export default function AdminTransactions() {
  const [transactions, setTransactions] = useState([]);
  const [statistics, setStatistics] = useState(null);
  const [database, setDatabase] = useState(null);
  const [selected, setSelected] = useState(null);

  const [loading, setLoading] = useState(true);
  const [detailLoading, setDetailLoading] = useState(false);
  const [error, setError] = useState('');

  const [filter, setFilter] = useState('ALL');
  const [search, setSearch] = useState('');

  async function loadDashboard() {
    setLoading(true);
    setError('');

    try {
      const [tx, stats, db] = await Promise.all([
        getDbmsTransactions(100),
        getDbmsStatistics(),
        getDbmsDatabaseInformation(),
      ]);

      setTransactions(tx.data || []);
      setStatistics(stats.data);
      setDatabase(db.data);
    } catch (err) {
      setError(err.message || 'Unable to load transactions.');
    } finally {
      setLoading(false);
    }
  }

  async function openTransaction(transactionId) {
    setDetailLoading(true);
    setError('');
    setSelected(null);

    try {
      const response = await getDbmsTransactionDetails(
        transactionId
      );

      setSelected(response.data);
    } catch (err) {
      setError(err.message || 'Unable to load transaction.');
    } finally {
      setDetailLoading(false);
    }
  }

  useEffect(() => {
    loadDashboard();
  }, []);

  const summary = statistics?.summary || {};

  const filteredTransactions = transactions.filter(tx => {
    const statusMatches =
      filter === 'ALL' || tx.status === filter;

    const text = [
      tx.transaction_id,
      tx.transaction_name,
      tx.user_name,
      tx.status,
    ].filter(Boolean).join(' ').toLowerCase();

    return (
      statusMatches &&
      text.includes(search.toLowerCase())
    );
  });

  return (
    <main className="flex-1 bg-slate-50">

      <div className="mx-auto max-w-7xl px-4 py-8">

        <Link
          to="/admin/dbms-lab"
          className="inline-flex items-center gap-2 text-sm font-semibold text-blue-600"
        >

          <ArrowLeft size={18} />

          Back to DBMS Laboratory

        </Link>

        <div className="my-7 flex flex-wrap items-center justify-between gap-4">

          <div className="flex items-center gap-4">

            <div className="rounded-2xl bg-blue-100 p-4 text-blue-700">

              <Database size={35} />

            </div>

            <div>

              <h1 className="text-3xl font-bold">
                Actual Transaction Monitor
              </h1>

              <p className="mt-2 text-slate-500">
                Application-level MySQL transaction traces
              </p>

            </div>

          </div>

          <button
            onClick={loadDashboard}
            disabled={loading}
            className="flex items-center gap-3 rounded-xl bg-blue-600 px-5 py-3 font-semibold text-white disabled:opacity-50"
          >

            <RefreshCw size={18} />

            Refresh

          </button>

        </div>

        {error && (

          <div className="mb-6 rounded-xl bg-red-100 p-4 text-red-700">
            {error}
          </div>

        )}

        <div className="mb-7 rounded-xl bg-amber-50 p-4 text-sm text-amber-800">

          This monitor displays persisted application
          transaction traces. It does not display every
          currently active MySQL transaction or all
          internal database locks.

        </div>

        <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">

          <StatCard
            title="Total Transactions"
            value={summary.total_transactions}
            icon={<Activity />}
            color="text-blue-600"
          />

          <StatCard
            title="Committed"
            value={summary.committed_transactions}
            icon={<CheckCircle />}
            color="text-green-600"
          />

          <StatCard
            title="Rolled Back"
            value={summary.rolled_back_transactions}
            icon={<XCircle />}
            color="text-red-600"
          />

          <StatCard
            title="Unknown Status"
            value={summary.unknown_transactions}
            icon={<Database />}
            color="text-amber-600"
          />

          <StatCard
            title="Average Duration (ms)"
            value={summary.average_duration_ms}
            icon={<Clock />}
            color="text-purple-600"
          />

        </section>

        <section className="mt-7 rounded-2xl border bg-white p-6">

          <h2 className="text-xl font-bold">
            Database Configuration
          </h2>

          <div className="mt-5 grid gap-5 md:grid-cols-4">

            <Detail
              label="Database"
              value={database?.database_name}
            />

            <Detail
              label="MySQL Version"
              value={database?.mysql_version}
            />

            <Detail
              label="Isolation Level"
              value={database?.isolation_level}
            />

            <Detail
              label="Autocommit"
              value={
                database
                  ? Number(database.autocommit_status)
                    ? 'Enabled'
                    : 'Disabled'
                  : '—'
              }
            />

          </div>

        </section>

        {/* Transaction Type Statistics */}

        <section className="mt-7 rounded-2xl border bg-white p-6">

          <h2 className="text-xl font-bold">
            Business Transaction Statistics
          </h2>

          <div className="mt-5 overflow-x-auto">

            <table className="w-full text-sm">

              <thead className="bg-slate-100">

                <tr>
                  <th className="border p-3 text-left">
                    Transaction Type
                  </th>

                  <th className="border p-3">Total</th>
                  <th className="border p-3">Committed</th>
                  <th className="border p-3">Rolled Back</th>
                </tr>

              </thead>

              <tbody>

                {(statistics?.transactionTypes || []).map(
                  (row, index) => (

                    <tr key={index}>

                      <td className="border p-3 font-semibold">
                        {row.transaction_name}
                      </td>

                      <td className="border p-3 text-center">
                        {row.total}
                      </td>

                      <td className="border p-3 text-center text-green-700">
                        {row.committed}
                      </td>

                      <td className="border p-3 text-center text-red-700">
                        {row.rolled_back}
                      </td>

                    </tr>

                  )
                )}

              </tbody>

            </table>

          </div>

        </section>

        {/* Operation Distribution */}

        <section className="mt-7 rounded-2xl border bg-white p-6">

          <h2 className="text-xl font-bold">
            Recorded SQL Operation Distribution
          </h2>

          <div className="mt-5 space-y-4">

            {(statistics?.operations || []).map(
              (operation, index) => {

                const total = (
                  statistics?.operations || []
                ).reduce(
                  (sum, row) =>
                    sum + Number(row.total || 0),
                  0
                );

                const percentage = total
                  ? Number(operation.total) / total * 100
                  : 0;

                return (

                  <div key={index}>

                    <div className="mb-2 flex justify-between text-sm">

                      <span className="font-semibold">
                        {operation.operation_type}
                      </span>

                      <span>
                        {operation.total}
                        {' '}
                        ({percentage.toFixed(1)}%)
                      </span>

                    </div>

                    <div className="h-3 overflow-hidden rounded-full bg-slate-100">

                      <div
                        className="h-full rounded-full bg-blue-600"
                        style={{ width: `${percentage}%` }}
                      />

                    </div>

                  </div>

                );
              }
            )}

          </div>

        </section>

        {/* Transaction History */}

        <section className="mt-7 overflow-hidden rounded-2xl border bg-white">

          <div className="border-b p-6">

            <h2 className="text-xl font-bold">
              Transaction History
            </h2>

            <div className="mt-5 grid gap-3 md:grid-cols-2">

              <input
                value={search}
                onChange={e => setSearch(e.target.value)}
                placeholder="Search transaction name, user or ID"
                className="rounded-lg border px-4 py-3"
              />

              <select
                value={filter}
                onChange={e => setFilter(e.target.value)}
                className="rounded-lg border px-4 py-3"
              >

                <option value="ALL">All Statuses</option>
                <option value="COMMITTED">Committed</option>
                <option value="ROLLED_BACK">Rolled Back</option>
                <option value="ACTIVE">Active Records</option>
                <option value="UNKNOWN">Unknown</option>

              </select>

            </div>

          </div>

          <div className="overflow-x-auto">

            <table className="w-full text-left text-sm">

              <thead className="bg-slate-100">

                <tr>

                  {[
                    'Transaction',
                    'User',
                    'Status',
                    'Duration',
                    'Started At',
                    'Action',
                  ].map(label => (

                    <th key={label} className="p-4">
                      {label}
                    </th>

                  ))}

                </tr>

              </thead>

              <tbody>

                {filteredTransactions.map(tx => (

                  <tr
                    key={tx.transaction_id}
                    className="border-b hover:bg-slate-50"
                  >

                    <td className="p-4 font-semibold">
                      {tx.transaction_name}
                    </td>

                    <td className="p-4">
                      {tx.user_name || 'System'}
                    </td>

                    <td className="p-4">

                      <StatusBadge status={tx.status} />

                    </td>

                    <td className="p-4">
                      {tx.duration_ms ?? '—'} ms
                    </td>

                    <td className="p-4">
                      {tx.started_at
                        ? new Date(tx.started_at).toLocaleString()
                        : '—'}
                    </td>

                    <td className="p-4">

                      <button
                        disabled={detailLoading}
                        onClick={() =>
                          openTransaction(tx.transaction_id)
                        }
                        className="inline-flex items-center gap-2 font-semibold text-blue-600 disabled:opacity-50"
                      >

                        <Eye size={17} />

                        View Details

                      </button>

                    </td>

                  </tr>

                ))}

              </tbody>

            </table>

          </div>

          {loading && (

            <p className="p-8 text-center text-slate-500">
              Loading transaction history...
            </p>

          )}

          {!loading && !filteredTransactions.length && (

            <p className="p-8 text-center text-slate-500">
              No matching transaction traces.
            </p>

          )}

        </section>

        {detailLoading && (

          <p className="mt-6 rounded-xl bg-white p-6 text-slate-500">
            Loading transaction details...
          </p>

        )}

        {selected && (

          <section className="mt-7">

            <div className="mb-5 flex items-center justify-between">

              <h2 className="text-2xl font-bold">
                Selected Transaction
              </h2>

              <button
                onClick={() => setSelected(null)}
                className="rounded-lg border bg-white px-4 py-2 font-semibold"
              >
                Close Details
              </button>

            </div>

            <TransactionTimeline
              transaction={selected.transaction}
              operations={selected.operations || []}
              locks={selected.locks || []}
            />

          </section>

        )}

      </div>

    </main>
  );
}

function StatCard({ title, value, icon, color }) {
  return (
    <div className="rounded-2xl border bg-white p-5">

      <div className={color}>
        {icon}
      </div>

      <p className="mt-3 text-sm text-slate-500">
        {title}
      </p>

      <p className="mt-2 text-3xl font-bold">
        {value ?? '—'}
      </p>

    </div>
  );
}

function Detail({ label, value }) {
  return (
    <div>

      <p className="text-sm text-slate-500">
        {label}
      </p>

      <p className="mt-2 font-semibold">
        {value ?? '—'}
      </p>

    </div>
  );
}

function StatusBadge({ status }) {
  const colors = {
    COMMITTED: 'bg-green-100 text-green-700',
    ROLLED_BACK: 'bg-red-100 text-red-700',
    ACTIVE: 'bg-blue-100 text-blue-700',
    UNKNOWN: 'bg-amber-100 text-amber-700',
  };

  return (
    <span
      className={`rounded-lg px-3 py-1.5 text-xs font-bold ${
        colors[status] || 'bg-slate-100'
      }`}
    >
      {status}
    </span>
  );
}