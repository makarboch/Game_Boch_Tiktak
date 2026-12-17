const resultId = new URLSearchParams(location.search).get('id');
const finishedRun = resultId && JSON.parse(localStorage.getItem(resultKeyPrefix + resultId));
if (finishedRun) {
  elementById('title').textContent = finishedRun.reason;
  elementById('summary').textContent = finishedRun.name + ' · Уровень ' + (finishedRun.level + 1) + ' из 3 · Баллы: ' + finishedRun.score + (finishedRun.developer ? ' · Режим разработчика' : '');
}
if (finishedRun && finishedRun.levelScores) {
  elementById('levelBreakdown').hidden = false;
  let sumOfLevelPoints = 0;
  levelRules.forEach((level, index) => {
    const points = finishedRun.levelScores[index];
    const maximum = level.rounds * level.reward;
    const line = document.createElement('div');
    line.className = 'level-result';
    const title = document.createElement('span');
    title.textContent = level.title;
    const value = document.createElement('strong');
    value.textContent = points === null || points === undefined ? 'Нет данных' : points + ' / ' + maximum;
    if (points < 0) value.classList.add('negative');
    line.appendChild(title);
    line.appendChild(value);
    const track = document.createElement('div');
    track.className = 'score-track';
    track.setAttribute('aria-hidden', 'true');
    const fill = document.createElement('div');
    fill.className = 'score-fill';
    fill.style.width = Math.max(0, Math.min(100, (points || 0) / maximum * 100)) + '%';
    track.appendChild(fill);
    elementById('levelResults').appendChild(line);
    elementById('levelResults').appendChild(track);
    sumOfLevelPoints += points || 0;
  });
  const undetailedPoints = finishedRun.score - sumOfLevelPoints;
  if (undetailedPoints !== 0) {
    elementById('previousScore').hidden = false;
    elementById('previousScore').textContent = 'Баллы без детализации из старого сохранения: ' + undetailedPoints;
  }
}
const topByName = new Map();
for (const key of Object.keys(localStorage)) {
  if (!key.startsWith(resultKeyPrefix)) continue;
  const result = JSON.parse(localStorage.getItem(key));
  if (result.developer) continue;
  const previous = topByName.get(result.name);
  if (!previous || result.score > previous.score) topByName.set(result.name, result);
}
for (const result of [...topByName.values()].sort((a,b) => b.score - a.score)) {
  const row = elementById('ranking').insertRow();
  const playerCell = row.insertCell();
  if (result.attempts?.length) {
    const link = document.createElement('a');
    link.href = 'rating.html?id=' + encodeURIComponent(result.id) + '#timingProfile';
    link.textContent = result.name;
    link.title = 'Посмотреть почерк времени';
    playerCell.appendChild(link);
  } else playerCell.textContent = result.name;
  row.insertCell().textContent = result.score;
}
if (!topByName.size) {
  const cell = elementById('ranking').insertRow().insertCell();
  cell.colSpan = 2;
  cell.textContent = 'Пока никто не сыграл.';
}
