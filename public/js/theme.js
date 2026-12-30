const system = window.matchMedia('(prefers-color-scheme: dark)');

function savedTheme() {
  try { return localStorage.getItem('theme') || 'system'; }
  catch { return 'system'; }
}

let choice = savedTheme();

function applyTheme() {
  const dark = choice === 'dark' || (choice === 'system' && system.matches);
  document.documentElement.dataset.theme = dark ? 'dark' : 'light';
}

applyTheme();
system.addEventListener('change', applyTheme);

document.addEventListener('DOMContentLoaded', () => {
  const select = document.getElementById('theme');
  if (!select) return;
  select.value = choice;
  select.addEventListener('change', () => {
    choice = select.value;
    try { localStorage.setItem('theme', choice); } catch {}
    applyTheme();
  });
});
