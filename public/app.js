const showAddBtn = document.getElementById('showAddBtn');
const showCardBtn = document.getElementById('showCardBtn');
const todayWordsBtn = document.getElementById('todayWordsBtn');
const targetLanguageSelect = document.getElementById('targetLanguageSelect');
const homePanel = document.getElementById('homePanel');
const targetSummary = document.getElementById('targetSummary');
const mainTitle = document.getElementById('mainTitle');
const addPanel = document.getElementById('addPanel');
const cardPanel = document.getElementById('cardPanel');
const addTitle = document.getElementById('addTitle');
const cardTitle = document.getElementById('cardTitle');
const saveBtn = document.getElementById('saveBtn');
const message = document.getElementById('message');
const wordCard = document.getElementById('wordCard');
const wordsList = document.getElementById('wordsList');
const editPanel = document.getElementById('editPanel');
const editTitle = document.getElementById('editTitle');
const editChineseInput = document.getElementById('editChinese');
const editEnglishInput = document.getElementById('editEnglish');
const editJapaneseInput = document.getElementById('editJapanese');
const editFrenchInput = document.getElementById('editFrench');
const updateBtn = document.getElementById('updateBtn');
const cancelEditBtn = document.getElementById('cancelEditBtn');
const editMessage = document.getElementById('editMessage');
const randomBtn = document.getElementById('randomBtn');
const detailReviewActions = document.getElementById('detailReviewActions');
const detailSpeakBtn = document.getElementById('detailSpeakBtn');
const detailRememberBtn = document.getElementById('detailRememberBtn');
const detailForgetBtn = document.getElementById('detailForgetBtn');
const detailNextBtn = document.getElementById('detailNextBtn');
const hint = document.getElementById('hint');

const sides = ['chinese', 'english', 'japanese', 'french'];
const sideClasses = sides.map(side => `word-card-${side}`);
const sideLabels = {
  chinese: 'Chinese',
  english: 'English',
  japanese: 'Japanese',
  french: 'French'
};
const speechLanguageCodes = {
  chinese: 'zh-CN',
  english: 'en-GB',
  japanese: 'ja-JP',
  french: 'fr-FR'
};
const targetLanguages = ['japanese', 'french', 'english'];
const dailyWordLimit = 10;

let words = [];
let currentWord = null;
let currentSide = null;
let currentListMode = 'all';
let currentTargetLanguage = 'japanese';
let editingWordId = null;
let cardMessageKey = 'startPrompt';
let formMessageKey = null;
const skippedTodayWordIds = new Set();

targetLanguageSelect.addEventListener('change', async () => {
  currentTargetLanguage = targetLanguageSelect.value;
  skippedTodayWordIds.clear();
  renderTargetSummary();

  if (cardPanel.classList.contains('hidden')) return;

  await loadWords();

  if (!wordsList.classList.contains('hidden')) {
    renderWordsList();
    return;
  }

  if (!wordCard.classList.contains('hidden')) {
    showRandomDueWord();
  }
});

mainTitle.addEventListener('click', async () => {
  addPanel.classList.add('hidden');
  cardPanel.classList.add('hidden');
  homePanel.classList.remove('hidden');
  currentWord = null;
  currentSide = null;
  resetEditPanel();
  await loadWords();
  renderTargetSummary();
});

showAddBtn.addEventListener('click', () => {
  homePanel.classList.add('hidden');
  addPanel.classList.remove('hidden');
  cardPanel.classList.add('hidden');
  resetEditPanel();
});

showCardBtn.addEventListener('click', async () => {
  homePanel.classList.add('hidden');
  cardPanel.classList.remove('hidden');
  addPanel.classList.add('hidden');
  currentWord = null;
  currentSide = null;
  currentListMode = 'all';
  resetEditPanel();
  await loadWords();
  renderWordsList();
});

todayWordsBtn.addEventListener('click', async () => {
  homePanel.classList.add('hidden');
  cardPanel.classList.remove('hidden');
  addPanel.classList.add('hidden');
  currentWord = null;
  currentSide = null;
  currentListMode = 'today';
  skippedTodayWordIds.clear();
  resetEditPanel();
  await loadWords();
  renderWordsList();
});

saveBtn.addEventListener('click', async () => {
  const word = {
    chinese: document.getElementById('chinese').value.trim(),
    english: document.getElementById('english').value.trim(),
    japanese: document.getElementById('japanese').value.trim(),
    french: document.getElementById('french').value.trim(),
    targetLanguage: currentTargetLanguage
  };

  const response = await fetch('/api/words', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(word)
  });

  if (response.status === 429) {
    formMessageKey = 'dailyLimit';
    message.textContent = 'You can add up to 10 words per target language per day.';
    return;
  }

  if (!response.ok) {
    formMessageKey = 'fillAll';
    message.textContent = 'Please fill in all four languages.';
    return;
  }

  document.querySelectorAll('input').forEach(input => input.value = '');
  formMessageKey = 'saved';
  message.textContent = 'Saved successfully.';
});

