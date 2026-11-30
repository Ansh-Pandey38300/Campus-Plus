import { useState } from 'react';

import { Link } from 'react-router';

import {
    Database,
    ArrowLeft,
    ArrowRight,
    Activity,
    GitBranch,
    Eye,
    Lock,
    ArrowLeftRight,
    BookOpen,
    ShieldCheck,
    Layers,
    Clock,
} from 'lucide-react';

import ConflictAnalyzer from
    '../components/transactions/ConflictAnalyzer';

import ViewSerializability from
    '../components/transactions/ViewSerializability';

import ScheduleEquivalence from
    '../components/transactions/ScheduleEquivalence';

import LockVisualization from
    '../components/transactions/LockVisualization';

import NormalizationVisualization from
    '../components/transactions/NormalizationVisualization';

const TABS = [

    {
        id: 'normalization',
        title: 'Database Normalization',
        description: '1NF, 2NF, 3NF, BCNF and actual schema visualization',
        icon: Database,
    },
    {
        id: 'monitor',
        title: 'Transaction Monitor',
        description: 'Actual application transaction traces',
        icon: Activity,
    },

    {
        id: 'conflict',
        title: 'Conflict Serializability',
        description: 'Schedules and precedence graphs',
        icon: GitBranch,
    },

    {
        id: 'view',
        title: 'View Serializability',
        description: 'Read and write relationships',
        icon: Eye,
    },

    {
        id: 'equivalence',
        title: 'Schedule Equivalence',
        description: 'Compare two schedules',
        icon: ArrowLeftRight,
    },

    {
        id: 'locking',
        title: 'Two-Phase Locking',
        description: 'Locking and concurrency simulation',
        icon: Lock,
    },

    {
        id: 'theory',
        title: 'DBMS Concepts',
        description: 'Theory and viva preparation',
        icon: BookOpen,
    },
];

export default function AdminDbmsLab() {
    const [activeTab, setActiveTab] = useState('normalization');

    return (
        <main className="flex-1 bg-slate-50">

            <div className="mx-auto max-w-7xl px-4 py-8">

                {/* Navigation */}

                <Link
                    to="/admin"
                    className="inline-flex items-center gap-2 text-sm font-semibold text-blue-600"
                >

                    <ArrowLeft size={18} />

                    Back to Admin Dashboard

                </Link>

                {/* Main Header */}

                <section className="mt-6 rounded-3xl bg-slate-900 p-7 text-white md:p-10">

                    <div className="flex flex-wrap items-center gap-5">

                        <div className="rounded-2xl bg-blue-600 p-5">

                            <Database size={42} />

                        </div>

                        <div>

                            <p className="text-sm font-semibold tracking-wider text-blue-300">
                                CAMPUS PLUS / ADMINISTRATION
                            </p>

                            <h1 className="mt-2 text-3xl font-bold md:text-4xl">
                                DBMS Laboratory
                            </h1>

                            <p className="mt-3 max-w-2xl text-slate-300">
                                Database Normalization, Transaction Management,
                                Serializability and Concurrency Control.
                            </p>

                        </div>

                    </div>

                    <div className="mt-7 flex flex-wrap gap-3">

                        <span className="rounded-full bg-slate-700 px-4 py-2 text-sm">
                            MySQL
                        </span>

                        <span className="rounded-full bg-slate-700 px-4 py-2 text-sm">
                            Transaction Management
                        </span>

                        <span className="rounded-full bg-slate-700 px-4 py-2 text-sm">
                            Database Normalization
                        </span>

                        <span className="rounded-full bg-slate-700 px-4 py-2 text-sm">
                            Concurrency Control
                        </span>

                        <span className="rounded-full bg-slate-700 px-4 py-2 text-sm">
                            Educational Simulation
                        </span>

                    </div>

                </section>

                {/* Laboratory Navigation */}

                <section className="my-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">

                    {TABS.map(tab => {

                        const Icon = tab.icon;
                        const active = activeTab === tab.id;

                        return (

                            <button
                                key={tab.id}
                                onClick={() => setActiveTab(tab.id)}
                                className={`rounded-2xl border p-5 text-left transition ${active
                                        ? 'border-blue-600 bg-blue-50 ring-2 ring-blue-100'
                                        : 'border-slate-200 bg-white hover:border-blue-300'
                                    }`}
                            >

                                <div
                                    className={`inline-flex rounded-xl p-3 ${active
                                            ? 'bg-blue-600 text-white'
                                            : 'bg-slate-100 text-slate-600'
                                        }`}
                                >

                                    <Icon size={25} />

                                </div>

                                <h2 className="mt-4 font-bold text-slate-900">
                                    {tab.title}
                                </h2>

                                <p className="mt-2 text-sm text-slate-500">
                                    {tab.description}
                                </p>

                                {active && (

                                    <p className="mt-3 text-xs font-bold text-blue-600">
                                        CURRENT MODULE
                                    </p>

                                )}

                            </button>

                        );
                    })}

                </section>

                {/* Keep modules mounted so schedules survive tab changes */}

                <div hidden={activeTab !== 'normalization'}>
                    <NormalizationVisualization />
                </div>

                <div hidden={activeTab !== 'monitor'}>
                    <MonitorOverview />
                </div>

                <div hidden={activeTab !== 'conflict'}>
                    <ConflictAnalyzer />
                </div>

                <div hidden={activeTab !== 'view'}>
                    <ViewSerializability />
                </div>

                <div hidden={activeTab !== 'equivalence'}>
                    <ScheduleEquivalence />
                </div>

                <div hidden={activeTab !== 'locking'}>
                    <LockVisualization />
                </div>

                <div hidden={activeTab !== 'theory'}>
                    <TheoryModule />
                </div>

            </div>

        </main>
    );
}

