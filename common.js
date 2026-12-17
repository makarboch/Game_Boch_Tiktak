const elementById = id => document.getElementById(id);
const activeRunKey = 'tiktak.current';
const resultKeyPrefix = 'tiktak.result.';
const levelRules = [
  { title: 'Точное нажатие', times: [3, 4, 5, 6], rounds: 3, pass: 17, tolerance: 75, reward: 10, penalty: 3 },
  { title: 'Два сигнала', times: [2, 3, 4, 5], rounds: 4, pass: 54, tolerance: 50, reward: 20, penalty: 6 },
  { title: 'Дорога до норки', times: [3.5, 3.7, 4, 4.5, 4.7, 5], memoryTimes: [2.5, 2.7, 3], rounds: 3, pass: 51, tolerance: 35, reward: 30, penalty: 9 }
];
const formatSeconds = ticks => (ticks / 100).toFixed(2).replace('.', ',');
function shuffle(values) {
  const copy = [...values];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}
function pickRoundTimes(index, previous) {
  const level = levelRules[index];
  const count = index === 2 ? level.rounds - 1 : level.rounds;
  let roundTimes = shuffle(level.times).slice(0, count);
  if (index === 2) {
    // Время связано с количеством изгибов: 3,5–4 с для трёх, 4,5–5 с для четырёх.
    roundTimes.sort((a, b) => b - a);
    if (roundTimes[0] === previous && level.times.length > count) {
      roundTimes = shuffle(level.times.filter(time => time !== previous)).slice(0, count);
      roundTimes.sort((a, b) => b - a);
    }
    roundTimes[level.rounds - 1] = shuffle(level.memoryTimes)[0];
  } else if (roundTimes[0] === previous) {
    roundTimes.push(roundTimes.shift());
  }
  return roundTimes;
}
function createPlaySession(name, level, developer, phase) {
  return {
    id: Date.now() + '-' + Math.random().toString(36).slice(2), name,
    deadline: Date.now() + 300000, level, round: 0, hits: 0, score: 0,
    developer, phase, levelFinished: false, feedback: '',
    attempts: [], roundResults: [], levelScores: [0, 0, 0],
    targets: pickRoundTimes(level)
  };
}
function storeSession(currentRun) { sessionStorage.setItem(activeRunKey, JSON.stringify(currentRun)); }
function recordResult(currentRun, reason) {
  currentRun.reason = reason;
  currentRun.finishedAt = Date.now();
  localStorage.setItem(resultKeyPrefix + currentRun.id, JSON.stringify(currentRun));
  sessionStorage.removeItem(activeRunKey);
  location.replace('rating.html?id=' + encodeURIComponent(currentRun.id));
}
