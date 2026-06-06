const express = require('express');
const fs = require('fs');
const path = require('path');

const app = express();
const PORT = 3000;
const DATA_FILE = path.join(__dirname, 'words.json');
const DAILY_WORD_LIMIT = 10;
const REVIEW_INTERVALS = [0, 1, 3, 7, 14, 30];
const LANGUAGES = ['english', 'japanese', 'french'];

app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

function readWords() {
  if (!fs.existsSync(DATA_FILE)) return [];
  const content = fs.readFileSync(DATA_FILE, 'utf-8');
  return content ? JSON.parse(content).map(normalizeWordReviewState) : [];
}

function saveWords(words) {
  fs.writeFileSync(DATA_FILE, JSON.stringify(words, null, 2), 'utf-8');
}

function isCreatedToday(word) {
  if (!word.createdAt) return false;

  const createdAt = new Date(word.createdAt);
  const today = new Date();

  return createdAt.getFullYear() === today.getFullYear()
    && createdAt.getMonth() === today.getMonth()
    && createdAt.getDate() === today.getDate();
}

function normalizeWordReviewState(word) {
  const createdAt = new Date(word.createdAt || Date.now());
  const daysSinceCreated = daysBetweenLocalDates(createdAt, new Date());
  const targetLanguage = LANGUAGES.includes(word.targetLanguage) ? word.targetLanguage : 'japanese';
  const fallbackStep = typeof word.reviewStep === 'number'
    ? word.reviewStep
    : getReviewStepForElapsedDays(daysSinceCreated);
  const fallbackReview = {
    reviewStep: fallbackStep,
    lastReviewedAt: word.lastReviewedAt || null,
    nextReviewAt: word.nextReviewAt || addDaysLocal(createdAt, REVIEW_INTERVALS[fallbackStep]).toISOString()
  };
  const review = word.review && typeof word.review.reviewStep === 'number'
    ? word.review
    : {
      ...fallbackReview,
      ...(word.review && word.review[targetLanguage] ? word.review[targetLanguage] : {})
    };

  return {
    ...word,
    targetLanguage,
    review
  };
}

function getReviewStepForElapsedDays(daysSinceCreated) {
  let step = 0;

  REVIEW_INTERVALS.forEach((interval, index) => {
    if (daysSinceCreated >= interval) {
      step = index;
    }
  });

  return step;
}

function daysBetweenLocalDates(startDate, endDate) {
  const start = new Date(startDate.getFullYear(), startDate.getMonth(), startDate.getDate());
  const end = new Date(endDate.getFullYear(), endDate.getMonth(), endDate.getDate());
  const millisecondsPerDay = 24 * 60 * 60 * 1000;

  return Math.floor((end - start) / millisecondsPerDay);
}

function addDaysLocal(date, days) {
  const result = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  result.setDate(result.getDate() + days);
  return result;
}

app.get('/api/words', (req, res) => {
  res.json(readWords());
});

app.post('/api/words', (req, res) => {
  const { chinese, english, japanese, french, targetLanguage } = req.body;

  if (!chinese || !english || !japanese || !french) {
    return res.status(400).json({ message: 'All four fields are required.' });
  }

  if (!LANGUAGES.includes(targetLanguage)) {
    return res.status(400).json({ message: 'Target language is required.' });
  }

  const words = readWords();

  if (words.filter(word => isCreatedToday(word) && word.targetLanguage === targetLanguage).length >= DAILY_WORD_LIMIT) {
    return res.status(429).json({ message: 'Daily word limit reached.' });
  }

  const newWord = {
    id: Date.now().toString(),
    chinese,
    english,
    japanese,
    french,
    targetLanguage,
    createdAt: new Date().toISOString(),
    review: createInitialReviewState()
  };

  words.push(newWord);
  saveWords(words);
  res.status(201).json(newWord);
});

app.put('/api/words/:id', (req, res) => {
  const { chinese, english, japanese, french } = req.body;

  if (!chinese || !english || !japanese || !french) {
    return res.status(400).json({ message: 'All four fields are required.' });
  }

  const words = readWords();
  const wordIndex = words.findIndex(word => word.id === req.params.id);

  if (wordIndex === -1) {
    return res.status(404).json({ message: 'Word not found.' });
  }

  words[wordIndex] = {
    ...words[wordIndex],
    chinese,
    english,
    japanese,
    french
  };

  saveWords(words);
  res.json(words[wordIndex]);
});

app.post('/api/words/:id/review', (req, res) => {
  const { result, targetLanguage } = req.body;

  if (result !== 'remember' && result !== 'forget') {
    return res.status(400).json({ message: 'Review result must be remember or forget.' });
  }

  if (!LANGUAGES.includes(targetLanguage)) {
    return res.status(400).json({ message: 'Target language is required.' });
  }

  const words = readWords();
  const wordIndex = words.findIndex(word => word.id === req.params.id);

  if (wordIndex === -1) {
    return res.status(404).json({ message: 'Word not found.' });
  }

  if (words[wordIndex].targetLanguage !== targetLanguage) {
    return res.status(400).json({ message: 'Target language does not match this word.' });
  }

  const currentReview = words[wordIndex].review;
  const currentStep = currentReview.reviewStep || 0;
  const nextStep = result === 'remember'
    ? Math.min(REVIEW_INTERVALS.length - 1, currentStep + 1)
    : Math.max(0, currentStep - 1);
  const nextReview = {
    reviewStep: nextStep,
    lastReviewedAt: new Date().toISOString(),
    nextReviewAt: addDaysLocal(new Date(), REVIEW_INTERVALS[nextStep]).toISOString()
  };

  words[wordIndex] = {
    ...words[wordIndex],
    review: nextReview
  };

  saveWords(words);
  res.json(words[wordIndex]);
});

function createInitialReviewState() {
  return {
    reviewStep: 0,
    lastReviewedAt: null,
    nextReviewAt: new Date().toISOString()
  };
}

app.delete('/api/words/:id', (req, res) => {
  const words = readWords();
  const wordIndex = words.findIndex(word => word.id === req.params.id);

  if (wordIndex === -1) {
    return res.status(404).json({ message: 'Word not found.' });
  }

  const deletedWord = words.splice(wordIndex, 1)[0];
  saveWords(words);
  res.json(deletedWord);
});

app.listen(PORT, () => {
  console.log(`Vocabulary card site running at http://localhost:${PORT}`);
});