function MonitorOverview() {
    return (
        <section className="rounded-2xl border bg-white p-7">

            <div className="flex items-center gap-3">

                <Activity size={30} className="text-blue-600" />

                <h2 className="text-2xl font-bold">
                    Actual Database Transaction Monitor
                </h2>

            </div>

            <p className="mt-4 text-slate-500">
                View application-level transaction traces
                recorded during instrumented Campus Plus
                business operations.
            </p>

            <div className="mt-6 grid gap-4 md:grid-cols-3">

                <Feature
                    icon={<Database />}
                    title="SQL Operations"
                    description="Inspect recorded SELECT, INSERT, UPDATE and DELETE operations."
                />

                <Feature
                    icon={<ShieldCheck />}
                    title="Transaction Status"
                    description="Inspect committed, rolled-back and unknown transaction outcomes."
                />

                <Feature
                    icon={<Lock />}
                    title="Observed Locks"
                    description="Inspect application-observed explicit locking query events."
                />

            </div>

            <Link
                to="/admin/transactions"
                className="mt-7 inline-flex items-center gap-3 rounded-xl bg-blue-600 px-6 py-3 font-semibold text-white"
            >

                Open Actual Transaction Monitor

                <ArrowRight size={20} />

            </Link>

            <div className="mt-6 rounded-xl bg-amber-50 p-4 text-sm text-amber-800">

                Actual transaction traces are distinct from
                theoretical schedules in the educational
                simulation modules.

            </div>

        </section>
    );
}

function Feature({ icon, title, description }) {
    return (
        <div className="rounded-xl border bg-slate-50 p-5">

            <div className="text-blue-600">
                {icon}
            </div>

            <h3 className="mt-3 font-bold">
                {title}
            </h3>

            <p className="mt-2 text-sm text-slate-500">
                {description}
            </p>

        </div>
    );
}