randomBtn.addEventListener('click', async () => {
  homePanel.classList.add('hidden');
  cardPanel.classList.remove('hidden');
  addPanel.classList.add('hidden');
  currentListMode = 'today';
  skippedTodayWordIds.clear();
  resetEditPanel();
  showRandomCardView();
  await loadWords();
  showRandomDueWord();
});

wordCard.addEventListener('click', () => {
  if (!currentWord) return;

  const otherSides = sides.filter(side => side !== currentSide);
  currentSide = otherSides[Math.floor(Math.random() * otherSides.length)];
  renderCard();
});

detailRememberBtn.addEventListener('click', async () => {
  if (currentWord) {
    await reviewWord(currentWord.id, 'remember', 'detail');
  }
});

detailForgetBtn.addEventListener('click', async () => {
  if (currentWord) {
    await reviewWord(currentWord.id, 'forget', 'detail');
  }
});

detailNextBtn.addEventListener('click', () => {
  if (!currentWord) return;

  skippedTodayWordIds.add(currentWord.id);
  showRandomDueWord();
});

detailSpeakBtn.addEventListener('click', () => {
  speakCurrentSide();
});

wordsList.addEventListener('click', async event => {
  const actionButton = event.target.closest('button[data-action]');

  if (!actionButton) return;

  const word = words.find(item => item.id === actionButton.dataset.id);

  if (!word) return;

  if (actionButton.dataset.action === 'modify') {
    showEditPanel(word);
    return;
  }

  if (actionButton.dataset.action === 'delete') {
    await deleteWord(word.id);
    return;
  }

  if (actionButton.dataset.action === 'remember' || actionButton.dataset.action === 'forget') {
    await reviewWord(word.id, actionButton.dataset.action);
  }
});

targetSummary.addEventListener('click', async event => {
  const card = event.target.closest('.target-summary-card');

  if (!card) return;

  currentTargetLanguage = card.dataset.target;
  targetLanguageSelect.value = currentTargetLanguage;
  skippedTodayWordIds.clear();
  renderTargetSummary();
});

