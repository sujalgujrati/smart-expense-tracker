// Uses DATABASE_URL (Neon) if set, otherwise a local database in ./localdata
const url = process.env.DATABASE_URL;
let local, pool;
if (url) pool = new (require('pg').Pool)({ connectionString: url });
const db = async (sql, params) => (await (pool || local).query(sql, params)).rows;
db.init = async schema => {
  if (pool) return pool.query(schema);
  if (process.env.RENDER) throw new Error('Add DATABASE_URL in Render, or your data will be lost');
  const { PGlite } = await import('@electric-sql/pglite');
  local = await PGlite.create('./localdata');
  await local.exec(schema);
};
module.exports = db;
