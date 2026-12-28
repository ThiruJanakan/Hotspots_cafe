const { Pool, types } = require('pg');

// Parse INT8 (COUNT/BIGINT aggregates) as JS numbers like mysql2, and preserve DATE columns as 'YYYY-MM-DD' strings
types.setTypeParser(20, (val) => (val === null ? null : parseInt(val, 10)));
types.setTypeParser(1082, (val) => val);

function findMatchingParen(str, openIdx) {
  let depth = 0;
  let inSingleQuote = false;

  for (let i = openIdx; i < str.length; i += 1) {
    const ch = str[i];
    if (ch === "'") {
      if (inSingleQuote && str[i + 1] === "'") {
        i += 1;
        continue;
      }
      inSingleQuote = !inSingleQuote;
      continue;
    }
    if (inSingleQuote) continue;
    if (ch === '(') depth += 1;
    else if (ch === ')') {
      depth -= 1;
      if (depth === 0) return i;
    }
  }
  return -1;
}

function splitTopLevelArgs(argsStr) {
  const args = [];
  let depth = 0;
  let inSingleQuote = false;
  let start = 0;

  for (let i = 0; i < argsStr.length; i += 1) {
    const ch = argsStr[i];
    if (ch === "'") {
      if (inSingleQuote && argsStr[i + 1] === "'") {
        i += 1;
        continue;
      }
      inSingleQuote = !inSingleQuote;
      continue;
    }
    if (inSingleQuote) continue;
    if (ch === '(') depth += 1;
    else if (ch === ')') depth -= 1;
    else if (ch === ',' && depth === 0) {
      args.push(argsStr.slice(start, i).trim());
      start = i + 1;
    }
  }
  args.push(argsStr.slice(start).trim());
  return args;
}

function replaceFunctionCall(sql, fnName, replacer) {
  const upperFn = fnName.toUpperCase();
  let result = '';
  let i = 0;
  let inSingleQuote = false;

  while (i < sql.length) {
    const ch = sql[i];
    if (ch === "'") {
      result += ch;
      if (inSingleQuote && sql[i + 1] === "'") {
        result += sql[i + 1];
        i += 2;
        continue;
      }
      inSingleQuote = !inSingleQuote;
      i += 1;
      continue;
    }

    if (
      !inSingleQuote &&
      sql.slice(i, i + upperFn.length).toUpperCase() === upperFn &&
      sql[i + upperFn.length] === '(' &&
      (i === 0 || !/[a-zA-Z0-9_]/.test(sql[i - 1]))
    ) {
      const openIdx = i + upperFn.length;
      const closeIdx = findMatchingParen(sql, openIdx);
      if (closeIdx !== -1) {
        const inner = sql.slice(openIdx + 1, closeIdx);
        const args = splitTopLevelArgs(inner).map((arg) => replaceFunctionCall(arg, fnName, replacer));
        result += replacer(args, inner);
        i = closeIdx + 1;
        continue;
      }
    }

    result += ch;
    i += 1;
  }

  return result;
}

function replaceOutsideQuotes(sql, transformSegment) {
  let result = '';
  let segmentStart = 0;
  let inSingleQuote = false;

  for (let i = 0; i < sql.length; i += 1) {
    if (sql[i] === "'") {
      if (!inSingleQuote) {
        result += transformSegment(sql.slice(segmentStart, i));
        segmentStart = i;
        inSingleQuote = true;
      } else if (sql[i + 1] === "'") {
        i += 1;
      } else {
        result += sql.slice(segmentStart, i + 1);
        segmentStart = i + 1;
        inSingleQuote = false;
      }
    }
  }
  result += inSingleQuote ? sql.slice(segmentStart) : transformSegment(sql.slice(segmentStart));
  return result;
}

function convertPlaceholders(sql) {
  let paramIndex = 0;
  return replaceOutsideQuotes(sql, (segment) =>
    segment.replace(/\?/g, () => {
      paramIndex += 1;
      return `$${paramIndex}`;
    })
  );
}

/**
 * Translate the codebase's MySQL-flavored queries cleanly to PostgreSQL syntax.
 */
function translateSqlToPostgres(rawSql) {
  let sql = replaceFunctionCall(rawSql, 'DATE', ([expr]) => `((${expr})::date)`);

  sql = replaceFunctionCall(sql, 'DATE_FORMAT', ([expr, fmt]) => {
    const normalizedFmt = fmt && fmt.includes('%Y-%m-%d') ? "'YYYY-MM-DD'" : "'YYYY-MM'";
    return `TO_CHAR((${expr})::date, ${normalizedFmt})`;
  });

  sql = replaceFunctionCall(sql, 'YEAR', ([expr]) => `(EXTRACT(YEAR FROM (${expr})::date)::int)`);
  sql = replaceFunctionCall(sql, 'MONTH', ([expr]) => `(EXTRACT(MONTH FROM (${expr})::date)::int)`);
  sql = replaceFunctionCall(sql, 'LPAD', ([expr, len, pad]) => `LPAD((${expr})::text, ${len}, ${pad})`);

  sql = replaceOutsideQuotes(sql, (segment) =>
    segment
      .replace(/\bCAST\s*\(([^)]+?)\s+AS\s+CHAR\b/gi, 'CAST($1 AS TEXT')
      .replace(/`/g, '"')
  );

  sql = convertPlaceholders(sql);

  const trimmed = sql.trim().replace(/;+\s*$/, '');
  if (/^INSERT\s+INTO\b/i.test(trimmed) && !/\bRETURNING\b/i.test(trimmed)) {
    sql = `${trimmed} RETURNING id`;
  }

  return sql;
}

async function executePgQuery(executor, rawSql, params = []) {
  const translatedSql = translateSqlToPostgres(rawSql);
  const safeParams = Array.isArray(params) ? params.map((v) => (v === undefined ? null : v)) : [];
  const res = await executor.query(translatedSql, safeParams);
  const command = String(res.command || '').toUpperCase();

  if (command === 'INSERT') {
    const header = {
      insertId: res.rows?.[0]?.id ?? null,
      affectedRows: res.rowCount ?? 0
    };
    return [header, res];
  }

  if (command === 'UPDATE' || command === 'DELETE') {
    const header = {
      affectedRows: res.rowCount ?? 0,
      changedRows: res.rowCount ?? 0
    };
    return [header, res];
  }

  return [res.rows || [], res];
}

function createPgAdapter(pgConfig) {
  const pool = new Pool(pgConfig);

  return {
    dialect: 'postgres',
    rawPool: pool,
    query(sql, params) {
      return executePgQuery(pool, sql, params);
    },
    async getConnection() {
      const client = await pool.connect();
      return {
        query(sql, params) {
          return executePgQuery(client, sql, params);
        },
        async beginTransaction() {
          await client.query('BEGIN');
        },
        async commit() {
          await client.query('COMMIT');
        },
        async rollback() {
          await client.query('ROLLBACK');
        },
        release() {
          client.release();
        }
      };
    },
    end() {
      return pool.end();
    }
  };
}

module.exports = {
  createPgAdapter,
  translateSqlToPostgres
};
