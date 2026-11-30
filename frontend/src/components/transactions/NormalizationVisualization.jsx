import {
  useState,
  useEffect,
} from 'react';

import {
  Database,
  Table2,
  KeyRound,
  GitBranch,
  ArrowDown,
  ArrowRight,
  RefreshCw,
  CheckCircle,
  AlertTriangle,
  Search,
  Layers,
} from 'lucide-react';

const API_BASE_URL = (
  import.meta.env.VITE_API_BASE_URL ||
  'http://localhost:3000'
).replace(/\/+$/, '');

const NORMAL_FORMS = [
  {
    name: '1NF',
    title: 'First Normal Form',
    definition:
      'Every attribute contains a single value from its domain. Repeating groups are eliminated.',
    condition:
      'Atomic attribute values and no repeating groups.',
    example:
      'Store multiple offers as separate rows in the offers table instead of multiple offer columns in requests.',
  },
  {
    name: '2NF',
    title: 'Second Normal Form',
    definition:
      'The relation is in 1NF and every non-prime attribute is fully dependent on every candidate key.',
    condition:
      'No partial dependency of a non-prime attribute on a candidate key.',
    example:
      'Store request information in requests and seller information in users instead of duplicating them inside offers.',
  },
  {
    name: '3NF',
    title: 'Third Normal Form',
    definition:
      'For every nontrivial functional dependency X → A, X is a superkey or A is a prime attribute.',
    condition:
      'No prohibited transitive dependency involving non-prime attributes.',
    example:
      'Store department names in departments and reference the department using department_id in users.',
  },
  {
    name: 'BCNF',
    title: 'Boyce-Codd Normal Form',
    definition:
      'For every nontrivial functional dependency X → Y, X must be a superkey.',
    condition:
      'Every determinant of a nontrivial functional dependency must be a superkey.',
    example:
      'A declared unique, non-null department name can determine the remaining department attributes.',
  },
];

const TABLE_EXPLANATIONS = {
  users:
    'Stores user-specific information. Department information is maintained separately and referenced using a foreign key.',

  departments:
    'Stores department information independently to avoid repeating department details for every user.',

  categories:
    'Stores category information separately from requests and products. A parent category can be represented using a self-referencing foreign key.',

  pickup_locations:
    'Stores reusable pickup location information independently.',

  requests:
    'Stores buyer requests and references users, categories and pickup locations instead of duplicating their descriptive attributes.',

  offers:
    'Stores seller offers separately from requests. Multiple offers can belong to the same request.',

  deals:
    'Stores confirmed deal information separately from requests and offers.',

  handover_records:
    'Stores handover-specific information independently from the main deal record.',

  ratings:
    'Stores rating information associated with deals and users.',

  conversations:
    'Stores conversation-level information separately from individual messages.',

  messages:
    'Stores individual messages associated with conversations and senders.',

  notifications:
    'Stores individual notification records separately from user information.',

  offer_history:
    'Stores historical offer changes separately from the current offer record.',

  complaints:
    'Stores complaint-specific information and references the associated users and deals.',

  penalties:
    'Stores penalty records separately from complaints and users.',

  seller_items:
    'Stores seller inventory information separately from user account information.',

  transactions:
    'Stores payment-specific information separately from deal information.',

  db_transaction_logs:
    'Stores transaction execution summaries.',

  db_transaction_operations:
    'Stores individual operations belonging to a recorded transaction.',

  db_lock_events:
    'Stores observed locking events separately from transaction summaries.',
};

