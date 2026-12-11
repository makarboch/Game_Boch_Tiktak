let demoEnabled = false;
const demoToggle = elementById('developer');
demoToggle.onclick = () => {
  demoEnabled = !demoEnabled;
  demoToggle.textContent = demoEnabled ? 'Режим разработчика: вкл.' : 'Режим разработчика: выкл.';
  demoToggle.setAttribute('aria-pressed', demoEnabled);
  document.querySelectorAll('.levels button').forEach((tile, index) => {
    tile.disabled = !demoEnabled && index !== 0;
  });
};
window.onpageshow = () => {
  elementById('resume').hidden = !sessionStorage.getItem(activeRunKey);
};
elementById('name').value = sessionStorage.getItem('tiktak.name') || '';
elementById('login').onsubmit = event => {
  event.preventDefault();
  const name = elementById('name').value.trim();
  if (!name) { elementById('name').value = ''; elementById('name').reportValidity(); return; }
  sessionStorage.setItem('tiktak.name', name);
  const chosenLevel = event.submitter?.dataset.level;
  const level = demoEnabled ? Number(chosenLevel ?? 0) : 0;
  storeSession(createPlaySession(name, level, demoEnabled, chosenLevel !== undefined ? 'start' : 'ready'));
  location.href = 'game.html';
};
