require('dotenv').config();
const express = require('express'), bcrypt = require('bcryptjs'), jwt = require('jsonwebtoken'), fs = require('fs');
const db = require('./db');
if (process.env.RENDER && !process.env.JWT_SECRET) throw new Error('Add JWT_SECRET in Render');
const SECRET = process.env.JWT_SECRET || 'local-only-secret';
const app = express();
app.use(express.json());
app.use(express.static('public'));
const fail = (res, msg, code = 400) => res.status(code).json({ error: msg });
const token = id => ({ token: jwt.sign({ id }, SECRET, { expiresIn: '7d' }) });

app.post('/auth/register', async (req, res) => {
  const { name, email, password } = req.body;
  if (!name || !email || !password || password.length < 8) return fail(res, 'Fill all fields. Password needs 8+ characters.');
  const rows = await db('INSERT INTO users(name,email,password_hash) VALUES($1,$2,$3) ON CONFLICT DO NOTHING RETURNING id',
    [name, email.toLowerCase(), await bcrypt.hash(password, 10)]);
  if (!rows.length) return fail(res, 'Email already registered');
  await db("INSERT INTO categories(user_id,name) SELECT $1, unnest(ARRAY['Food','Travel','Study','Shopping','Bills','Income','Other'])", [rows[0].id]);
  res.json(token(rows[0].id));
});
app.post('/auth/login', async (req, res) => {
  const [u] = await db('SELECT * FROM users WHERE email=$1', [String(req.body.email).toLowerCase()]);
  if (!u || !await bcrypt.compare(String(req.body.password), u.password_hash)) return fail(res, 'Invalid email or password', 401);
  res.json(token(u.id));
});

app.use('/api', (req, res, next) => {
  try { req.uid = jwt.verify((req.headers.authorization || '').split(' ')[1], SECRET).id; next(); }
  catch { fail(res, 'Please log in', 401); }
});
app.get('/api/data', async (req, res) => {
  const p = [req.uid];
  const [user] = await db('SELECT name FROM users WHERE id=$1', p);
  if (!user) return fail(res, 'Please log in', 401);
  res.json({
    user,
    categories: await db('SELECT id,name FROM categories WHERE user_id=$1 ORDER BY id', p),
    transactions: await db("SELECT id,category_id,type,amount::float,to_char(date,'YYYY-MM-DD') date,note,mode FROM transactions WHERE user_id=$1 ORDER BY date DESC,id DESC", p),
    budgets: await db('SELECT category_id,month,amount::float FROM budgets WHERE user_id=$1', p)
  });
});
const owns = async (uid, id) => (await db('SELECT 1 FROM categories WHERE id=$1 AND user_id=$2', [id, uid])).length;
async function saveTx(req, res) {
  const { category_id, type, amount, date, note, mode } = req.body;
  if (!(amount > 0) || !date || !await owns(req.uid, category_id)) return fail(res, 'Enter a valid amount, date and category');
  const v = [req.uid, category_id, type, amount, date, note, mode];
  if (req.params.id) await db('UPDATE transactions SET category_id=$2,type=$3,amount=$4,date=$5,note=$6,mode=$7 WHERE user_id=$1 AND id=$8', [...v, req.params.id]);
  else await db('INSERT INTO transactions(user_id,category_id,type,amount,date,note,mode) VALUES($1,$2,$3,$4,$5,$6,$7)', v);
  res.json({});
}
app.post('/api/transactions', saveTx);
app.put('/api/transactions/:id', saveTx);
app.delete('/api/transactions/:id', async (req, res) => {
  await db('DELETE FROM transactions WHERE id=$1 AND user_id=$2', [req.params.id, req.uid]);
  res.json({});
});
app.post('/api/budgets', async (req, res) => {
  const { category_id, month, amount } = req.body;
  if (!(amount > 0) || !month || !await owns(req.uid, category_id)) return fail(res, 'Enter a valid limit');
  await db('INSERT INTO budgets VALUES($1,$2,$3,$4) ON CONFLICT(user_id,category_id,month) DO UPDATE SET amount=$4', [req.uid, category_id, month, amount]);
  res.json({});
});
app.use((err, req, res, next) => { console.error(err); fail(res, 'Something went wrong', 500); });

db.init(fs.readFileSync('schema.sql', 'utf8'))
  .then(() => app.listen(process.env.PORT || 3000, () => console.log('Server running')))
  .catch(e => { console.error(e); process.exit(1); });
