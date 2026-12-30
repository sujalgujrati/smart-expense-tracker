# Smart Expense Tracker
Node.js, Express, PostgreSQL, HTML, CSS, JavaScript.

## Run on your computer (no database setup)
    npm install
    npm start
Open http://localhost:3000. Data is saved in the `localdata` folder.
If DATABASE_URL is in your environment or a `.env` file, that database is used instead.

## Deploy
1. Push this folder to GitHub.
2. Create a free database on Neon and copy the connection string.
3. On Render: New > Blueprint, choose the repository, paste the string as DATABASE_URL.
