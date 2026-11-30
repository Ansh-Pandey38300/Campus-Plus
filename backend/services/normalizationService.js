const db = require('../db');

async function getNormalizationSchema() {
  const [tables] = await db.execute(`
    SELECT
      TABLE_NAME AS table_name,
      ENGINE AS engine
    FROM INFORMATION_SCHEMA.TABLES
    WHERE TABLE_SCHEMA = DATABASE()
      AND TABLE_TYPE = 'BASE TABLE'
    ORDER BY TABLE_NAME
  `);

  const [columns] = await db.execute(`
    SELECT
      TABLE_NAME AS table_name,
      COLUMN_NAME AS column_name,
      COLUMN_TYPE AS column_type,
      IS_NULLABLE AS is_nullable,
      COLUMN_KEY AS column_key,
      EXTRA AS extra
    FROM INFORMATION_SCHEMA.COLUMNS
    WHERE TABLE_SCHEMA = DATABASE()
    ORDER BY TABLE_NAME, ORDINAL_POSITION
  `);

  const [constraints] = await db.execute(`
    SELECT
      tc.TABLE_NAME AS table_name,
      tc.CONSTRAINT_NAME AS constraint_name,
      tc.CONSTRAINT_TYPE AS constraint_type,
      kcu.COLUMN_NAME AS column_name,
      kcu.REFERENCED_TABLE_NAME AS referenced_table,
      kcu.REFERENCED_COLUMN_NAME AS referenced_column
    FROM INFORMATION_SCHEMA.TABLE_CONSTRAINTS tc
    JOIN INFORMATION_SCHEMA.KEY_COLUMN_USAGE kcu
      ON tc.CONSTRAINT_SCHEMA = kcu.CONSTRAINT_SCHEMA
      AND tc.TABLE_NAME = kcu.TABLE_NAME
      AND tc.CONSTRAINT_NAME = kcu.CONSTRAINT_NAME
    WHERE tc.TABLE_SCHEMA = DATABASE()
    ORDER BY
      tc.TABLE_NAME,
      tc.CONSTRAINT_NAME,
      kcu.ORDINAL_POSITION
  `);

  const schema = tables.map(table => {
    const tableColumns = columns.filter(
      column => column.table_name === table.table_name
    );

    const tableConstraints = constraints.filter(
      constraint =>
        constraint.table_name === table.table_name
    );

    const primaryKey = tableConstraints
      .filter(
        constraint =>
          constraint.constraint_type === 'PRIMARY KEY'
      )
      .map(constraint => constraint.column_name);

    const uniqueGroups = {};

    tableConstraints
      .filter(
        constraint =>
          constraint.constraint_type === 'UNIQUE'
      )
      .forEach(constraint => {
        const name = constraint.constraint_name;

        if (!uniqueGroups[name]) {
          uniqueGroups[name] = [];
        }

        uniqueGroups[name].push(
          constraint.column_name
        );
      });

    const uniqueKeys = Object.entries(
      uniqueGroups
    ).map(([name, attributes]) => ({
      name,
      attributes,
      nullable: attributes.some(attribute =>
        tableColumns.some(
          column =>
            column.column_name === attribute &&
            column.is_nullable === 'YES'
        )
      )
    }));

    const foreignKeys = tableConstraints
      .filter(
        constraint =>
          constraint.constraint_type === 'FOREIGN KEY'
      )
      .map(constraint => ({
        name: constraint.constraint_name,
        column: constraint.column_name,
        referencedTable: constraint.referenced_table,
        referencedColumn: constraint.referenced_column
      }));

    const declaredKeys = [
      ...(primaryKey.length ? [primaryKey] : []),
      ...uniqueKeys
        .filter(key => !key.nullable)
        .map(key => key.attributes)
    ];

    const candidateKeys = declaredKeys
      .filter((key, index) =>
        declaredKeys.findIndex(other =>
          other.length === key.length &&
          other.every(attribute => key.includes(attribute))
        ) === index
      )
      .filter(key =>
        !declaredKeys.some(other =>
          other.length < key.length &&
          other.every(attribute => key.includes(attribute))
        )
      );

    const primeAttributes = [
      ...new Set(candidateKeys.flat())
    ];

    const nonPrimeAttributes = tableColumns
      .map(column => column.column_name)
      .filter(
        column => !primeAttributes.includes(column)
      );

    const functionalDependencies = candidateKeys.map(
      key => ({
        determinant: key,
        dependent: tableColumns
          .map(column => column.column_name)
          .filter(column => !key.includes(column)),
        source: 'Declared database key'
      })
    );

    return {
      tableName: table.table_name,
      engine: table.engine,
      columns: tableColumns,
      primaryKey,
      uniqueKeys,
      foreignKeys,
      candidateKeys,
      primeAttributes,
      nonPrimeAttributes,
      functionalDependencies
    };
  });

  return {
    totalTables: schema.length,

    totalColumns: schema.reduce(
      (sum, table) => sum + table.columns.length,
      0
    ),

    totalForeignKeys: schema.reduce(
      (sum, table) => sum + table.foreignKeys.length,
      0
    ),

    tablesWithPrimaryKey: schema.filter(
      table => table.primaryKey.length > 0
    ).length,

    tables: schema
  };
}

module.exports = {
  getNormalizationSchema
};