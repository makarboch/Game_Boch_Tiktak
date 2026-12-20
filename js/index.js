const currentRun = JSON.parse(sessionStorage.getItem(activeRunKey));
if (!currentRun) location.replace('../index.html');
else initializePlayfield();

function initializePlayfield() {
  const distraction = elementById('symbol'), pathScene = elementById('scene'), mousePath = elementById('road'), mouseToken = elementById('mouse');
  const stopTarget = elementById('stopTarget');
  const rays = elementById('rays');
  const emptyDragImage = document.createElement('canvas');
  emptyDragImage.width = emptyDragImage.height = 1;
  emptyDragImage.style.cssText = 'position:fixed;left:0;top:0;width:1px;height:1px;pointer-events:none';
  document.body.appendChild(emptyDragImage);
  let gripX, gripY, mousePress, firstMoveAt, lastOverAt, nativeDrag = false, dragMoved = false;
  // В Яндекс.Браузере при запуске с сайта нативный захват иногда
  // отменяется до перемещения. Для него используем события мыши.
  let manualOnly = location.protocol !== 'file:' && /YaBrowser|Yowser/i.test(navigator.userAgent);
  const stopInstructions = [
    'Нажми пробел.',
    'Дважды щёлкни по кругу «Стоп».',
    'Наведи курсор на круг «Стоп» без щелчка.'
  ];
  const roundButton = elementById('action');
  const signalLamp = elementById('lamp'), hiddenPathNotice = elementById('memoryNotice');
  elementById('memoryOk').onclick = () => {
    hiddenPathNotice.close();
    roundButton.focus();
  };
  const gameMenu = elementById('gameMenu');
  document.addEventListener('click', event => {
    if (!gameMenu.contains(event.target) || event.target.closest('button')) gameMenu.open = false;
  });
  const demoToggle = elementById('developer'), finishLevelButton = elementById('endLevel');
  // Старые сохранения сделаны в режиме свободного выбора уровней.
  if (currentRun.developer === undefined) currentRun.developer = true;
  let screenPhase, attemptStart, targetTicks, runEnded = false;
  let pendingTimeouts = [];
  let lastCursor, pathPoints = [];
  const lastPickedTime = [];
  // В старых сохранениях были только общие баллы и число точных ответов.
  if (!currentRun.roundResults) {
    currentRun.roundResults = [];
    const completed = currentRun.round + Number(currentRun.phase === 'feedback');
    for (let i = 0; i < completed; i++) currentRun.roundResults.push(null);
  }
  if (!currentRun.levelScores) {
    currentRun.levelScores = [null, null, null];
    currentRun.levelScores[currentRun.level] = earnedInLevel();
  }
  const countdownHandle = setInterval(refreshCountdown, 200);
  function clearRoundEffects() {
    mousePress = null;
    nativeDrag = false;
    dragMoved = false;
    pendingTimeouts.forEach(clearTimeout);
    pendingTimeouts = [];
    mouseToken.classList.remove('dragging', 'grab-ready');
    mouseToken.draggable = false;
    stopTarget.hidden = true;
    rays.replaceChildren();
    mousePath.removeAttribute('clip-path');
    if (hiddenPathNotice.open) hiddenPathNotice.close();
    signalLamp.classList.remove('lit', 'cracked');
    signalLamp.setAttribute('aria-label', 'Лампочка');
    signalLamp.disabled = true;
    roundButton.hidden = false;
    distraction.className = '';
    distraction.replaceChildren();
  }
  function completeRun(reason) {
    if (runEnded) return;
    runEnded = true;
    clearRoundEffects();
    clearInterval(countdownHandle);
    recordResult(currentRun, reason);
  }
  function earnedInLevel() {
    const level = levelRules[currentRun.level];
    const completed = currentRun.round + Number(currentRun.phase === 'feedback');
    return currentRun.hits * level.reward - (completed - currentRun.hits) * level.penalty;
  }
  function meetsPassMark() {
    return currentRun.developer || earnedInLevel() >= levelRules[currentRun.level].pass;
  }
  function refreshCountdown() {
    if (Date.now() >= currentRun.deadline) { completeRun('Время вышло'); return false; }
    const left = Math.ceil((currentRun.deadline - Date.now()) / 1000);
    // Во время попытки обратный отсчёт подсказывал бы ответ.
    elementById('stats').textContent = 'Баллы: ' + currentRun.score + ' · Точно: ' + currentRun.hits + '/' + levelRules[currentRun.level].rounds +
      (currentRun.developer ? '' : ' · Баллы уровня: ' + earnedInLevel() + '/' + levelRules[currentRun.level].pass);
    const hideCountdown = ['active', 'dragging', 'sample', 'repeat'].includes(screenPhase);
    const minutes = Math.floor(left / 60);
    const secs = left % 60;
    elementById('timerLabel').textContent = hideCountdown ? 'Отсчёт скрыт во время задания' : 'До окончания игры';
    elementById('timer').textContent = hideCountdown ? '—:—' :
      String(minutes).padStart(2, '0') + ':' + String(secs).padStart(2, '0');
    return !runEnded;
  }
  function scheduleStep(fn, ms) { pendingTimeouts.push(setTimeout(() => { if (refreshCountdown()) fn(); }, ms)); }
  function positionMouse(distance) {
    const pt = mousePath.getPointAtLength(distance);
    placeToken(pt);
  }
  function placeToken(pt) {
    mouseToken.style.left = pt.x / 360 * 100 + '%';
    mouseToken.style.top = pt.y / 150 * 100 + '%';
  }
  const levelButtons = document.querySelectorAll('.levels button');
  levelButtons.forEach((tile, index) => {
    tile.onclick = () => {
      if (!currentRun.developer || !refreshCountdown()) return;
      prepareLevel(index);
    };
  });
  function applyDemoMode() {
    demoToggle.textContent = currentRun.developer ? 'Обычный режим (с начала)' : 'Режим разработчика: выкл.';
    demoToggle.setAttribute('aria-pressed', currentRun.developer);
    levelButtons.forEach(tile => { tile.disabled = !currentRun.developer; });
    elementById('modeLabel').hidden = !currentRun.developer;
    const level = levelRules[currentRun.level];
    elementById('rules').textContent = 'Допуск ±' + formatSeconds(level.tolerance) + ' с. Точный ответ: +' + level.reward +
      ', промах: −' + level.penalty + '. ' + (currentRun.developer ? 'Можно выбрать любой уровень.' :
      'Для прохождения набери ' + level.pass + ' баллов за этот уровень.');
  }
  demoToggle.onclick = () => {
    if (!refreshCountdown()) return;
    if (currentRun.developer) {
      Object.assign(currentRun, createPlaySession(currentRun.name, 0, false, 'ready'));
      storeSession(currentRun);
      prepareRound();
    } else {
      currentRun.developer = true;
      storeSession(currentRun);
      applyDemoMode();
      if (screenPhase === 'feedback') showRoundOutcome();
      refreshCountdown();
    }
  };
  function prepareLevel(index) {
    currentRun.level = index;
    currentRun.round = 0;
    currentRun.hits = 0;
    currentRun.roundResults = [];
    if (currentRun.levelScores[index] === null) currentRun.levelScores[index] = 0;
    currentRun.targets = pickRoundTimes(index, lastPickedTime[index]);
    currentRun.levelFinished = false;
    currentRun.phase = 'ready';
    currentRun.feedback = '';
    storeSession(currentRun);
    prepareRound();
  }
  function drawRoundMarkers() {
    const progress = elementById('roundProgress');
    progress.replaceChildren();
    for (let i = 0; i < levelRules[currentRun.level].rounds; i++) {
      const marker = document.createElement('span');
      marker.className = 'round-marker';
      marker.setAttribute('role', 'listitem');
      marker.textContent = i + 1;
      let status = 'Ожидает';
      if (currentRun.roundResults[i] === true) {
        marker.classList.add('correct');
        marker.textContent = '✓';
        status = 'Точно';
      } else if (currentRun.roundResults[i] === false) {
        marker.classList.add('incorrect');
        marker.textContent = '×';
        status = 'Ошибка';
      } else if (currentRun.roundResults[i] === null) {
        marker.textContent = '?';
        status = 'Результат из старого сохранения';
      } else if (currentRun.levelFinished) {
        marker.classList.add('skipped');
        marker.textContent = '—';
        status = 'Пропущен';
      } else if (i === currentRun.round) {
        marker.classList.add('current');
        marker.setAttribute('aria-current', 'step');
        status = 'Текущий';
      }
      marker.title = 'Раунд ' + (i + 1) + ': ' + status;
      marker.setAttribute('aria-label', marker.title);
      progress.appendChild(marker);
    }
  }
  function isHiddenPathRound() {
    return currentRun.level === 2 && currentRun.round === levelRules[2].rounds - 1;
  }
  function prepareRound() {
    clearRoundEffects();
    screenPhase = 'ready';
    levelButtons.forEach((tile, index) => {
      if (index === currentRun.level) tile.setAttribute('aria-current', 'step');
      else tile.removeAttribute('aria-current');
    });
    const level = levelRules[currentRun.level];
    // Сохранённые дробные интервалы заменяем на целые.
    if (currentRun.level === 1 && !currentRun.targets.every(Number.isInteger)) {
      currentRun.targets = shuffle(level.times).slice(0, level.rounds);
      storeSession(currentRun);
    }
    // В сохранённой игре второго уровня раньше было только три раунда.
    if (currentRun.targets.length < level.rounds) {
      const available = shuffle(level.times).filter(time => !currentRun.targets.includes(time));
      while (currentRun.targets.length < level.rounds) {
        currentRun.targets.push(available.shift());
      }
      storeSession(currentRun);
    }
    // Обновляем время только у ещё не сыгранных маршрутов из старых сохранений.
    if (currentRun.level === 2 && !currentRun.levelFinished) {
      const completed = currentRun.round + Number(currentRun.phase === 'feedback');
      const last = level.rounds - 1;
      const outdated = currentRun.targets.slice(completed).some((time, index) => {
        const allowed = completed + index === last ? level.memoryTimes : level.times;
        return !allowed.includes(time);
      });
      if (outdated) {
        const updated = pickRoundTimes(2);
        for (let i = completed; i < level.rounds; i++) currentRun.targets[i] = updated[i];
        storeSession(currentRun);
      }
    }
    lastPickedTime[currentRun.level] = currentRun.targets[currentRun.round];
    targetTicks = Math.round(currentRun.targets[currentRun.round] * 100);
    elementById('player').textContent = currentRun.name + ' · Уровень ' + (currentRun.level + 1) + ' из 3';
    elementById('title').textContent = level.title;
    applyDemoMode();
    elementById('round').textContent = 'Раунд ' + (currentRun.round + 1) + ' из ' + level.rounds;
    drawRoundMarkers();
    elementById('hint').textContent = [
      'Отсчитай ' + formatSeconds(targetTicks) + ' с после старта. ' + stopInstructions[currentRun.round],
      currentRun.round % 2 === 1
        ? 'Запомни интервал между двумя вспышками. Затем дважды нажми на лампочку с таким же интервалом.'
        : 'Лампочка вспыхнет дважды. Сколько целых секунд прошло между вспышками?',
      (isHiddenPathRound() ? 'Запомни изгиб, который исчезнет после показа. ' : 'Посмотри пробежку. ') +
        'Затем возьми мышку и доведи её до норки за ' + formatSeconds(targetTicks) + ' с. Отсчёт начинается при захвате.'
    ][currentRun.level];
    elementById('answerBox').hidden = true;
    elementById('answer').disabled = true;
    elementById('board').hidden = currentRun.level !== 2;
    signalLamp.hidden = currentRun.level !== 1;
    distraction.hidden = currentRun.level !== 0;
    distraction.replaceChildren();
    distraction.style.left = '50%';
    distraction.style.top = '50%';
    if (currentRun.level === 2) {
      generateMousePath();
      positionMouse(0);
    }
    elementById('status').textContent = '';
    roundButton.disabled = false;
    roundButton.textContent = 'Начать раунд';
    finishLevelButton.disabled = false;
    if (refreshCountdown() && isHiddenPathRound() && currentRun.phase !== 'feedback' && !currentRun.levelFinished) {
      hiddenPathNotice.showModal();
    }
  }
  function isLevelDone() {
    return currentRun.levelFinished || currentRun.round === levelRules[currentRun.level].rounds - 1;
  }
  function showRoundOutcome() {
    screenPhase = 'feedback';
    if (currentRun.level === 1 && currentRun.roundResults[currentRun.round] === false) {
      signalLamp.classList.add('cracked');
      signalLamp.setAttribute('aria-label', 'Лампочка треснула');
    }
    drawRoundMarkers();
    elementById('status').textContent = currentRun.feedback;
    elementById('answerBox').hidden = true;
    elementById('answer').disabled = true;
    roundButton.disabled = false;
    finishLevelButton.disabled = isLevelDone();
    if (!isLevelDone()) {
      roundButton.textContent = 'Следующий раунд';
    } else if (!meetsPassMark()) {
      elementById('status').textContent += ' Не хватает баллов для прохождения уровня.';
      roundButton.textContent = 'Повторить уровень';
    } else {
      roundButton.textContent = currentRun.level < 2 ? 'Следующий уровень' : 'К результатам';
    }
    refreshCountdown();
  }
  function evaluateAttempt(actualTicks, goalTicks, offRoad = false) {
    if (!refreshCountdown()) return;
    clearRoundEffects();
    const level = levelRules[currentRun.level];
    const timeError = Math.abs(actualTicks - goalTicks);
    const isAccurate = !offRoad && timeError <= level.tolerance;
    const scoreDelta = isAccurate ? level.reward : -level.penalty;
    currentRun.hits += Number(isAccurate);
    currentRun.roundResults[currentRun.round] = isAccurate;
    // Сохраняем и повторные попытки. При сходе с пути время не измеряем.
    if (!currentRun.attempts) currentRun.attempts = [];
    currentRun.attempts.push({
      level: currentRun.level, round: currentRun.round,
      goal: goalTicks, actual: offRoad ? null : actualTicks, hit: isAccurate
    });
    currentRun.score += scoreDelta;
    currentRun.levelScores[currentRun.level] += scoreDelta;
    const points = (isAccurate ? '+' + level.reward : '−' + level.penalty) + ' балл.';
    if (offRoad) {
      currentRun.feedback = 'Сход с дорожки. Попытка завершена. ' + points;
    } else {
      const namedInterval = currentRun.level === 1 && currentRun.round % 2 === 0;
      const goal = namedInterval ? goalTicks / 100 : formatSeconds(goalTicks);
      const answer = namedInterval ? actualTicks / 100 : formatSeconds(actualTicks);
      const verdict = currentRun.level === 2
        ? (isAccurate ? 'Точно. ' : actualTicks < goalTicks ? 'Слишком быстро. ' : 'Слишком медленно. ')
        : '';
      currentRun.feedback = verdict + 'Цель: ' + goal + ' с. ' + (namedInterval ? 'Ответ: ' : 'Прошло: ') +
        answer + ' с. Ошибка: ' + formatSeconds(timeError) + ' с. ' + points;
    }
    currentRun.phase = 'feedback';
    storeSession(currentRun);
    showRoundOutcome();
    return isAccurate;
  }
  function continueRun() {
    if (isLevelDone()) {
      if (!meetsPassMark()) {
        // При повторе результат прежней попытки заменяется новым.
        const attemptPoints = earnedInLevel();
        currentRun.score -= attemptPoints;
        currentRun.levelScores[currentRun.level] -= attemptPoints;
        prepareLevel(currentRun.level);
        return;
      }
      if (currentRun.level === levelRules.length - 1) return completeRun('Игра завершена');
      return prepareLevel(currentRun.level + 1);
    }
    currentRun.round++;
    currentRun.phase = 'ready';
    storeSession(currentRun);
    prepareRound();
  }
  finishLevelButton.onclick = () => {
    if (!refreshCountdown() || finishLevelButton.disabled) return;
    clearRoundEffects();
    currentRun.levelFinished = true;
    currentRun.feedback = 'Уровень завершён досрочно. Набрано баллов за уровень: ' + earnedInLevel() + '.';
    storeSession(currentRun);
    showRoundOutcome();
  };
  function pickFieldPosition() {
    distraction.style.left = (27 + Math.random()*46) + '%';
    distraction.style.top = (30 + Math.random()*40) + '%';
  }
  function pickScreenPosition() {
    distraction.style.left = (15 + Math.random() * 70) + '%';
    distraction.style.top = (15 + Math.random() * 70) + '%';
  }
  function lampPulseLength() {
    return currentRun.round < 2 ? 400 : 250;
  }
  function flashLamp() {
    signalLamp.classList.add('lit');
    rays.replaceChildren();
    for (let i = 0; i < 12; i++) {
      const beam = document.createElement('span');
      beam.style.transform = 'rotate(' + i * 30 + 'deg)';
      rays.appendChild(beam);
    }
    scheduleStep(() => signalLamp.classList.remove('lit'), lampPulseLength());
  }
  function launchRound() {
    screenPhase = 'active';
    attemptStart = performance.now();
    refreshCountdown();
    if (currentRun.level === 0) {
      roundButton.hidden = true;
      stopTarget.textContent = ['Пробел', 'Стоп ×2', 'Стоп'][currentRun.round];
      stopTarget.hidden = false;
      stopTarget.className = currentRun.round === 2 ? 'hover-stop' : '';
      if (currentRun.round === 0) stopTarget.style.cursor = 'default';
      else stopTarget.style.cursor = 'pointer';
      if (currentRun.round > 0) {
        const imageSequence = shuffle(distractionImages);
        let i = 0;
        distraction.className = 'flying';
        const interval = currentRun.round === 2 ? 350 : 700;
        if (currentRun.round === 2) distraction.classList.add('fast-flight');
        function moveDistraction() {
          if (currentRun.round === 2 || i >= 2) {
            distraction.classList.add('page-flight');
            pickScreenPosition();
          } else {
            pickFieldPosition();
          }
          distraction.replaceChildren(imageSequence[i++ % imageSequence.length]);
          scheduleStep(moveDistraction, interval);
        }
        moveDistraction();
      }
    } else if (currentRun.level === 1) {
      roundButton.disabled = true;
      roundButton.textContent = 'Следи за сигналами';
      screenPhase = 'sample';
      scheduleStep(() => {
        const firstFlashAt = performance.now();
        flashLamp();
        scheduleStep(() => {
          flashLamp();
          if (currentRun.round % 2 === 1) {
            targetTicks = Math.round((performance.now() - firstFlashAt) / 10);
            roundButton.hidden = true;
            scheduleStep(() => {
              screenPhase = 'waitRepeat';
              signalLamp.disabled = false;
              elementById('status').textContent = 'Твоя очередь. Нажми на лампочку, чтобы начать отсчёт.';
            }, lampPulseLength());
          } else {
            roundButton.disabled = false;
            screenPhase = 'answer';
            elementById('answerBox').hidden = false;
            elementById('answer').disabled = false;
            elementById('answer').value = '';
            elementById('answer').focus();
            roundButton.textContent = 'Проверить';
          }
        }, targetTicks * 10);
      }, 700);
    } else {
      roundButton.disabled = true;
      roundButton.textContent = 'Пробежка мышки';
      function animateMousePreview() {
        const progress = Math.min(1,(performance.now()-attemptStart)/(targetTicks*10));
        positionMouse(progress * mousePath.getTotalLength());
        if (progress < 1) scheduleStep(animateMousePreview, 20);
        else scheduleStep(() => {
          positionMouse(0);
          if (isHiddenPathRound()) mousePath.setAttribute('clip-path', 'url(#memoryClip)');
          screenPhase = 'grab';
          mouseToken.draggable = !manualOnly;
          mouseToken.classList.add('grab-ready');
          roundButton.textContent = 'Веди мышку';
          elementById('status').textContent = isHiddenPathRound()
            ? 'Часть маршрута исчезла. Захвати мышку и пройди по памяти.'
            : 'Теперь твоя очередь. Захвати мышку.';
        }, 350);
      }
      animateMousePreview();
    }
  }
  function generateMousePath() {
    currentRun.bend = currentRun.bend === 1 ? -1 : currentRun.bend === -1 ? 1 : Math.random() < 0.5 ? 1 : -1;
    const memory = isHiddenPathRound();
    // На защите пробовали 7 изгибов. В игре количество зависит от времени.
    const turns = memory ? 2 : targetTicks > 400 ? 4 : 3;
    const hiddenTurn = memory ? 1 + Math.floor(Math.random() * turns) : 0;
    const step = 305 / (turns + 1);
    let x = 25, y = 75;
    let direction = currentRun.bend;
    let path = 'M25 75';
    for (let i = 1; i <= turns + 1; i++) {
      // Последняя точка всегда находится в норке.
      const nextX = i > turns ? 330 : Math.round(25 + step * i + (Math.random() - 0.5) * step * 0.4);
      const amplitude = memory ? 32 + Math.floor(Math.random() * 9) : 34 + Math.floor(Math.random() * 17);
      const nextY = i > turns ? 75 : 75 + direction * amplitude;
      if (i === hiddenTurn) {
        elementById('memoryLeft').setAttribute('width', nextX - 55);
        elementById('memoryRight').setAttribute('x', nextX + 55);
        elementById('memoryRight').setAttribute('width', 360 - nextX - 55);
      }
      const middle = Math.round((x + nextX) / 2);
      path += ' C' + middle + ' ' + y + ' ' + middle + ' ' + nextY + ' ' + nextX + ' ' + nextY;
      x = nextX;
      y = nextY;
      direction = -direction;
    }
    mousePath.setAttribute('d', path);
    storeSession(currentRun);
    pathPoints = [];
    const length = mousePath.getTotalLength();
    for (let distance = 0; distance < length; distance += 4) {
      pathPoints.push(mousePath.getPointAtLength(distance));
    }
    pathPoints.push(mousePath.getPointAtLength(length));
  }
  function scenePoint(e) {
    const point = pathScene.createSVGPoint();
    point.x = e.clientX;
    point.y = e.clientY;
    return point.matrixTransform(pathScene.getScreenCTM().inverse());
  }
  function validateDragPath(e) {
    const current = scenePoint(e);
    // Даже при захвате за ухо проверяем центр фигурки.
    current.x -= gripX;
    current.y -= gripY;
    const dx = current.x - lastCursor.x, dy = current.y - lastCursor.y;
    // Проверяем также промежуток между событиями: быстрый рывок может пересечь всю дугу.
    const steps = Math.max(1, Math.ceil(Math.hypot(dx, dy) / 5));
    for (let i = 1; i <= steps; i++) {
      const x = lastCursor.x + dx * i / steps, y = lastCursor.y + dy * i / steps;
      if (!pathPoints.some(p => Math.hypot(x - p.x, y - p.y) <= 17)) {
        evaluateAttempt(0, targetTicks, true);
        return false;
      }
    }
    placeToken(current);
    lastCursor = current;
    return true;
  }
  function startMouseDrag(e) {
    lastCursor = mousePath.getPointAtLength(0);
    const grip = scenePoint(e);
    gripX = grip.x - lastCursor.x;
    gripY = grip.y - lastCursor.y;
    attemptStart = performance.now();
    screenPhase = 'dragging';
    refreshCountdown();
    mouseToken.classList.add('dragging');
    elementById('status').textContent = 'Держись дорожки и отпусти мышку в норке.';
  }
  mouseToken.onmousedown = e => {
    if (e.button !== 0 || screenPhase !== 'grab' || !refreshCountdown()) return;
    mousePress = e;
    firstMoveAt = null;
    nativeDrag = false;
    dragMoved = false;
    startMouseDrag(e);
    if (manualOnly) e.preventDefault();
  };
  mouseToken.ondragstart = e => {
    if (screenPhase !== 'dragging' || !mousePress || manualOnly || dragMoved || !refreshCountdown()) {
      e.preventDefault();
      return;
    }
    try {
      e.dataTransfer.setData('text/plain', mouseToken.id);
      e.dataTransfer.effectAllowed = 'move';
      e.dataTransfer.setDragImage(emptyDragImage, 0, 0);
      nativeDrag = true;
      lastOverAt = performance.now();
    } catch (error) {
      e.preventDefault();
      manualOnly = true;
      mouseToken.draggable = false;
    }
  };
  // При переходе между SVG-элементами dragenter может прийти вместо dragover.
  function followMouse(e) {
    if (screenPhase !== 'dragging' || !nativeDrag) return;
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    if (Date.now() >= currentRun.deadline) return completeRun('Время вышло');
    lastOverAt = performance.now();
    if (e.clientX === 0 && e.clientY === 0) return;
    if (validateDragPath(e)) dragMoved = true;
  }
  document.ondragenter = followMouse;
  document.ondragover = followMouse;
  // drag приходит на исходную фигурку, даже если поле не получило dragover.
  mouseToken.ondrag = e => {
    if (screenPhase !== 'dragging' || !nativeDrag || performance.now() - lastOverAt < 100) return;
    if (e.clientX === 0 && e.clientY === 0) return;
    if (validateDragPath(e)) dragMoved = true;
  };
  function finishMouseDrag(e) {
    if (screenPhase !== 'dragging' || !refreshCountdown()) return;
    if (!validateDragPath(e)) return;
    if (!elementById('hole').isPointInFill(lastCursor)) return;
    positionMouse(mousePath.getTotalLength());
    evaluateAttempt(Math.round((performance.now() - attemptStart) / 10), targetTicks);
  }
  document.ondrop = e => {
    if (screenPhase !== 'dragging' || !nativeDrag) return;
    e.preventDefault();
    if (e.dataTransfer.getData('text/plain') === mouseToken.id) finishMouseDrag(e);
  };
  function releaseMouse() {
    mousePress = null;
    nativeDrag = false;
    dragMoved = false;
    if (screenPhase !== 'dragging' || runEnded) return;
    mouseToken.classList.remove('dragging');
    positionMouse(0);
    screenPhase = 'grab';
    mouseToken.draggable = !manualOnly;
    refreshCountdown();
    elementById('status').textContent = 'До норки ещё далеко. Возьми мышку ещё раз.';
  }
  mouseToken.ondragend = () => {
    // В некоторых браузерах нативный захват завершается без dragover.
    // Следующую попытку тогда проводим обычными событиями мыши.
    if (nativeDrag && !dragMoved && screenPhase === 'dragging') manualOnly = true;
    releaseMouse();
  };
  // Если браузер не начал нативное перетаскивание, обычные события
  // мыши продолжают приходить. Используем ту же проверку пути.
  document.addEventListener('mousemove', e => {
    if (!mousePress || screenPhase !== 'dragging') return;
    // В начале нативного захвата иногда приходит ещё одно mousemove.
    // Оно не должно отменять уже запущенное перетаскивание.
    if (nativeDrag && performance.now() - lastOverAt < 120) return;
    if (!(e.buttons & 1)) return releaseMouse();
    // Пока преодолевается порог начала dragstart, источник остаётся на месте.
    if (!manualOnly && !dragMoved && !nativeDrag) {
      if (firstMoveAt === null) firstMoveAt = performance.now();
      if (performance.now() - firstMoveAt < 50) return;
    }
    // mousemove во время удержания означает, что нативное перетаскивание
    // не работает или было отменено.
    nativeDrag = false;
    if (validateDragPath(e)) dragMoved = true;
  });
  document.addEventListener('mouseup', e => {
    if (e.button !== 0 || !mousePress) return;
    if (screenPhase === 'dragging') finishMouseDrag(e);
    releaseMouse();
  });
  window.addEventListener('blur', () => {
    if (!nativeDrag && screenPhase === 'dragging') releaseMouse();
  });
  signalLamp.onclick = () => {
    if (!refreshCountdown()) return;
    if (screenPhase === 'waitRepeat') {
      attemptStart = performance.now();
      screenPhase = 'repeat';
      refreshCountdown();
      flashLamp();
      elementById('status').textContent = 'Нажми ещё раз, когда пройдёт тот же интервал.';
    } else if (screenPhase === 'repeat') {
      if (evaluateAttempt(Math.round((performance.now() - attemptStart) / 10), targetTicks)) flashLamp();
    }
  };
  elementById('controls').onsubmit = e => {
    e.preventDefault();
    if (!refreshCountdown()) return;
    if (screenPhase === 'ready') launchRound();
    else if (screenPhase === 'feedback') continueRun();
    else if (screenPhase === 'answer' && Number.isInteger(elementById('answer').valueAsNumber) && elementById('answer').checkValidity())
      evaluateAttempt(Math.round(elementById('answer').valueAsNumber*100),targetTicks);
  };
  function stopByGesture(round) {
    if (screenPhase !== 'active' || currentRun.level !== 0 || currentRun.round !== round) return;
    evaluateAttempt(Math.round((performance.now() - attemptStart) / 10), targetTicks);
  }
  stopTarget.ondblclick = () => stopByGesture(1);
  stopTarget.onmouseenter = () => {
    if (performance.now() - attemptStart > 150) stopByGesture(2);
  };
  document.onkeydown = e => {
    if (e.code === 'Space' && screenPhase === 'active' && currentRun.level === 0 && e.target !== elementById('leave') && e.target !== finishLevelButton && e.target !== demoToggle && !e.target.closest('.levels')) {
      e.preventDefault();
      if (!e.repeat) stopByGesture(0);
    }
  };
  elementById('leave').onclick = () => completeRun('Игра завершена досрочно');
  prepareRound();
  if (!runEnded && (currentRun.phase === 'feedback' || currentRun.levelFinished)) showRoundOutcome();
  if (!runEnded && currentRun.phase === 'start') {
    currentRun.phase = 'ready';
    storeSession(currentRun);
  }
  window.addEventListener('pageshow', event => { if (event.persisted) location.reload(); });
}