export default function NormalizationVisualization() {
  const [schema, setSchema] = useState(null);
  const [selectedTable, setSelectedTable] = useState('');
  const [selectedNF, setSelectedNF] = useState('BCNF');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  async function loadSchema() {
    try {
      setLoading(true);
      setError('');

      const token = localStorage.getItem(
        'campus_plus_token'
      );

      if (!token) {
        throw new Error('Please log in as admin.');
      }

      const response = await fetch(
        `${API_BASE_URL}/api/normalization/schema`,
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(
          result.message ||
          'Unable to load database schema.'
        );
      }

      setSchema(result.data);

      setSelectedTable(previous => {
        const tables = result.data.tables;

        if (
          tables.some(
            table => table.tableName === previous
          )
        ) {
          return previous;
        }

        return tables.some(
          table => table.tableName === 'users'
        )
          ? 'users'
          : tables[0]?.tableName || '';
      });

    } catch (err) {
      setError(
        err.message || 'Schema loading failed.'
      );

    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadSchema();
  }, []);

  const tables = schema?.tables || [];

  const filteredTables = tables.filter(
    table =>
      table.tableName
        .toLowerCase()
        .includes(search.toLowerCase())
  );

  const currentTable = tables.find(
    table => table.tableName === selectedTable
  );

  const currentNF = NORMAL_FORMS.find(
    form => form.name === selectedNF
  );

  return (
    <div className="space-y-6">

      {/* Main Header */}

      <section className="rounded-3xl bg-slate-900 p-8 text-white">

        <Database
          size={40}
          className="mb-4 text-blue-400"
        />

        <h2 className="text-3xl font-bold">
          Database Normalization Laboratory
        </h2>

        <p className="mt-3 text-slate-300">
          Visualize Campus Plus database relations,
          keys, functional dependencies and normal forms.
        </p>

        <button
          onClick={loadSchema}
          disabled={loading}
          className="mt-5 flex items-center gap-2 rounded-xl bg-blue-600 px-5 py-3 font-semibold text-white disabled:opacity-50"
        >
          <RefreshCw
            size={18}
            className={loading ? 'animate-spin' : ''}
          />

          Refresh Actual Database Schema
        </button>

      </section>

      {/* Accuracy Notice */}

      <div className="flex gap-3 rounded-xl border border-amber-200 bg-amber-50 p-5 text-sm text-amber-900">

        <AlertTriangle
          size={24}
          className="shrink-0"
        />

        <div>

          <p className="font-bold">
            Schema-based normalization analysis
          </p>

          <p className="mt-2">
            Table definitions and constraints are retrieved
            from the actual MySQL database. Normal forms
            cannot be conclusively certified from SQL
            constraints alone. All business-level functional
            dependencies and attribute domains must also
            be examined.
          </p>

        </div>

      </div>

      {error && (

        <div className="rounded-xl bg-red-50 p-5 text-red-700">
          {error}
        </div>

      )}

      {loading && (

        <div className="rounded-xl border bg-white p-8 text-center">
          Loading actual MySQL schema...
        </div>

      )}

      {schema && (

        <>

          {/* Database Statistics */}

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">

            <StatCard
              title="Actual Tables"
              value={schema.totalTables}
              color="blue"
            />

            <StatCard
              title="Total Attributes"
              value={schema.totalColumns}
              color="purple"
            />

            <StatCard
              title="Tables With Primary Key"
              value={schema.tablesWithPrimaryKey}
              color="green"
            />

            <StatCard
              title="Foreign Key Columns"
              value={schema.totalForeignKeys}
              color="orange"
            />

          </div>

          {/* Normal Form Selector */}

          <section className="rounded-2xl border bg-white p-6">

            <h2 className="text-2xl font-bold">
              Normalization Hierarchy
            </h2>

            <div className="mt-5 grid gap-3 sm:grid-cols-4">

              {NORMAL_FORMS.map(form => (

                <button
                  key={form.name}
                  onClick={() =>
                    setSelectedNF(form.name)
                  }
                  className={`rounded-xl border p-5 text-left transition ${
                    selectedNF === form.name
                      ? 'border-blue-600 bg-blue-600 text-white'
                      : 'bg-slate-50 hover:bg-blue-50'
                  }`}
                >

                  <p className="text-2xl font-bold">
                    {form.name}
                  </p>

                  <p className="mt-2 text-sm">
                    {form.title}
                  </p>

                </button>

              ))}

            </div>

            <div className="mt-6 rounded-xl bg-slate-50 p-6">

              <h3 className="text-xl font-bold">
                {currentNF.title}
              </h3>

              <p className="mt-3">
                {currentNF.definition}
              </p>

              <p className="mt-4 font-semibold">
                Required condition
              </p>

              <p className="mt-2 text-slate-600">
                {currentNF.condition}
              </p>

              <div className="mt-5 rounded-xl bg-blue-50 p-4 text-blue-800">

                <p className="font-bold">
                  Campus Plus Design Example
                </p>

                <p className="mt-2">
                  {currentNF.example}
                </p>

              </div>

            </div>

          </section>

          {/* Decomposition Visualization */}

          <DecompositionVisualization />

          {/* Actual Table Selection */}

          <section className="rounded-2xl border bg-white p-6">

            <div className="flex items-center gap-3">

              <Table2
                size={28}
                className="text-blue-600"
              />

              <h2 className="text-2xl font-bold">
                Actual Database Tables
              </h2>

            </div>

            <div className="mt-5 flex items-center gap-3 rounded-xl border p-3">

              <Search
                size={20}
                className="text-slate-400"
              />

              <input
                value={search}
                onChange={event =>
                  setSearch(event.target.value)
                }
                placeholder="Search database tables..."
                className="w-full outline-none"
              />

            </div>

            <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">

              {filteredTables.map(table => (

                <button
                  key={table.tableName}
                  onClick={() =>
                    setSelectedTable(table.tableName)
                  }
                  className={`rounded-xl border p-4 text-left ${
                    selectedTable === table.tableName
                      ? 'border-blue-600 bg-blue-50 ring-2 ring-blue-100'
                      : 'hover:bg-slate-50'
                  }`}
                >

                  <Table2
                    size={20}
                    className="mb-3 text-blue-600"
                  />

                  <p className="break-all font-bold">
                    {table.tableName}
                  </p>

                  <p className="mt-2 text-xs text-slate-500">
                    {table.columns.length} attributes
                  </p>

                  <p className="mt-1 text-xs text-slate-500">
                    {table.foreignKeys.length} foreign key columns
                  </p>

                </button>

              ))}

            </div>

          </section>

          {currentTable && (

            <>

              <TableStructure table={currentTable} />

              <KeyVisualization table={currentTable} />

              <FunctionalDependencyGraph
                table={currentTable}
              />

              <NormalFormAnalysis
                table={currentTable}
              />

              <RelationshipGraph
                table={currentTable}
                onSelect={setSelectedTable}
              />

            </>

          )}

          <CompleteSchemaOverview
            tables={tables}
            onSelect={setSelectedTable}
          />

        </>

      )}

    </div>
  );
}

