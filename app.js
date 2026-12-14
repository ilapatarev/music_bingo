// Глобален списък със заредените песни
let songs = [];

// Елементи от DOM
const folderInput = document.getElementById('folderInput');
const filesInput = document.getElementById('filesInput');
const songCount = document.getElementById('songCount');
const songList = document.getElementById('songList');
const testPlayBtn = document.getElementById('testPlayBtn');
const stopBtn = document.getElementById('stopBtn');
const nowPlaying = document.getElementById('nowPlaying');
const timerDisplay = document.getElementById('timerDisplay');

// Аудио обект и таймери
const audio = new Audio();
let snippetInterval = null;
let fadeInterval = null;

// Обработка на избрани файлове
function handleFiles(fileList) {
  const audioFiles = Array.from(fileList).filter(file =>
    file.name.toLowerCase().endsWith('.mp3') || file.type.startsWith('audio/')
  );

  // Сортираме по азбучен ред, за да е подредено и детерминирано
  audioFiles.sort((a, b) => a.name.localeCompare(b.name, 'bg'));

  songs = audioFiles.map((file, index) => {
    // Премахваме .mp3 или друго разширение от края
    const cleanTitle = file.name.replace(/\.[^/.]+$/, '').trim();
    return {
      id: index + 1,
      title: cleanTitle,
      file: file,
      url: URL.createObjectURL(file)
    };
  });

  renderSongList();
}

function renderSongList() {
  songCount.textContent = `Заредени песни: ${songs.length}`;
  songList.innerHTML = '';

  if (songs.length === 0) {
    songList.innerHTML = '<li>Не са намерени MP3 файлове в избраната папка.</li>';
    testPlayBtn.disabled = true;
    return;
  }

  songs.forEach(song => {
    const li = document.createElement('li');
    li.textContent = `${song.id}. ${song.title}`;
    songList.appendChild(li);
  });

  testPlayBtn.disabled = false;
  updateGeneratorAvailability();
  resetGameState();
}

// Спиране на звука и изчистване на таймерите
function stopAudio() {
  clearInterval(snippetInterval);
  clearInterval(fadeInterval);
  audio.pause();
  audio.currentTime = 0;
  audio.volume = 1;
  stopBtn.disabled = true;
  timerDisplay.textContent = 'Оставащо време: --';
}

// Пускане на откъс от песен със старт от 30-та сек и fade-out
function playSnippet(song, durationSeconds = 15, startOffsetSeconds = 30) {
  stopAudio();

  audio.src = song.url;
  audio.volume = 1;
  nowPlaying.textContent = `🎶 Сега свири: ${song.title}`;
  stopBtn.disabled = false;

  audio.onloadedmetadata = () => {
    // Ако песента е по-къса от startOffsetSeconds, тръгваме от 25% на песента
    if (audio.duration > startOffsetSeconds + durationSeconds) {
      audio.currentTime = startOffsetSeconds;
    } else {
      audio.currentTime = Math.floor(audio.duration * 0.25);
    }

    audio.play().catch(err => {
      nowPlaying.textContent = '⚠️ Грешка при пускане на аудиото: ' + err.message;
    });

    let remaining = durationSeconds;
    timerDisplay.textContent = `Оставащо време: ${remaining} сек.`;

    snippetInterval = setInterval(() => {
      remaining--;
      timerDisplay.textContent = `Оставащо време: ${remaining} сек.`;

      // Плавно затихване в последните 3 секунди
      if (remaining === 3) {
        startFadeOut(3000);
      }

      if (remaining <= 0) {
        stopAudio();
        nowPlaying.textContent = `✅ Завърши: ${song.title}`;
      }
    }, 1000);
  };
}

function startFadeOut(fadeDurationMs) {
  const steps = 30;
  const stepTime = fadeDurationMs / steps;
  const volumeStep = audio.volume / steps;

  fadeInterval = setInterval(() => {
    if (audio.volume - volumeStep > 0.02) {
      audio.volume -= volumeStep;
    } else {
      audio.volume = 0;
      clearInterval(fadeInterval);
    }
  }, stepTime);
}

// Слушатели за събития
folderInput.addEventListener('change', (e) => handleFiles(e.target.files));
filesInput.addEventListener('change', (e) => handleFiles(e.target.files));