updateBtn.addEventListener('click', async () => {
  if (!editingWordId) return;

  const word = {
    chinese: editChineseInput.value.trim(),
    english: editEnglishInput.value.trim(),
    japanese: editJapaneseInput.value.trim(),
    french: editFrenchInput.value.trim()
  };

  const response = await fetch(`/api/words/${editingWordId}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(word)
  });

  if (!response.ok) {
    editMessage.textContent = 'Please fill in all four languages.';
    return;
  }

  await loadWords();
  resetEditPanel();
  renderWordsList();
});

cancelEditBtn.addEventListener('click', () => {
  resetEditPanel();
});

editPanel.addEventListener('click', event => {
  if (event.target === editPanel) {
    resetEditPanel();
  }
});

document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && !editPanel.classList.contains('hidden')) {
    resetEditPanel();
  }
});

async function loadWords() {
  const response = await fetch('/api/words');
  words = await response.json();
}

function renderTargetSummary() {
  targetSummary.innerHTML = targetLanguages.map(language => {
    const languageWords = words.filter(word => word.targetLanguage === language);
    const dueToday = languageWords.filter(isDueForLanguageToday).length;
    const addedToday = languageWords.filter(isCreatedToday).length;
    const activeClass = language === currentTargetLanguage ? ' active' : '';

    return `
      <button type="button" class="target-summary-card${activeClass}" data-target="${language}">
        <span class="target-name">${sideLabels[language]}</span>
        <span>Due today: <strong>${dueToday}</strong></span>
        <span>Added today: <strong>${addedToday} / ${dailyWordLimit}</strong></span>
        <span>Total words: <strong>${languageWords.length}</strong></span>
      </button>
    `;
  }).join('');
}

function isDueForLanguageToday(word) {
  const review = getReview(word);
  const nextReviewAt = new Date(review.nextReviewAt || word.createdAt);

  if (Number.isNaN(nextReviewAt.getTime())) return false;

  return startOfLocalDay(nextReviewAt) <= startOfLocalDay(new Date());
}

function isCreatedToday(word) {
  const createdAt = new Date(word.createdAt);

  if (Number.isNaN(createdAt.getTime())) return false;

  return startOfLocalDay(createdAt).getTime() === startOfLocalDay(new Date()).getTime();
}

function renderCard() {
  clearWordCardSideClasses();
  wordCard.classList.add(`word-card-${currentSide}`);

  wordCard.innerHTML = `
    <div>
      <div>${currentWord[currentSide]}</div>
    </div>
  `;
}

function renderWordsList() {
  const visibleWords = currentListMode === 'today'
    ? words.filter(word => isDueToday(word) && !skippedTodayWordIds.has(word.id))
    : words;
  const sortedWords = [...visibleWords].sort((a, b) => {
    return new Date(a.createdAt || 0) - new Date(b.createdAt || 0);
  });

  wordCard.classList.add('hidden');
  clearWordCardSideClasses();
  detailReviewActions.classList.add('hidden');
  hint.classList.add('hidden');
  wordsList.classList.remove('hidden');
  cardTitle.textContent = currentListMode === 'today'
    ? 'Words to review today'
    : 'View word cards';

  if (sortedWords.length === 0) {
    wordsList.textContent = currentListMode === 'today'
      ? 'No words need review today.'
      : 'No word cards yet. Please add one first.';
    return;
  }

  wordsList.innerHTML = `
    <div class="words-row words-header">
      <div>${sideLabels.english}</div>
      <div>${sideLabels.chinese}</div>
      <div>${sideLabels.japanese}</div>
      <div>${sideLabels.french}</div>
      <div>Actions</div>
    </div>
    ${sortedWords.map(word => `
      <div class="words-row">
        <div>${escapeHtml(word.english)}</div>
        <div>${escapeHtml(word.chinese)}</div>
        <div>${escapeHtml(word.japanese)}</div>
        <div>${escapeHtml(word.french)}</div>
        <div class="row-actions">
          ${currentListMode === 'today' ? `
            <button type="button" class="small-btn success-btn" data-action="remember" data-id="${escapeHtml(word.id)}">Remember</button>
            <button type="button" class="small-btn warning-btn" data-action="forget" data-id="${escapeHtml(word.id)}">Forget</button>
          ` : ''}
          <button type="button" class="small-btn" data-action="modify" data-id="${escapeHtml(word.id)}">Modify</button>
          <button type="button" class="small-btn danger-btn" data-action="delete" data-id="${escapeHtml(word.id)}">Delete</button>
        </div>
      </div>
    `).join('')}
  `;
}

function isDueToday(word) {
  if ((word.targetLanguage || 'japanese') !== currentTargetLanguage) return false;

  const review = getReview(word);
  const nextReviewAt = new Date(review.nextReviewAt || word.createdAt);

  if (Number.isNaN(nextReviewAt.getTime())) return false;

  return startOfLocalDay(nextReviewAt) <= startOfLocalDay(new Date());
}

function getReview(word) {
  if (word.review && typeof word.review.reviewStep === 'number') {
    return word.review;
  }

  return {
    reviewStep: word.reviewStep || 0,
    lastReviewedAt: word.lastReviewedAt || null,
    nextReviewAt: word.nextReviewAt || word.createdAt
  };
}

function showRandomDueWord() {
  const dueWords = words.filter(word => isDueToday(word) && !skippedTodayWordIds.has(word.id));

  if (dueWords.length === 0) {
    currentWord = null;
    currentSide = null;
    cardMessageKey = 'noTodayWords';
    clearWordCardSideClasses();
    detailReviewActions.classList.add('hidden');
    wordCard.textContent = 'No words need review today.';
    return;
  }

  currentWord = dueWords[Math.floor(Math.random() * dueWords.length)];
  currentSide = currentTargetLanguage;
  cardMessageKey = null;
  detailReviewActions.classList.remove('hidden');
  renderCard();
}

function startOfLocalDay(date) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

function showRandomCardView() {
  wordsList.classList.add('hidden');
  editPanel.classList.add('hidden');
  wordCard.classList.remove('hidden');
  hint.classList.remove('hidden');
  detailReviewActions.classList.remove('hidden');
  cardTitle.textContent = 'Word details';
}

function clearWordCardSideClasses() {
  wordCard.classList.remove(...sideClasses);
}

function showEditPanel(word) {
  editingWordId = word.id;
  editChineseInput.value = word.chinese;
  editEnglishInput.value = word.english;
  editJapaneseInput.value = word.japanese;
  editFrenchInput.value = word.french;
  editMessage.textContent = '';
  editPanel.classList.remove('hidden');
  editChineseInput.focus();
}

function resetEditPanel() {
  editingWordId = null;
  editPanel.classList.add('hidden');
  editMessage.textContent = '';
  editChineseInput.value = '';
  editEnglishInput.value = '';
  editJapaneseInput.value = '';
  editFrenchInput.value = '';
}

async function deleteWord(id) {
  if (!window.confirm('Delete this word card?')) return;

  const response = await fetch(`/api/words/${id}`, {
    method: 'DELETE'
  });

  if (!response.ok) return;

  if (currentWord && currentWord.id === id) {
    currentWord = null;
    currentSide = null;
  }

  if (editingWordId === id) {
    resetEditPanel();
  }

  await loadWords();
  renderWordsList();
}

async function reviewWord(id, result, source = 'list') {
  const response = await fetch(`/api/words/${id}/review`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ result, targetLanguage: currentTargetLanguage })
  });

  if (!response.ok) return;

  await loadWords();

  if (source === 'detail') {
    showRandomDueWord();
    return;
  }

  renderWordsList();
}

function speakCurrentSide() {
  if (!currentWord || !currentSide || !('speechSynthesis' in window)) return;

  const text = currentWord[currentSide];

  if (!text) return;

  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = speechLanguageCodes[currentSide] || 'en-US';

  window.speechSynthesis.cancel();
  window.speechSynthesis.speak(utterance);
}

function escapeHtml(value) {
  return String(value || '').replace(/[&<>"']/g, char => {
    return {
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#039;'
    }[char];
  });
}

loadWords().then(renderTargetSummary);