function StatCard({ title, value, color }) {
  const colors = {
    blue: 'bg-blue-50 text-blue-700',
    purple: 'bg-purple-50 text-purple-700',
    green: 'bg-green-50 text-green-700',
    orange: 'bg-orange-50 text-orange-700',
  };

  return (
    <div
      className={`rounded-2xl border p-5 ${colors[color]}`}
    >

      <p className="text-sm font-semibold">
        {title}
      </p>

      <p className="mt-3 text-4xl font-bold">
        {value}
      </p>

    </div>
  );
}

function DecompositionVisualization() {
  return (
    <section className="rounded-2xl border bg-white p-6">

      <div className="flex items-center gap-3">

        <Layers
          size={28}
          className="text-purple-600"
        />

        <h2 className="text-2xl font-bold">
          Normalization Decomposition
        </h2>

      </div>

      <p className="mt-3 text-sm text-slate-500">
        Illustrative decomposition explaining the design
        of Campus Plus. This is not a historical migration log.
      </p>

      <div className="mt-7 rounded-xl border-2 border-red-200 bg-red-50 p-6">

        <h3 className="text-center text-lg font-bold text-red-800">
          UNF — Unnormalized Marketplace Data
        </h3>

        <div className="mt-4 flex flex-wrap justify-center gap-2">

          {[
            'Request ID',
            'Buyer ID',
            'Buyer Name',
            'Department Name',
            'Category Name',
            'Product Title',
            'Offer List',
            'Seller Details',
            'Payment Details',
          ].map(attribute => (

            <span
              key={attribute}
              className="rounded-lg border border-red-200 bg-white px-3 py-2 text-sm"
            >
              {attribute}
            </span>

          ))}

        </div>

      </div>

      <DecompositionArrow
        text="Remove repeating groups"
      />

      <div className="rounded-xl border-2 border-blue-200 bg-blue-50 p-5 text-center">

        <h3 className="text-xl font-bold text-blue-800">
          First Normal Form — 1NF
        </h3>

        <p className="mt-3 text-sm">
          Represent each offer as an individual row
          instead of storing an offer list in one field.
        </p>

      </div>

      <DecompositionArrow
        text="Remove partial dependencies"
      />

      <div className="rounded-xl border-2 border-purple-200 bg-purple-50 p-5">

        <h3 className="text-center text-xl font-bold text-purple-800">
          Second Normal Form — 2NF
        </h3>

        <div className="mt-4 grid gap-3 md:grid-cols-3">

          <RelationBox
            name="requests"
            attributes={[
              'id',
              'buyer_id',
              'title',
              'category_id',
            ]}
          />

          <RelationBox
            name="offers"
            attributes={[
              'id',
              'request_id',
              'seller_id',
            ]}
          />

          <RelationBox
            name="users"
            attributes={[
              'id',
              'name',
              'department_id',
            ]}
          />

        </div>

      </div>

      <DecompositionArrow
        text="Remove problematic transitive dependencies"
      />

      <div className="rounded-xl border-2 border-green-200 bg-green-50 p-5">

        <h3 className="text-center text-xl font-bold text-green-800">
          Third Normal Form — 3NF
        </h3>

        <div className="mt-4 grid gap-3 md:grid-cols-3">

          <RelationBox
            name="users"
            attributes={[
              'id',
              'name',
              'department_id',
            ]}
          />

          <RelationBox
            name="departments"
            attributes={[
              'id',
              'name',
            ]}
          />

          <RelationBox
            name="categories"
            attributes={[
              'id',
              'name',
              'parent_id',
            ]}
          />

        </div>

      </div>

      <DecompositionArrow
        text="Verify all functional dependency determinants"
      />

      <div className="rounded-xl border-2 border-emerald-300 bg-emerald-50 p-6 text-center">

        <h3 className="text-xl font-bold text-emerald-800">
          Boyce-Codd Normal Form — BCNF
        </h3>

        <p className="mt-3 font-semibold">
          X → Y implies X is a superkey
          for every nontrivial functional dependency.
        </p>

        <p className="mt-3 text-sm">
          Inspect actual declared keys and verify
          any additional business dependencies.
        </p>

      </div>

    </section>
  );
}