function TheoryModule() {
    return (
        <div className="space-y-6">

            <TheorySection
                title="1. Transaction Management"
                icon={<Database />}
            >

                <p className="text-slate-600">
                    A transaction is a logical unit of database
                    work containing one or more operations.
                    It should preserve the required database
                    consistency guarantees.
                </p>

                <pre className="mt-5 overflow-x-auto rounded-xl bg-slate-900 p-5 text-sm text-green-300">
                    {`START TRANSACTION;

SELECT * FROM requests
WHERE id = 1 FOR UPDATE;

-- Perform validated business operations.

COMMIT;

-- On failure, use ROLLBACK.`}
                </pre>

            </TheorySection>

            <TheorySection
                title="2. ACID Properties"
                icon={<ShieldCheck />}
            >

                <div className="grid gap-4 md:grid-cols-2">

                    {[
                        [
                            'Atomicity',
                            'All database operations in a transaction succeed together or are rolled back together.',
                            'Selecting an offer, creating its deal and closing its request can be grouped in one transaction.',
                        ],
                        [
                            'Consistency',
                            'A successful transaction must preserve database constraints and application invariants.',
                            'Foreign keys and unique constraints protect valid deal relationships.',
                        ],
                        [
                            'Isolation',
                            'Concurrent transactions are controlled according to the configured isolation level and locking behavior.',
                            'Explicit locking reads can protect a request while an offer is being selected.',
                        ],
                        [
                            'Durability',
                            'Committed database changes survive failures according to the database durability configuration.',
                            'A committed deal remains stored in MySQL.',
                        ],
                    ].map(([title, description, example]) => (

                        <div
                            key={title}
                            className="rounded-xl border bg-slate-50 p-5"
                        >

                            <h3 className="text-lg font-bold text-blue-700">
                                {title}
                            </h3>

                            <p className="mt-3 text-sm text-slate-600">
                                {description}
                            </p>

                            <p className="mt-4 text-sm">

                                <strong>Campus Plus example:</strong>
                                {' '}
                                {example}

                            </p>

                        </div>

                    ))}

                </div>

            </TheorySection>

            <TheorySection
                title="3. Transaction States"
                icon={<Activity />}
            >

                <div className="flex flex-wrap items-center gap-3">

                    {[
                        'Active',
                        'Partially Committed',
                        'Committed',
                        'Terminated',
                    ].map((state, index) => (

                        <div
                            key={state}
                            className="flex items-center gap-3"
                        >

                            {index > 0 && (
                                <ArrowRight
                                    size={18}
                                    className="text-slate-400"
                                />
                            )}

                            <span className="rounded-lg bg-blue-100 px-4 py-3 font-semibold text-blue-700">
                                {state}
                            </span>

                        </div>

                    ))}

                </div>

                <div className="mt-5 flex flex-wrap items-center gap-3">

                    {[
                        'Active',
                        'Failed',
                        'Aborted',
                        'Terminated',
                    ].map((state, index) => (

                        <div
                            key={state}
                            className="flex items-center gap-3"
                        >

                            {index > 0 && (
                                <ArrowRight
                                    size={18}
                                    className="text-slate-400"
                                />
                            )}

                            <span className="rounded-lg bg-red-100 px-4 py-3 font-semibold text-red-700">
                                {state}
                            </span>

                        </div>

                    ))}

                </div>

                <p className="mt-4 text-sm text-slate-500">
                    These are theoretical transaction states,
                    not all of which are individually recorded
                    by the application monitor.
                </p>

            </TheorySection>

            <TheorySection
                title="4. Serial and Non-Serial Schedules"
                icon={<Layers />}
            >

                <div className="grid gap-5 md:grid-cols-2">

                    <div className="rounded-xl border p-5">

                        <h3 className="font-bold">
                            Serial Schedule
                        </h3>

                        <p className="mt-2 text-sm text-slate-500">
                            Transactions execute without interleaving.
                        </p>

                        <ScheduleExample
                            rows={[
                                ['R(X)', '—'],
                                ['W(X)', '—'],
                                ['—', 'R(X)'],
                                ['—', 'W(X)'],
                            ]}
                        />

                    </div>

                    <div className="rounded-xl border p-5">

                        <h3 className="font-bold">
                            Non-Serial Schedule
                        </h3>

                        <p className="mt-2 text-sm text-slate-500">
                            Operations of different transactions
                            are interleaved.
                        </p>

                        <ScheduleExample
                            rows={[
                                ['R(X)', '—'],
                                ['—', 'R(Y)'],
                                ['W(X)', '—'],
                                ['—', 'R(X)'],
                            ]}
                        />

                    </div>

                </div>

            </TheorySection>

            <TheorySection
                title="5. Serializability Hierarchy"
                icon={<GitBranch />}
            >

                <div className="rounded-2xl border-2 border-slate-300 bg-slate-50 p-5">

                    <p className="mb-4 font-bold">
                        All Schedules
                    </p>

                    <div className="rounded-2xl border-2 border-purple-300 bg-purple-50 p-5">

                        <p className="mb-4 font-bold text-purple-800">
                            View Serializable Schedules
                        </p>

                        <div className="rounded-2xl border-2 border-blue-300 bg-blue-50 p-5">

                            <p className="mb-4 font-bold text-blue-800">
                                Conflict Serializable Schedules
                            </p>

                            <div className="rounded-xl border-2 border-green-300 bg-green-50 p-5">

                                <p className="font-bold text-green-800">
                                    Serial Schedules
                                </p>

                            </div>

                        </div>

                    </div>

                </div>

                <p className="mt-5 text-sm text-slate-600">
                    Every serial schedule is conflict serializable.
                    Every conflict-serializable schedule is view
                    serializable. The reverse implications do not
                    hold in general.
                </p>

            </TheorySection>

            <TheorySection
                title="6. Concurrency Problems"
                icon={<Clock />}
            >

                <div className="grid gap-4 md:grid-cols-2">

                    {[
                        [
                            'Lost Update',
                            'One transaction overwrites an update made by another transaction.',
                        ],
                        [
                            'Dirty Read',
                            'A transaction reads data written by another transaction that has not committed.',
                        ],
                        [
                            'Non-Repeatable Read',
                            'Repeated reads of the same row return different committed values.',
                        ],
                        [
                            'Phantom Read',
                            'Repeated predicate queries return different sets of matching rows.',
                        ],
                        [
                            'Deadlock',
                            'Transactions form a circular dependency while waiting for resources.',
                        ],
                        [
                            'Starvation',
                            'A transaction is repeatedly delayed and cannot obtain the required resource.',
                        ],
                    ].map(([title, description]) => (

                        <div
                            key={title}
                            className="rounded-xl border bg-slate-50 p-5"
                        >

                            <h3 className="font-bold">
                                {title}
                            </h3>

                            <p className="mt-2 text-sm text-slate-600">
                                {description}
                            </p>

                        </div>

                    ))}

                </div>

            </TheorySection>

            <TheorySection
                title="7. Database Isolation Levels"
                icon={<Lock />}
            >

                <div className="overflow-x-auto">

                    <table className="w-full text-sm">

                        <thead className="bg-slate-100">

                            <tr>
                                <th className="border p-3">Isolation Level</th>
                                <th className="border p-3">Dirty Read</th>
                                <th className="border p-3">Non-Repeatable Read</th>
                                <th className="border p-3">Phantom Read</th>
                            </tr>

                        </thead>

                        <tbody>

                            {[
                                ['READ UNCOMMITTED', true, true, true],
                                ['READ COMMITTED', false, true, true],
                                ['REPEATABLE READ', false, false, true],
                                ['SERIALIZABLE', false, false, false],
                            ].map(([level, dirty, repeat, phantom]) => (

                                <tr key={level}>

                                    <td className="border p-3 font-semibold">
                                        {level}
                                    </td>

                                    {[dirty, repeat, phantom].map(
                                        (possible, index) => (

                                            <td
                                                key={index}
                                                className={`border p-3 text-center font-semibold ${possible
                                                        ? 'text-red-600'
                                                        : 'text-green-600'
                                                    }`}
                                            >

                                                {possible
                                                    ? 'Possible'
                                                    : 'Prevented'}

                                            </td>

                                        )
                                    )}

                                </tr>

                            ))}

                        </tbody>

                    </table>

                </div>

                <p className="mt-4 text-sm text-slate-500">
                    This table represents standard SQL isolation
                    guarantees. MySQL InnoDB implementation
                    details differ, particularly for consistent
                    reads and next-key locking under REPEATABLE READ.
                </p>

            </TheorySection>

            <TheorySection
                title="8. Two-Phase Locking Protocol"
                icon={<Lock />}
            >

                <div className="space-y-4">

                    {[
                        [
                            'Basic 2PL',
                            'A transaction cannot acquire a new lock after it begins releasing locks.',
                        ],
                        [
                            'Strict 2PL',
                            'Basic 2PL with exclusive locks held until commit or rollback.',
                        ],
                        [
                            'Rigorous 2PL',
                            'All shared and exclusive locks are held until commit or rollback.',
                        ],
                        [
                            'Conservative 2PL',
                            'A transaction obtains all required locks before execution, avoiding hold-and-wait deadlocks when acquisition is performed atomically.',
                        ],
                    ].map(([title, description]) => (

                        <div
                            key={title}
                            className="rounded-xl bg-slate-50 p-5"
                        >

                            <h3 className="font-bold text-blue-700">
                                {title}
                            </h3>

                            <p className="mt-2 text-sm text-slate-600">
                                {description}
                            </p>

                        </div>

                    ))}

                </div>

            </TheorySection>

        </div>
    );
}

function TheorySection({ title, icon, children }) {
    return (
        <section className="rounded-2xl border bg-white p-6">

            <div className="mb-5 flex items-center gap-3">

                <div className="text-blue-600">
                    {icon}
                </div>

                <h2 className="text-xl font-bold">
                    {title}
                </h2>

            </div>

            {children}

        </section>
    );
}

function ScheduleExample({ rows }) {
    return (
        <table className="mt-4 w-full text-sm">

            <thead className="bg-slate-100">

                <tr>
                    <th className="border p-2">Step</th>
                    <th className="border p-2">T1</th>
                    <th className="border p-2">T2</th>
                </tr>

            </thead>

            <tbody>

                {rows.map(([t1, t2], index) => (

                    <tr key={index}>

                        <td className="border p-2 text-center">
                            {index + 1}
                        </td>

                        <td className="border p-2 text-center font-semibold text-blue-700">
                            {t1}
                        </td>

                        <td className="border p-2 text-center font-semibold text-purple-700">
                            {t2}
                        </td>

                    </tr>

                ))}

            </tbody>

        </table>
    );
}