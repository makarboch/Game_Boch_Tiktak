// На главной показываем последнюю сыгранную партию, в рейтинге — выбранную.
function lastPlayedGame() {
  let latest = null;
  for (const key of Object.keys(localStorage)) {
    if (!key.startsWith(resultKeyPrefix)) continue;
    const game = JSON.parse(localStorage.getItem(key));
    if (game.attempts?.length && (!latest || game.finishedAt > latest.finishedAt)) latest = game;
  }
  return latest;
}

function drawTiming(game, home) {
  if (!game?.attempts?.length) return;
  const panel = elementById('timingProfile');
  panel.hidden = false;
  panel.replaceChildren();
  function add(tag, text) {
    const item = document.createElement(tag);
    item.textContent = text;
    panel.appendChild(item);
    return item;
  }
  add('h2', 'Почерк времени');
  if (game.example) add('p', 'Пример графика · Наведи курсор или выбери столбец.');
  else if (home) add('p', 'Последняя игра · ' + game.name + (game.developer ? ' · Демо' : ''));
  const timed = game.attempts.filter(a => a.actual !== null);
  const errors = timed.map(a => Math.abs(a.actual - a.goal));
  if (timed.length) {
    const average = errors.reduce((sum, error) => sum + error, 0) / timed.length;
    add('p', 'Средняя ошибка ' + formatSeconds(average) + ' с');
  }
  add('p', '↑ Дольше цели · ↓ Короче цели · × Сход с пути');
  const chart = add('div', '');
  chart.className = 'timing-chart';
  const info = add('p', 'Выбери столбик, чтобы увидеть результат раунда.');
  info.setAttribute('aria-live', 'polite');
  const scale = Math.max(1, ...errors);
  let selected;
  game.attempts.forEach((attempt, i) => {
    const { level, round, actual, goal, hit } = attempt;
    const difference = actual - goal;
    const button = document.createElement('button');
    button.type = 'button';
    const mark = document.createElement('span');
    const label = document.createElement('small');
    label.textContent = i + 1;
    button.append(mark, label);
    chart.appendChild(button);
    let result;
    if (actual === null) {
      mark.className = 'missed-path';
      mark.textContent = '×';
      result = 'Сход с дорожки';
    } else {
      mark.className = difference === 0 ? 'exact' : difference < 0 ? 'early' : 'late';
      mark.style.height = Math.max(4, 39 * Math.abs(difference) / scale) + 'px';
      mark.style.background = hit ? '#226746' : '#b64930';
      result = 'Цель ' + formatSeconds(goal) + ' с, ответ ' + formatSeconds(actual) + ' с. ' + (hit ? 'В допуске' : 'Промах');
      // Web Animations API — https://developer.mozilla.org/en-US/docs/Web/API/Element/animate
      if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
        mark.animate([{transform:'scaleY(0)'}, {transform:'scaleY(1)'}],
          {duration:450, delay:Math.min(i, 12) * 55, easing:'ease-out', fill:'backwards'});
      }
    }
    const description = 'Уровень ' + (level + 1) + ', раунд ' + (round + 1) + '. ' + result + '.';
    button.setAttribute('aria-label', description);
    function showAttempt() {
      if (selected) selected.removeAttribute('aria-pressed');
      selected = button;
      selected.setAttribute('aria-pressed', 'true');
      info.textContent = description;
    }
    button.onmouseenter = button.onfocus = button.onclick = showAttempt;
    if (game.example && i === 0) showAttempt();
  });
}
// Пример доступен до первой партии и не записывается в рейтинг.
const exampleGame = {
  example: true,
  attempts: [
    { level: 0, round: 0, goal: 300, actual: 345, hit: true },
    { level: 0, round: 1, goal: 500, actual: 410, hit: false },
    { level: 0, round: 2, goal: 400, actual: 370, hit: true }
  ]
};
if (elementById('login')) {
  drawTiming(lastPlayedGame() || exampleGame, true);
} else {
  drawTiming(finishedRun, false);
}