function DecompositionArrow({ text }) {
  return (
    <div className="flex flex-col items-center py-4">

      <ArrowDown
        size={30}
        className="text-slate-400"
      />

      <span className="mt-2 rounded-full bg-slate-100 px-4 py-2 text-xs font-semibold">
        {text}
      </span>

    </div>
  );
}

function RelationBox({ name, attributes }) {
  return (
    <div className="overflow-hidden rounded-xl border bg-white">

      <div className="bg-slate-800 p-3 text-center font-bold text-white">
        {name}
      </div>

      <div className="space-y-2 p-3">

        {attributes.map(attribute => (

          <div
            key={attribute}
            className="rounded bg-slate-50 p-2 font-mono text-sm"
          >
            {attribute}
          </div>

        ))}

      </div>

    </div>
  );
}

function TableStructure({ table }) {
  return (
    <section className="rounded-2xl border bg-white p-6">

      <h2 className="text-2xl font-bold">
        Relation: {table.tableName}
      </h2>

      <p className="mt-3 text-slate-600">
        {TABLE_EXPLANATIONS[table.tableName] ||
          'Actual relation retrieved from MySQL metadata.'}
      </p>

      <div className="mt-5 overflow-x-auto">

        <table className="w-full text-sm">

          <thead className="bg-slate-100">

            <tr>

              {[
                'Attribute',
                'Data Type',
                'Nullable',
                'Key',
                'Attribute Type',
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

            {table.columns.map(column => {

              const isPrimary =
                table.primaryKey.includes(
                  column.column_name
                );

              const isForeign =
                table.foreignKeys.some(
                  key =>
                    key.column === column.column_name
                );

              const isPrime =
                table.primeAttributes.includes(
                  column.column_name
                );

              return (

                <tr key={column.column_name}>

                  <td className="border p-3 font-mono font-semibold">
                    {column.column_name}
                  </td>

                  <td className="border p-3">
                    {column.column_type}
                  </td>

                  <td className="border p-3">
                    {column.is_nullable}
                  </td>

                  <td className="border p-3">

                    <div className="flex flex-wrap gap-2">

                      {isPrimary && (

                        <span className="rounded bg-yellow-100 px-2 py-1 font-bold text-yellow-800">
                          PK
                        </span>

                      )}

                      {isForeign && (

                        <span className="rounded bg-blue-100 px-2 py-1 font-bold text-blue-800">
                          FK
                        </span>

                      )}

                      {column.column_key === 'UNI' && (

                        <span className="rounded bg-purple-100 px-2 py-1 font-bold text-purple-800">
                          UNIQUE
                        </span>

                      )}

                      {!isPrimary &&
                        !isForeign &&
                        column.column_key !== 'UNI' &&
                        '—'}

                    </div>

                  </td>

                  <td className="border p-3">

                    <span
                      className={`rounded px-3 py-1 font-semibold ${
                        isPrime
                          ? 'bg-green-100 text-green-700'
                          : 'bg-slate-100 text-slate-700'
                      }`}
                    >
                      {isPrime
                        ? 'Prime'
                        : 'Non-prime*'}
                    </span>

                  </td>

                </tr>

              );
            })}

          </tbody>

        </table>

      </div>

      <p className="mt-3 text-xs text-slate-500">
        *Attribute classification is based on candidate
        keys discovered from declared database constraints.
      </p>

    </section>
  );
}

function KeyVisualization({ table }) {
  return (
    <section className="rounded-2xl border bg-white p-6">

      <div className="flex items-center gap-3">

        <KeyRound
          size={28}
          className="text-yellow-600"
        />

        <h2 className="text-2xl font-bold">
          Key Analysis
        </h2>

      </div>

      <div className="mt-5 grid gap-4 md:grid-cols-2">

        <AttributeCard
          title="Primary Key"
          attributes={table.primaryKey}
          color="yellow"
        />

        <AttributeCard
          title="Foreign Key Attributes"
          attributes={[
            ...new Set(
              table.foreignKeys.map(key => key.column)
            ),
          ]}
          color="blue"
        />

        <AttributeCard
          title="Discovered Prime Attributes"
          attributes={table.primeAttributes}
          color="green"
        />

        <AttributeCard
          title="Other Attributes"
          attributes={table.nonPrimeAttributes}
          color="slate"
        />

      </div>

      <h3 className="mt-6 text-lg font-bold">
        Candidate Keys From Declared Constraints
      </h3>

      <div className="mt-3 flex flex-wrap gap-3">

        {table.candidateKeys.map((key, index) => (

          <div
            key={index}
            className="rounded-xl border border-purple-200 bg-purple-50 p-4 font-mono font-semibold text-purple-800"
          >
            {`{ ${key.join(', ')} }`}
          </div>

        ))}

        {!table.candidateKeys.length && (

          <p className="text-slate-500">
            No candidate key established from metadata.
          </p>

        )}

      </div>

      <h3 className="mt-6 text-lg font-bold">
        Declared Unique Constraints
      </h3>

      <div className="mt-3 space-y-3">

        {table.uniqueKeys.map(key => (

          <div
            key={key.name}
            className="rounded-xl border bg-slate-50 p-4"
          >

            <p className="font-bold">
              {key.name}
            </p>

            <p className="mt-2 font-mono text-sm">
              ({key.attributes.join(', ')})
            </p>

            <p className="mt-2 text-xs text-slate-500">

              {key.nullable
                ? 'Contains nullable attributes; not treated as a guaranteed candidate key.'
                : 'Non-null unique constraint.'}

            </p>

          </div>

        ))}

        {!table.uniqueKeys.length && (

          <p className="text-slate-500">
            No additional unique constraints.
          </p>

        )}

      </div>

    </section>
  );
}

function AttributeCard({
  title,
  attributes,
  color,
}) {
  const colors = {
    yellow: 'bg-yellow-50 text-yellow-800',
    blue: 'bg-blue-50 text-blue-800',
    green: 'bg-green-50 text-green-800',
    slate: 'bg-slate-50 text-slate-800',
  };

  return (
    <div className={`rounded-xl border p-5 ${colors[color]}`}>

      <h3 className="font-bold">
        {title}
      </h3>

      <div className="mt-3 flex flex-wrap gap-2">

        {attributes.map(attribute => (

          <span
            key={attribute}
            className="rounded border bg-white px-3 py-2 font-mono text-sm"
          >
            {attribute}
          </span>

        ))}

        {!attributes.length && 'None'}

      </div>

    </div>
  );
}

function FunctionalDependencyGraph({ table }) {
  return (
    <section className="rounded-2xl border bg-white p-6">

      <div className="flex items-center gap-3">

        <GitBranch
          size={28}
          className="text-purple-600"
        />

        <h2 className="text-2xl font-bold">
          Functional Dependency Visualization
        </h2>

      </div>

      <p className="mt-3 text-sm text-slate-500">
        Dependencies guaranteed by discovered declared keys.
        Additional semantic dependencies may exist.
      </p>

      <div className="mt-6 space-y-6">

        {table.functionalDependencies.map(
          (dependency, index) => (

            <div
              key={index}
              className="rounded-2xl border bg-slate-50 p-5"
            >

              <div className="text-center">

                <p className="mb-3 text-xs font-bold text-slate-500">
                  DETERMINANT
                </p>

                <div className="inline-block rounded-xl bg-blue-600 px-6 py-4 font-mono font-bold text-white">

                  {`{ ${dependency.determinant.join(', ')} }`}

                </div>

              </div>

              <div className="flex justify-center py-4">

                <ArrowDown
                  size={32}
                  className="text-blue-600"
                />

              </div>

              <p className="mb-3 text-center text-xs font-bold text-slate-500">
                DEPENDENT ATTRIBUTES
              </p>

              <div className="flex flex-wrap justify-center gap-3">

                {dependency.dependent.map(attribute => (

                  <div
                    key={attribute}
                    className="rounded-xl border border-green-200 bg-green-50 px-4 py-3 font-mono font-semibold text-green-800"
                  >
                    {attribute}
                  </div>

                ))}

                {!dependency.dependent.length && (

                  <p className="text-sm text-slate-500">
                    No nontrivial dependent attributes.
                  </p>

                )}

              </div>

              <div className="mt-5 rounded-xl bg-white p-4 text-center font-mono text-sm">

                {dependency.determinant.join(', ')}

                {' → '}

                {dependency.dependent.join(', ') || '∅'}

              </div>

            </div>

          )
        )}

        {!table.functionalDependencies.length && (

          <p className="text-slate-500">
            No key-derived dependencies established.
          </p>

        )}

      </div>

    </section>
  );
}

function NormalFormAnalysis({ table }) {
  const hasKeys = table.candidateKeys.length > 0;

  const singleAttributeKeys =
    hasKeys &&
    table.candidateKeys.every(
      key => key.length === 1
    );

  const hasJson = table.columns.some(
    column =>
      column.column_type.toLowerCase().includes('json')
  );

  const checks = [
    {
      name: '1NF',
      status: 'Domain review required',
      reason: hasJson
        ? 'JSON attributes are present. Review their intended domains and whether they represent repeating groups.'
        : 'Columns have declared SQL types. Verify that attribute values are atomic for their intended domains.',
    },
    {
      name: '2NF',
      status: singleAttributeKeys
        ? 'No partial dependency on discovered keys'
        : 'Partial dependency review required',
      reason: singleAttributeKeys
        ? 'All discovered candidate keys contain one attribute. Partial dependencies on these keys are not possible under the usual nonempty determinant assumption.'
        : 'Composite or undiscovered candidate keys require a complete functional dependency analysis.',
    },
    {
      name: '3NF',
      status: hasKeys
        ? 'Declared-key dependencies satisfy 3NF'
        : 'Insufficient key information',
      reason:
        'The displayed dependencies originate from discovered keys. Check additional dependencies for non-superkey determinants and non-prime dependents.',
    },
    {
      name: 'BCNF',
      status: hasKeys
        ? 'Declared-key dependencies satisfy BCNF'
        : 'Insufficient key information',
      reason:
        'All displayed key-derived determinants are superkeys. Full BCNF certification requires the complete set of business functional dependencies.',
    },
  ];

  return (
    <section className="rounded-2xl border bg-white p-6">

      <h2 className="text-2xl font-bold">
        Normal Form Analysis — {table.tableName}
      </h2>

      <div className="mt-5 grid gap-4 md:grid-cols-2">

        {checks.map(check => (

          <div
            key={check.name}
            className="rounded-xl border border-blue-200 bg-blue-50 p-5"
          >

            <h3 className="text-2xl font-bold text-blue-800">
              {check.name}
            </h3>

            <div className="mt-3 flex items-start gap-2">

              <CheckCircle
                size={19}
                className="mt-1 shrink-0 text-blue-600"
              />

              <p className="font-semibold">
                {check.status}
              </p>

            </div>

            <p className="mt-3 text-sm leading-relaxed text-slate-600">
              {check.reason}
            </p>

          </div>

        ))}

      </div>

      <div className="mt-5 rounded-xl bg-amber-50 p-4 text-sm text-amber-800">

        Final normal form: not conclusively certified.
        Complete semantic functional dependencies
        must be reviewed before assigning a normal form.

      </div>

    </section>
  );
}

function RelationshipGraph({
  table,
  onSelect,
}) {
  return (
    <section className="rounded-2xl border bg-white p-6">

      <h2 className="text-2xl font-bold">
        Foreign Key Relationship Visualization
      </h2>

      <div className="mt-6 flex justify-center">

        <div className="rounded-xl bg-blue-600 px-8 py-5 text-center font-bold text-white">

          <Database
            size={26}
            className="mx-auto mb-2"
          />

          {table.tableName}

        </div>

      </div>

      <div className="mt-5 grid gap-4 md:grid-cols-2">

        {table.foreignKeys.map((key, index) => (

          <div
            key={index}
            className="rounded-xl border bg-slate-50 p-5 text-center"
          >

            <p className="font-mono text-sm font-bold text-blue-700">
              {table.tableName}.{key.column}
            </p>

            <ArrowDown
              size={28}
              className="mx-auto my-3 text-slate-400"
            />

            <button
              onClick={() =>
                onSelect(key.referencedTable)
              }
              className="w-full rounded-xl bg-purple-600 p-4 text-white hover:bg-purple-700"
            >

              <p className="font-bold">
                {key.referencedTable}
              </p>

              <p className="mt-2 font-mono text-sm">
                {key.referencedColumn}
              </p>

            </button>

            <p className="mt-3 break-all text-xs text-slate-500">
              {key.name}
            </p>

          </div>

        ))}

      </div>

      {!table.foreignKeys.length && (

        <p className="mt-5 text-center text-slate-500">
          No outgoing foreign keys declared.
        </p>

      )}

    </section>
  );
}

function CompleteSchemaOverview({
  tables,
  onSelect,
}) {
  return (
    <section className="rounded-2xl border bg-white p-6">

      <h2 className="text-2xl font-bold">
        Complete Database Normalization Overview
      </h2>

      <div className="mt-5 overflow-x-auto">

        <table className="w-full text-sm">

          <thead className="bg-slate-100">

            <tr>

              {[
                'Relation',
                'Attributes',
                'Primary Key',
                'Candidate Keys',
                'Foreign Key Columns',
                'Assessment',
                'Action',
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

            {tables.map(table => (

              <tr key={table.tableName}>

                <td className="border p-3 font-bold">
                  {table.tableName}
                </td>

                <td className="border p-3">
                  {table.columns.length}
                </td>

                <td className="border p-3 font-mono">
                  {table.primaryKey.join(', ') || 'None'}
                </td>

                <td className="border p-3">

                  {table.candidateKeys.map(
                    key => `(${key.join(', ')})`
                  ).join(', ') || 'Unknown'}

                </td>

                <td className="border p-3">
                  {table.foreignKeys.length}
                </td>

                <td className="border p-3">

                  <span className="rounded bg-blue-50 px-3 py-2 text-xs font-semibold text-blue-700">
                    Review dependencies
                  </span>

                </td>

                <td className="border p-3">

                  <button
                    onClick={() => {
                      onSelect(table.tableName);
                    }}
                    className="flex items-center gap-2 font-semibold text-blue-600"
                  >

                    Inspect

                    <ArrowRight size={15} />

                  </button>

                </td>

              </tr>

            ))}

          </tbody>

        </table>

      </div>

    </section>
  );
}