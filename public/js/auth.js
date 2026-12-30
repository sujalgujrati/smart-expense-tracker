const form = document.getElementById('auth'), toggle = document.getElementById('toggle');
let register = false;
toggle.onclick = () => {
  register = !register;
  form.elements.name.hidden = !register;
  form.elements.name.required = register;
  form.querySelector('button').textContent = register ? 'Register' : 'Login';
  toggle.textContent = register ? 'Have an account? Login' : 'New user? Register';
};
form.onsubmit = async e => {
  e.preventDefault();
  const res = await fetch('/auth/' + (register ? 'register' : 'login'), {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(Object.fromEntries(new FormData(form)))
  });
  const data = await res.json();
  if (!res.ok) return document.getElementById('error').textContent = data.error;
  localStorage.setItem('token', data.token);
  location.href = 'dashboard.html';
};