testPlayBtn.addEventListener('click', () => {
  if (songs.length === 0) return;
  const randomSong = songs[Math.floor(Math.random() * songs.length)];
  playSnippet(randomSong, 15, 30);
});

stopBtn.addEventListener('click', () => {
  stopAudio();
  nowPlaying.textContent = '⏹️ Спряно от потребителя.';
});

// Елементи за генератора на карти
const gridSizeSelect = document.getElementById('gridSizeSelect');
const cardCountInput = document.getElementById('cardCountInput');
const seedInput = document.getElementById('seedInput');
const freeCenterCheckbox = document.getElementById('freeCenterCheckbox');
const generateCardsBtn = document.getElementById('generateCardsBtn');
const printCardsBtn = document.getElementById('printCardsBtn');
const generatorInfo = document.getElementById('generatorInfo');
const cardsContainer = document.getElementById('cardsContainer');

let generatedCards = [];

// Детерминиран генератор на случайни числа (Mulberry32) по числов seed
function createSeededRandom(seedNumber) {
  let a = seedNumber >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Превръща текстов seed + номер на карта в уникално число
function stringToSeed(str) {
  let hash = 2166136261;
  for (let i = 0; i < str.length; i++) {
    hash ^= str.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

function seededShuffle(array, randFn) {
  const copy = [...array];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(randFn() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function getNeededSongsCount(size, hasFreeCenter) {
  const totalCells = size * size;
  const useFree = hasFreeCenter && size % 2 === 1;
  return useFree ? totalCells - 1 : totalCells;
}

function updateGeneratorAvailability() {
  const size = parseInt(gridSizeSelect.value, 10);
  const useFree = freeCenterCheckbox.checked && size % 2 === 1;
  const needed = getNeededSongsCount(size, useFree);

  if (songs.length >= needed) {
    generateCardsBtn.disabled = false;
    generatorInfo.textContent = `Готово: нужни са ${needed} песни (имаш ${songs.length})`;
  } else {
    generateCardsBtn.disabled = true;
    generatorInfo.textContent = `Нужни са поне ${needed} песни (имаш ${songs.length})`;
  }
}

function generateBingoCards() {
  const size = parseInt(gridSizeSelect.value, 10);
  const count = Math.max(1, Math.min(100, parseInt(cardCountInput.value, 10) || 1));
  const seedText = (seedInput.value || 'BINGO').trim();
  const useFree = freeCenterCheckbox.checked && size % 2 === 1;
  const needed = getNeededSongsCount(size, useFree);
  const totalCells = size * size;
  const centerIndex = Math.floor(totalCells / 2);

  if (songs.length < needed) return;

  generatedCards = [];

  for (let cardIndex = 0; cardIndex < count; cardIndex++) {
    const cardNumber = cardIndex + 1;
    const cardSeed = stringToSeed(`${seedText}#${size}#${useFree}#${cardNumber}`);
    const rand = createSeededRandom(cardSeed);
    const shuffledSongs = seededShuffle(songs, rand).slice(0, needed);

    const cells = [];
    let songCursor = 0;

    for (let i = 0; i < totalCells; i++) {
      if (useFree && i === centerIndex) {
        cells.push({
          isFree: true,
          songId: null,
          title: 'FREE ⭐'
        });
      } else {
        const picked = shuffledSongs[songCursor++];
        cells.push({
          isFree: false,
          songId: picked.id,
          title: picked.title
        });
      }
    }

    generatedCards.push({
      cardNumber,
      size,
      useFree,
      cells
    });
  }

  renderBingoCards();
  printCardsBtn.disabled = false;
  exportGameBtn.disabled = false;
}

function renderBingoCards() {
  cardsContainer.innerHTML = '';

  generatedCards.forEach(card => {
    const cardEl = document.createElement('div');
    cardEl.className = 'bingo-card';

    const headerEl = document.createElement('div');
    headerEl.className = 'bingo-card-header';
    headerEl.innerHTML = `
      <span>🎵 МУЗИКАЛНО БИНГО</span>
      <span class="bingo-card-badge">Карта #${card.cardNumber}</span>
    `;

    const tableEl = document.createElement('table');
    tableEl.className = 'bingo-table';

    for (let r = 0; r < card.size; r++) {
      const tr = document.createElement('tr');
      for (let c = 0; c < card.size; c++) {
        const cell = card.cells[r * card.size + c];
        const td = document.createElement('td');
        if (cell.isFree) {
          td.className = 'free-cell';
          td.textContent = cell.title;
        } else {
          td.textContent = cell.title;
        }
        tr.appendChild(td);
      }
      tableEl.appendChild(tr);
    }

    cardEl.appendChild(headerEl);
    cardEl.appendChild(tableEl);
    cardsContainer.appendChild(cardEl);
  });
}

gridSizeSelect.addEventListener('change', updateGeneratorAvailability);
freeCenterCheckbox.addEventListener('change', updateGeneratorAvailability);
generateCardsBtn.addEventListener('click', generateBingoCards);
printCardsBtn.addEventListener('click', () => window.print());

// Елементи за пулта на водещия
const snippetDurationInput = document.getElementById('snippetDurationInput');
const snippetStartInput = document.getElementById('snippetStartInput');
const hideTitleCheckbox = document.getElementById('hideTitleCheckbox');
const nextSongBtn = document.getElementById('nextSongBtn');
const revealTitleBtn = document.getElementById('revealTitleBtn');
const stopHostAudioBtn = document.getElementById('stopHostAudioBtn');
const resetGameBtn = document.getElementById('resetGameBtn');
const remainingSongsBadge = document.getElementById('remainingSongsBadge');
const hostStatusText = document.getElementById('hostStatusText');
const hostSongTitle = document.getElementById('hostSongTitle');
const hostTimerText = document.getElementById('hostTimerText');
const playedHistoryContainer = document.getElementById('playedHistoryContainer');

let remainingPool = [];
let playedSongs = [];
let currentRoundSong = null;
let isCurrentSongRevealed = false;
let hostCountdownInterval = null;
let hostFadeInterval = null;

function updateHostBadgesAndButtons() {
  const playedCount = playedSongs.length;
  const leftCount = remainingPool.length;
  remainingSongsBadge.textContent = `Изиграни: ${playedCount} / Остават: ${leftCount}`;

  nextSongBtn.disabled = leftCount === 0;
  resetGameBtn.disabled = songs.length === 0 || (playedCount === 0 && !currentRoundSong);
  revealTitleBtn.disabled = !currentRoundSong || isCurrentSongRevealed;
}

function stopHostPlayback() {
  clearInterval(hostCountdownInterval);
  clearInterval(hostFadeInterval);
  audio.pause();
  audio.currentTime = 0;
  audio.volume = 1;
  stopHostAudioBtn.disabled = true;
  hostTimerText.textContent = 'Таймер: --';
}

function renderPlayedHistory() {
  playedHistoryContainer.innerHTML = '';

  if (playedSongs.length === 0) {
    playedHistoryContainer.innerHTML = '<span class="timer-text">Все още няма изиграни песни.</span>';
    return;
  }

  // Показваме най-скорошната песен най-отпред, но запазваме реалния ѝ номер в играта
  [...playedSongs].reverse().forEach((entry) => {
    const chip = document.createElement('span');
    chip.className = 'history-chip';
    chip.textContent = `#${entry.roundNumber}: ${entry.title}`;
    playedHistoryContainer.appendChild(chip);
  });
}

function revealCurrentSongTitle() {
  if (!currentRoundSong) return;
  isCurrentSongRevealed = true;
  hostSongTitle.textContent = currentRoundSong.title;
  hostSongTitle.classList.remove('hidden-song');
  revealTitleBtn.disabled = true;
}

function resetGameState() {
  stopHostPlayback();
  remainingPool = [...songs];
  playedSongs = [];
  currentRoundSong = null;
  isCurrentSongRevealed = false;

  hostSongTitle.textContent = '---';
  hostSongTitle.classList.remove('hidden-song');
  hostStatusText.textContent = songs.length > 0
    ? 'Натисни „Следваща песен“, за да започне рундът.'
    : 'Зареди песни, за да стартираш играта.';
  hostTimerText.textContent = 'Таймер: --';
  stopBtn.disabled = true;

  renderPlayedHistory();
  updateHostBadgesAndButtons();
}

function playNextGameSong() {
  if (remainingPool.length === 0) return;

  stopAudio();
  stopHostPlayback();

  const randomIndex = Math.floor(Math.random() * remainingPool.length);
  const pickedSong = remainingPool.splice(randomIndex, 1)[0];

  const roundNumber = playedSongs.length + 1;
  playedSongs.push({
    roundNumber,
    id: pickedSong.id,
    title: pickedSong.title
  });

  currentRoundSong = pickedSong;
  renderPlayedHistory();

  const hideTitle = hideTitleCheckbox.checked;
  isCurrentSongRevealed = !hideTitle;

  if (hideTitle) {
    hostSongTitle.textContent = `🎧 Познай песента (Рунд #${roundNumber})`;
    hostSongTitle.classList.add('hidden-song');
    hostStatusText.textContent = 'Заглавието е скрито – натисни „Покажи заглавието“, когато си готов.';
  } else {
    hostSongTitle.textContent = pickedSong.title;
    hostSongTitle.classList.remove('hidden-song');
    hostStatusText.textContent = `Рунд #${roundNumber} – активно парче`;
  }

  const duration = Math.max(5, Math.min(90, parseInt(snippetDurationInput.value, 10) || 20));
  const startOffset = Math.max(0, Math.min(240, parseInt(snippetStartInput.value, 10) || 0));

  audio.src = pickedSong.url;
  audio.volume = 1;
  stopHostAudioBtn.disabled = false;
  updateHostBadgesAndButtons();

  audio.onloadedmetadata = () => {
    if (audio.duration > startOffset + duration) {
      audio.currentTime = startOffset;
    } else if (audio.duration > duration) {
      audio.currentTime = Math.max(0, Math.floor((audio.duration - duration) / 2));
    } else {
      audio.currentTime = 0;
    }

    audio.play().catch(err => {
      hostStatusText.textContent = '⚠️ Грешка при пускане на звука: ' + err.message;
    });

    let remaining = duration;
    hostTimerText.textContent = `Таймер: остават ${remaining} сек.`;

    hostCountdownInterval = setInterval(() => {
      remaining--;
      hostTimerText.textContent = `Таймер: остават ${remaining} сек.`;

      if (remaining === 3) {
        hostFadeInterval = setInterval(() => {
          if (audio.volume - 0.035 > 0.02) {
            audio.volume -= 0.035;
          } else {
            audio.volume = 0;
            clearInterval(hostFadeInterval);
          }
        }, 100);
      }

      if (remaining <= 0) {
        stopHostPlayback();
        hostStatusText.textContent = `Откъсът за Рунд #${roundNumber} приключи.`;
      }
    }, 1000);
  };
}

nextSongBtn.addEventListener('click', playNextGameSong);
revealTitleBtn.addEventListener('click', revealCurrentSongTitle);
stopHostAudioBtn.addEventListener('click', () => {
  stopHostPlayback();
  hostStatusText.textContent = 'Звукът е спрян ръчно.';
});
resetGameBtn.addEventListener('click', resetGameState);

// Елементи за авто-режим, проверка на карти и запис на игра
const autoPauseInput = document.getElementById('autoPauseInput');
const autoRevealCheckbox = document.getElementById('autoRevealCheckbox');
const startAutoBtn = document.getElementById('startAutoBtn');
const stopAutoBtn = document.getElementById('stopAutoBtn');

const checkCardNumberInput = document.getElementById('checkCardNumberInput');
const checkCardBtn = document.getElementById('checkCardBtn');
const exportGameBtn = document.getElementById('exportGameBtn');
const importGameInput = document.getElementById('importGameInput');

const checkStatusText = document.getElementById('checkStatusText');
const checkDetailsText = document.getElementById('checkDetailsText');
const checkGridVisual = document.getElementById('checkGridVisual');

let isAutoModeActive = false;
let autoCountdownInterval = null;

function syncAutoButtons() {
  startAutoBtn.disabled = isAutoModeActive || remainingPool.length === 0;
  stopAutoBtn.disabled = !isAutoModeActive;

  if (!isAutoModeActive && playedSongs.length > 0 && remainingPool.length > 0) {
    startAutoBtn.textContent = '▶️ Продължи авто-режим';
  } else {
    startAutoBtn.textContent = '▶️ Старт авто-режим';
  }
}

const baseUpdateHostBadgesAndButtons = updateHostBadgesAndButtons;
updateHostBadgesAndButtons = function () {
  baseUpdateHostBadgesAndButtons();
  syncAutoButtons();
};

function stopAutoMode(statusMessage = 'Авто-режимът е спрян.') {
  isAutoModeActive = false;
  clearInterval(autoCountdownInterval);
  stopHostPlayback();
  syncAutoButtons();
  if (songs.length > 0) {
    hostStatusText.textContent = statusMessage;
  }
}

function startAutoMode() {
  if (remainingPool.length === 0) return;
  isAutoModeActive = true;
  syncAutoButtons();
  runAutoRound();
}

function runAutoRound() {
  if (!isAutoModeActive) return;

  if (remainingPool.length === 0) {
    stopAutoMode('🎉 Всички песни от списъка са изиграни! Авто-режимът приключи.');
    return;
  }

  stopAudio();
  stopHostPlayback();

  const randomIndex = Math.floor(Math.random() * remainingPool.length);
  const pickedSong = remainingPool.splice(randomIndex, 1)[0];

  const roundNumber = playedSongs.length + 1;
  playedSongs.push({
    roundNumber,
    id: pickedSong.id,
    title: pickedSong.title
  });

  currentRoundSong = pickedSong;
  renderPlayedHistory();

  const hideTitle = hideTitleCheckbox.checked;
  isCurrentSongRevealed = !hideTitle;

  if (hideTitle) {
    hostSongTitle.textContent = `🎧 Познай песента (Рунд #${roundNumber})`;
    hostSongTitle.classList.add('hidden-song');
    hostStatusText.textContent = `Авто-режим: Рунд #${roundNumber} (заглавието е скрито по време на откъса)`;
  } else {
    hostSongTitle.textContent = pickedSong.title;
    hostSongTitle.classList.remove('hidden-song');
    hostStatusText.textContent = `Авто-режим: Рунд #${roundNumber}`;
  }

  const duration = Math.max(5, Math.min(90, parseInt(snippetDurationInput.value, 10) || 20));
  const startOffset = Math.max(0, Math.min(240, parseInt(snippetStartInput.value, 10) || 0));

  audio.src = pickedSong.url;
  audio.volume = 1;
  stopHostAudioBtn.disabled = false;
  updateHostBadgesAndButtons();

  audio.onloadedmetadata = () => {
    if (!isAutoModeActive) return;

    if (audio.duration > startOffset + duration) {
      audio.currentTime = startOffset;
    } else if (audio.duration > duration) {
      audio.currentTime = Math.max(0, Math.floor((audio.duration - duration) / 2));
    } else {
      audio.currentTime = 0;
    }

    audio.play().catch(err => {
      hostStatusText.textContent = '⚠️ Грешка при пускане на звука: ' + err.message;
      stopAutoMode();
    });

    let remaining = duration;
    hostTimerText.textContent = `Таймер на откъса: ${remaining} сек.`;

    hostCountdownInterval = setInterval(() => {
      if (!isAutoModeActive) {
        clearInterval(hostCountdownInterval);
        return;
      }

      remaining--;
      hostTimerText.textContent = `Таймер на откъса: ${remaining} сек.`;

      if (remaining === 3) {
        hostFadeInterval = setInterval(() => {
          if (audio.volume - 0.035 > 0.02) {
            audio.volume -= 0.035;
          } else {
            audio.volume = 0;
            clearInterval(hostFadeInterval);
          }
        }, 100);
      }

      if (remaining <= 0) {
        clearInterval(hostCountdownInterval);
        clearInterval(hostFadeInterval);
        audio.pause();
        audio.currentTime = 0;
        audio.volume = 1;
        stopHostAudioBtn.disabled = true;

        if (autoRevealCheckbox.checked && currentRoundSong) {
          revealCurrentSongTitle();
        }

        const pauseSec = Math.max(2, Math.min(120, parseInt(autoPauseInput.value, 10) || 10));
        let pauseLeft = pauseSec;
        hostStatusText.textContent = `Пауза между песните – следващата започва след ${pauseLeft} сек.`;
        hostTimerText.textContent = `Пауза: ${pauseLeft} сек.`;

        autoCountdownInterval = setInterval(() => {
          if (!isAutoModeActive) {
            clearInterval(autoCountdownInterval);
            return;
          }
          pauseLeft--;
          if (pauseLeft > 0) {
            hostStatusText.textContent = `Пауза между песните – следващата започва след ${pauseLeft} сек.`;
            hostTimerText.textContent = `Пауза: ${pauseLeft} сек.`;
          } else {
            clearInterval(autoCountdownInterval);
            runAutoRound();
          }
        }, 1000);
      }
    }, 1000);
  };
}

// Проверка на карта по номер за линии и пълно бинго
function evaluateBingoCard(card) {
  const size = card.size;
  const playedIds = new Set(playedSongs.map(s => s.id));
  const playedTitles = new Set(playedSongs.map(s => s.title.toLowerCase()));

  const matchedMatrix = [];
  let matchedCount = 0;

  for (let r = 0; r < size; r++) {
    const rowArr = [];
    for (let c = 0; c < size; c++) {
      const cell = card.cells[r * size + c];
      const isMatched = cell.isFree
        ? true
        : (cell.songId !== null && playedIds.has(cell.songId)) ||
          playedTitles.has(cell.title.toLowerCase());

      if (isMatched) matchedCount++;
      rowArr.push({
        ...cell,
        matched: isMatched
      });
    }
    matchedMatrix.push(rowArr);
  }

  let completedRows = 0;
  let completedCols = 0;
  let completedDiagonals = 0;

  for (let r = 0; r < size; r++) {
    if (matchedMatrix[r].every(item => item.matched)) completedRows++;
  }

  for (let c = 0; c < size; c++) {
    let colFull = true;
    for (let r = 0; r < size; r++) {
      if (!matchedMatrix[r][c].matched) {
        colFull = false;
        break;
      }
    }
    if (colFull) completedCols++;
  }

  let diag1Full = true;
  let diag2Full = true;
  for (let i = 0; i < size; i++) {
    if (!matchedMatrix[i][i].matched) diag1Full = false;
    if (!matchedMatrix[i][size - 1 - i].matched) diag2Full = false;
  }
  if (diag1Full) completedDiagonals++;
  if (diag2Full) completedDiagonals++;

  const totalLines = completedRows + completedCols + completedDiagonals;
  const isFullHouse = matchedCount === size * size;

  return {
    matchedMatrix,
    matchedCount,
    totalCells: size * size,
    completedRows,
    completedCols,
    completedDiagonals,
    totalLines,
    isFullHouse
  };
}

function handleCheckCard() {
  const cardNum = parseInt(checkCardNumberInput.value, 10);
  checkGridVisual.innerHTML = '';

  if (generatedCards.length === 0) {
    checkStatusText.className = 'check-status status-none';
    checkStatusText.textContent = 'Няма генерирани карти.';
    checkDetailsText.textContent = 'Първо генерирай карти в Секция 2 или зареди запазена игра.';
    return;
  }

  const card = generatedCards.find(c => c.cardNumber === cardNum);
  if (!card) {
    checkStatusText.className = 'check-status status-none';
    checkStatusText.textContent = `Карта #${cardNum || '?'} не е намерена.`;
    checkDetailsText.textContent = `Въведи номер между 1 и ${generatedCards.length}.`;
    return;
  }

  const result = evaluateBingoCard(card);

  if (result.isFullHouse) {
    checkStatusText.className = 'check-status status-win';
    checkStatusText.textContent = `🏆 КАРТА #${card.cardNumber}: ВАЛИДНО ПЪЛНО БИНГО!`;
  } else if (result.totalLines > 0) {
    checkStatusText.className = 'check-status status-line';
    checkStatusText.textContent = `✅ КАРТА #${card.cardNumber}: ВАЛИДНА ЛИНИЯ (${result.totalLines} ${result.totalLines === 1 ? 'линия' : 'линии'})!`;
  } else {
    checkStatusText.className = 'check-status status-none';
    checkStatusText.textContent = `❌ КАРТА #${card.cardNumber}: Все още няма линия или бинго.`;
  }

  checkDetailsText.textContent =
    `Познати клетки: ${result.matchedCount} / ${result.totalCells} | ` +
    `Редове: ${result.completedRows}, Колони: ${result.completedCols}, Диагонали: ${result.completedDiagonals}`;

  checkGridVisual.style.gridTemplateColumns = `repeat(${card.size}, minmax(0, 1fr))`;

  for (let r = 0; r < card.size; r++) {
    for (let c = 0; c < card.size; c++) {
      const cell = result.matchedMatrix[r][c];
      const div = document.createElement('div');
      div.className = 'check-cell';
      if (cell.isFree && cell.matched) {
        div.classList.add('free-matched');
      } else if (cell.matched) {
        div.classList.add('matched');
      }
      div.textContent = cell.matched ? `✔ ${cell.title}` : cell.title;
      checkGridVisual.appendChild(div);
    }
  }
}

// Запазване и зареждане на конфигурацията/картите в JSON
function exportGameData() {
  const payload = {
    version: 1,
    seed: seedInput.value,
    gridSize: parseInt(gridSizeSelect.value, 10),
    freeCenter: freeCenterCheckbox.checked,
    songTitles: songs.map(s => s.title),
    cards: generatedCards
  };

  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `music-bingo-${(seedInput.value || 'game').trim()}.json`;
  a.click();
  URL.revokeObjectURL(url);
}

function importGameData(file) {
  if (!file) return;
  const reader = new FileReader();
  reader.onload = (e) => {
    try {
      const data = JSON.parse(e.target.result);
      if (!Array.isArray(data.cards) || data.cards.length === 0) {
        alert('Файлът не съдържа валидни бинго карти.');
        return;
      }

      if (data.seed) seedInput.value = data.seed;
      if (data.gridSize) gridSizeSelect.value = String(data.gridSize);
      if (typeof data.freeCenter === 'boolean') freeCenterCheckbox.checked = data.freeCenter;

      const songByTitle = new Map(songs.map(s => [s.title.toLowerCase(), s.id]));
      generatedCards = data.cards.map(card => ({
        ...card,
        cells: card.cells.map(cell => ({
          ...cell,
          songId: cell.isFree ? null : (songByTitle.get(cell.title.toLowerCase()) ?? cell.songId ?? null)
        }))
      }));

      renderBingoCards();
      printCardsBtn.disabled = false;
      exportGameBtn.disabled = false;

      checkStatusText.className = 'check-status status-line';
      checkStatusText.textContent = `📂 Заредени са ${generatedCards.length} карти от файл.`;
      checkDetailsText.textContent = 'Ако вече си заредил MP3 песните, пусни играта и провери номер на карта.';
    } catch (err) {
      alert('Грешка при четене на JSON файла: ' + err.message);
    }
  };
  reader.readAsText(file);
}

startAutoBtn.addEventListener('click', startAutoMode);
stopAutoBtn.addEventListener('click', () => stopAutoMode('Авто-режимът беше спрян от водещия.'));
checkCardBtn.addEventListener('click', handleCheckCard);
checkCardNumberInput.addEventListener('keydown', (e) => {
  if (e.key === 'Enter') handleCheckCard();
});
exportGameBtn.addEventListener('click', exportGameData);
importGameInput.addEventListener('change', (e) => {
  importGameData(e.target.files[0]);
  e.target.value = '';
});

// Директна връзка към прозореца за екран (display.html) - работи и локално от диск (file://)
const openDisplayBtn = document.getElementById('openDisplayBtn');
const celebrateWinBtn = document.getElementById('celebrateWinBtn');
let displayWindow = null;

// Независимо аудио за „Линия“
const lineAudio = new Audio();
const lineAudioInput = document.getElementById('lineAudioInput');
const playLineSoundBtn = document.getElementById('playLineSoundBtn');
const lineAudioStatus = document.getElementById('lineAudioStatus');
let customLineAudioUrl = null;

// Независимо аудио за „Победа“
const victoryAudio = new Audio();
const victoryAudioInput = document.getElementById('victoryAudioInput');
const victoryAudioStatus = document.getElementById('victoryAudioStatus');
let customVictoryAudioUrl = null;

let isVictoryState = false;

function syncToDisplay() {
  if (!displayWindow || displayWindow.closed) return;

  const payload = {
    roundNumber: playedSongs.length,
    songTitle: currentRoundSong ? currentRoundSong.title : '',
    isPlaying: !audio.paused,
    history: playedSongs,
    isVictory: isVictoryState
  };

  displayWindow.postMessage({ type: 'BINGO_STATE', payload }, '*');
}

// Обновяваме дисплея при всяка промяна на звука или играта
audio.addEventListener('play', syncToDisplay);
audio.addEventListener('pause', syncToDisplay);
audio.addEventListener('ended', syncToDisplay);

const origResetGameState = resetGameState;
resetGameState = function () {
  isVictoryState = false;
  origResetGameState();
  syncToDisplay();
};

const origPlayNextGameSong = playNextGameSong;
playNextGameSong = function () {
  isVictoryState = false;
  origPlayNextGameSong();
  syncToDisplay();
};

// Кратък вграден сигнал за линия (ако не е качен собствен файл)
function playDefaultLineChime() {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    const ctx = new AudioCtx();
    const tones = [
      { freq: 659.25, start: 0.00, dur: 0.12 },
      { freq: 880.00, start: 0.13, dur: 0.22 }
    ];
    tones.forEach(t => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(t.freq, ctx.currentTime + t.start);
      gain.gain.setValueAtTime(0.001, ctx.currentTime + t.start);
      gain.gain.exponentialRampToValueAtTime(0.22, ctx.currentTime + t.start + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0008, ctx.currentTime + t.start + t.dur);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(ctx.currentTime + t.start);
      osc.stop(ctx.currentTime + t.start + t.dur + 0.03);
    });
  } catch (err) {}
}

function triggerLineSound() {
  if (isAutoModeActive) {
    stopAutoMode('⏸️ Авто-режимът е на пауза за проверка на ЛИНИЯ.');
  } else {
    stopHostPlayback();
  }

  if (customLineAudioUrl) {
    lineAudio.pause();
    lineAudio.currentTime = 0;
    lineAudio.src = customLineAudioUrl;
    lineAudio.volume = 1;
    lineAudio.play().catch(err => {
      if (lineAudioStatus) {
        lineAudioStatus.textContent = '⚠️ Грешка при звук за линия: ' + err.message;
      }
    });
  } else {
    playDefaultLineChime();
  }
}

if (lineAudioInput) {
  lineAudioInput.addEventListener('change', (e) => {
    const file = e.target.files[0];
    if (!file) return;
    if (customLineAudioUrl) URL.revokeObjectURL(customLineAudioUrl);
    customLineAudioUrl = URL.createObjectURL(file);
    if (lineAudioStatus) {
      lineAudioStatus.textContent = `Линия: ${file.name}`;
    }
    e.target.value = '';
  });
}

if (playLineSoundBtn) {
  playLineSoundBtn.addEventListener('click', triggerLineSound);
}

if (victoryAudioInput) {
  victoryAudioInput.addEventListener('change', (e) => {
    const file = e.target.files[0];
    if (!file) return;
    if (customVictoryAudioUrl) URL.revokeObjectURL(customVictoryAudioUrl);
    customVictoryAudioUrl = URL.createObjectURL(file);
    if (victoryAudioStatus) {
      victoryAudioStatus.textContent = `Победа: ${file.name}`;
    }
    e.target.value = '';
  });
}

function playCustomVictorySound() {
  if (!customVictoryAudioUrl) {
    if (victoryAudioStatus) {
      victoryAudioStatus.textContent = '⚠️ Първо избери файл за победа.';
    }
    return;
  }
  victoryAudio.pause();
  victoryAudio.currentTime = 0;
  victoryAudio.src = customVictoryAudioUrl;
  victoryAudio.volume = 1;
  victoryAudio.play().catch(err => {
    if (victoryAudioStatus) {
      victoryAudioStatus.textContent = '⚠️ Грешка при победния звук: ' + err.message;
    }
  });
}

openDisplayBtn.addEventListener('click', () => {
  displayWindow = window.open('display.html', 'MusicBingoDisplay', 'width=1280,height=720');
  setTimeout(syncToDisplay, 300);
});

celebrateWinBtn.addEventListener('click', () => {
  isVictoryState = true;
  playCustomVictorySound();
  syncToDisplay();
});