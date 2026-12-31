# Smart Expense Tracker
A web app to track income, expenses and budgets, built with Node.js, Express, PostgreSQL, HTML, CSS and JavaScript.

## Links
- Live app: https://expense-tracker-bu5x.onrender.com
- Source code: https://github.com/sujalgujrati/smart-expense-tracker

## Features
- Register and login
- Add, edit and delete transactions
- Automatic categorisation using keyword rules
- Budget alerts and month-end forecast
- History by day, week, month and year
- Comparison, charts and CSV download
- Light, dark and system themes

## Run on your computer
```
npm install
npm start
```
Open http://localhost:3000. Data is saved in the `localdata` folder.
If `DATABASE_URL` is set in a `.env` file, that database is used instead.

## Deploy
1. Push this folder to GitHub.
2. Create a free database on Neon and copy the connection string.
3. On Render, choose New > Blueprint, select the repository and paste the string as `DATABASE_URL`.
