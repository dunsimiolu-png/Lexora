import type {
  Collection,
  MasteryStatus,
  PracticeKind,
  PracticeScenario,
  ReviewRating,
  StudyDay,
  VocabularyStats,
  VocabularyWord,
} from '../types/vocabulary';

/**
 * Sample dataset.
 *
 * This is the single source of truth for placeholder content while the UI is
 * being built. Every count shown in the interface is derived from these
 * arrays (see `getVocabularyStats` / `getStreakDays`) — nothing is hardcoded
 * in components. When Supabase is introduced, these constants are replaced by
 * a data-fetching layer with the same shapes.
 */

export const collections: Collection[] = [
  {
    id: 'executive-communication',
    name: 'Executive Communication',
    shortName: 'Executive Comm.',
    description: 'Precise, confident language for meetings, briefings and negotiation.',
  },
  {
    id: 'academic-synthesis',
    name: 'Academic Synthesis',
    shortName: 'Academic Synthesis',
    description: 'Formal vocabulary for essays, critique and research writing.',
  },
  {
    id: 'policy-diplomacy',
    name: 'Policy & Diplomacy',
    shortName: 'Policy & Diplomacy',
    description: 'Careful wording for public policy, statements and diplomacy.',
  },
];

export const sampleWords: VocabularyWord[] = [
  {
    id: 'perspicacious',
    term: 'perspicacious',
    phonetic: '/ˌpɜː.spɪˈkeɪ.ʃəs/',
    partOfSpeech: 'adjective',
    definition: 'Having a ready insight into and understanding of complex matters.',
    exampleSentence:
      'A perspicacious chair, she spotted the flaw in the budget proposal before anyone else did.',
    synonyms: ['discerning', 'perceptive', 'shrewd'],
    collocations: ['perspicacious judgement', 'perspicacious observer'],
    collectionId: 'executive-communication',
    mastery: 64,
    dueForReview: true,
    addedAt: '2026-12-14',
  },
  {
    id: 'equivocal',
    term: 'equivocal',
    phonetic: '/ɪˈkwɪv.ə.kəl/',
    partOfSpeech: 'adjective',
    definition: 'Open to more than one interpretation; deliberately ambiguous or noncommittal.',
    exampleSentence:
      "The central bank's quarterly statement remained notably equivocal regarding rate adjustments, preserving flexibility ahead of the Q1 inflation data.",
    synonyms: ['ambiguous', 'evasive', 'noncommittal'],
    collocations: ['equivocal stance', 'remain equivocal', 'equivocal findings'],
    confusingWith: {
      term: 'vague',
      note: 'Vague suggests a careless lack of clarity; equivocal implies calculated ambiguity.',
    },
    collectionId: 'policy-diplomacy',
    mastery: 78,
    dueForReview: true,
    addedAt: '2026-12-13',
  },
  {
    id: 'ostensibly',
    term: 'ostensibly',
    phonetic: '/ɒˈsten.sɪ.bli/',
    partOfSpeech: 'adverb',
    definition: 'Apparently or purportedly, though not necessarily so in reality.',
    exampleSentence:
      'The report was ostensibly independent, but its funding came from the industry it praised.',
    synonyms: ['apparently', 'purportedly', 'professedly'],
    collocations: ['ostensibly neutral', 'ostensibly independent'],
    collectionId: 'academic-synthesis',
    mastery: 92,
    dueForReview: false,
    addedAt: '2026-12-13',
  },
  {
    id: 'reconcile',
    term: 'reconcile',
    phonetic: '/ˈrek.ən.saɪl/',
    partOfSpeech: 'verb',
    definition: 'To make two apparently conflicting facts or positions compatible.',
    exampleSentence:
      'The minister tried to reconcile fiscal discipline with the demand for lower taxes.',
    synonyms: ['harmonise', 'resolve', 'square'],
    collocations: ['reconcile differences', 'reconcile the evidence'],
    collectionId: 'policy-diplomacy',
    mastery: 88,
    dueForReview: false,
    addedAt: '2026-12-12',
  },
  {
    id: 'laconic',
    term: 'laconic',
    phonetic: '/ləˈkɒn.ɪk/',
    partOfSpeech: 'adjective',
    definition: 'Using very few words; concise to the point of seeming understated.',
    exampleSentence: "His laconic reply — 'Noted.' — ended the discussion.",
    synonyms: ['terse', 'concise', 'curt'],
    collocations: ['laconic style', 'laconic response'],
    collectionId: 'executive-communication',
    mastery: 0,
    dueForReview: false,
    addedAt: '2026-12-11',
  },
  {
    id: 'meticulous',
    term: 'meticulous',
    phonetic: '/məˈtɪk.jə.ləs/',
    partOfSpeech: 'adjective',
    definition: 'Showing great attention to detail; thorough and scrupulously careful.',
    exampleSentence: 'Her meticulous notes saved the team weeks of duplicated work.',
    synonyms: ['thorough', 'scrupulous', 'painstaking'],
    collocations: ['meticulous planning', 'meticulous attention to detail'],
    collectionId: 'academic-synthesis',
    mastery: 95,
    dueForReview: false,
    addedAt: '2026-12-10',
  },
  {
    id: 'pragmatic',
    term: 'pragmatic',
    phonetic: '/præɡˈmæt.ɪk/',
    partOfSpeech: 'adjective',
    definition: 'Dealing with things sensibly and realistically rather than theoretically.',
    exampleSentence: 'A pragmatic compromise kept both partners in the deal.',
    synonyms: ['practical', 'realistic', 'sensible'],
    collocations: ['pragmatic approach', 'pragmatic solution'],
    confusingWith: {
      term: 'practical',
      note: 'Practical can mean handy or useful; pragmatic stresses sensible judgement in a real situation.',
    },
    collectionId: 'executive-communication',
    mastery: 84,
    dueForReview: false,
    addedAt: '2026-12-09',
  },
  {
    id: 'resolute',
    term: 'resolute',
    phonetic: '/ˈrez.ə.luːt/',
    partOfSpeech: 'adjective',
    definition: 'Admirably purposeful, determined, and unwavering in conviction.',
    exampleSentence: 'She remained resolute even as the committee voted against her.',
    synonyms: ['unwavering', 'steadfast', 'determined'],
    collocations: ['resolute stance', 'resolute defence'],
    collectionId: 'policy-diplomacy',
    mastery: 72,
    dueForReview: false,
    addedAt: '2026-12-08',
  },
  {
    id: 'eloquent',
    term: 'eloquent',
    phonetic: '/ˈel.ə.kwənt/',
    partOfSpeech: 'adjective',
    definition: 'Fluent, persuasive and articulate in speaking or formal writing.',
    exampleSentence: 'His eloquent resignation speech was quoted in newspapers for a week.',
    synonyms: ['articulate', 'fluent', 'expressive'],
    collocations: ['eloquent speaker', 'eloquent defence'],
    collectionId: 'executive-communication',
    mastery: 90,
    dueForReview: false,
    addedAt: '2026-12-06',
  },
  {
    id: 'advocate',
    term: 'advocate',
    phonetic: '/ˈæd.və.keɪt/',
    partOfSpeech: 'verb',
    definition: 'To publicly support or recommend a particular cause or policy.',
    exampleSentence: 'Several economists advocate a slower, steadier rise in interest rates.',
    synonyms: ['champion', 'endorse', 'recommend'],
    collocations: ['advocate reform', 'advocate for change'],
    collectionId: 'policy-diplomacy',
    mastery: 58,
    dueForReview: true,
    addedAt: '2026-12-05',
  },
  {
    id: 'ambivalent',
    term: 'ambivalent',
    phonetic: '/æmˈbɪv.əl.ənt/',
    partOfSpeech: 'adjective',
    definition: 'Having mixed or uncertain feelings about something or someone.',
    exampleSentence:
      'Voters felt ambivalent about the proposal, welcoming its aims but fearing its cost.',
    synonyms: ['uncertain', 'conflicted', 'undecided'],
    collocations: ['ambivalent attitude', 'remain ambivalent'],
    collectionId: 'policy-diplomacy',
    mastery: 45,
    dueForReview: false,
    addedAt: '2026-12-04',
  },
  {
    id: 'corroborate',
    term: 'corroborate',
    phonetic: '/kəˈrɒb.ə.reɪt/',
    partOfSpeech: 'verb',
    definition: 'To confirm or support a statement with additional evidence.',
    exampleSentence: "New satellite data corroborate the witnesses' account of the flood.",
    synonyms: ['confirm', 'substantiate', 'back up'],
    collocations: ['corroborate evidence', 'corroborate findings'],
    collectionId: 'academic-synthesis',
    mastery: 86,
    dueForReview: false,
    addedAt: '2026-12-03',
  },
  {
    id: 'diverge',
    term: 'diverge',
    phonetic: '/daɪˈvɜːdʒ/',
    partOfSpeech: 'verb',
    definition: 'To move apart, or to differ from a course, standard or opinion.',
    exampleSentence: "The committee's views diverge on almost every point of the budget.",
    synonyms: ['differ', 'depart', 'separate'],
    collocations: ['views diverge', 'diverge from the norm'],
    collectionId: 'academic-synthesis',
    mastery: 67,
    dueForReview: true,
    addedAt: '2026-12-02',
  },
  {
    id: 'nuance',
    term: 'nuance',
    phonetic: '/ˈnjuː.ɑːns/',
    partOfSpeech: 'noun',
    definition: 'A small, subtle difference in meaning, feeling or appearance.',
    exampleSentence: 'A good translator catches every nuance of tone in the original speech.',
    synonyms: ['subtlety', 'shade', 'distinction'],
    collocations: ['subtle nuance', 'appreciate the nuance'],
    collectionId: 'academic-synthesis',
    mastery: 0,
    dueForReview: false,
    addedAt: '2026-12-01',
  },
  {
    id: 'sustain',
    term: 'sustain',
    phonetic: '/səˈsteɪn/',
    partOfSpeech: 'verb',
    definition: 'To maintain or support something over a long period.',
    exampleSentence: 'Can the current growth rate sustain improvements in public services?',
    synonyms: ['maintain', 'support', 'uphold'],
    collocations: ['sustain growth', 'sustain momentum'],
    collectionId: 'executive-communication',
    mastery: 71,
    dueForReview: false,
    addedAt: '2026-11-30',
  },
  {
    id: 'tentative',
    term: 'tentative',
    phonetic: '/ˈten.tə.tɪv/',
    partOfSpeech: 'adjective',
    definition: 'Not certain or fixed; provisional.',
    exampleSentence: "We reached a tentative agreement, subject to the board's approval.",
    synonyms: ['provisional', 'hesitant', 'exploratory'],
    collocations: ['tentative agreement', 'tentative steps'],
    collectionId: 'executive-communication',
    mastery: 0,
    dueForReview: false,
    addedAt: '2026-11-29',
  },
];

/** The word featured on the Dashboard (Phase 2). */
export const featuredWordId = 'equivocal';

export const practiceScenarios: PracticeScenario[] = [
  {
    id: 'executive-briefing-hedging',
    kind: 'scenario-quiz',
    title: 'Executive Briefing: Hedging & Precision',
    description: 'Choose the most accurate phrasing when presenting uncertain projections.',
    estimatedMinutes: 6,
    collectionId: 'executive-communication',
  },
  {
    id: 'academic-critique-synthesis',
    kind: 'word-arrangement',
    title: 'Academic Critique & Synthesis',
    description: 'Construct formal counterarguments using concessive clauses.',
    estimatedMinutes: 4,
    collectionId: 'academic-synthesis',
  },
  {
    id: 'client-negotiation-diplomacy',
    kind: 'scenario-quiz',
    title: 'Client Negotiation & Diplomacy',
    description: 'Soften direct refusals while maintaining contractual clarity.',
    estimatedMinutes: 5,
    collectionId: 'executive-communication',
  },
];

export const practiceKindLabels: Record<PracticeKind, string> = {
  'scenario-quiz': 'Scenario Quiz',
  'word-arrangement': 'Word Arrangement',
  'fill-in-the-blank': 'Fill in the Blank',
  'sentence-building': 'Sentence Building',
};

/** The most recent day is last; the final entry is "today". */
export const weeklyActivity: StudyDay[] = [
  { day: 'Mon', minutes: 32, completed: true },
  { day: 'Tue', minutes: 48, completed: true },
  { day: 'Wed', minutes: 0, completed: false },
  { day: 'Thu', minutes: 40, completed: true },
  { day: 'Fri', minutes: 28, completed: true },
  { day: 'Sat', minutes: 18, completed: true },
  { day: 'Sun', minutes: 22, completed: true },
];

/** Mastery thresholds: 0 = new, 1–79 = learning, 80+ = mastered. */
export function getMasteryStatus(word: VocabularyWord): MasteryStatus {
  if (word.mastery >= 80) return 'mastered';
  if (word.mastery > 0) return 'learning';
  return 'new';
}

/** Mastery change per self-rating in a review session (Phase 5). */
export const reviewRatingDeltas: Record<ReviewRating, number> = {
  again: -15,
  good: 10,
  easy: 20,
};

/**
 * Apply a review self-rating to a word (pure — returns a new object).
 * Mastery is clamped to 0–100; reaching the mastered threshold (80+)
 * clears the due flag, while "again" always leaves the word due.
 */
export function applyReviewRating(word: VocabularyWord, rating: ReviewRating): VocabularyWord {
  const mastery = Math.min(100, Math.max(0, word.mastery + reviewRatingDeltas[rating]));
  return {
    ...word,
    mastery,
    dueForReview: mastery >= 80 ? false : word.dueForReview,
  };
}

export function getCollectionById(id: string): Collection | undefined {
  return collections.find((collection) => collection.id === id);
}

export function getFeaturedWord(words: VocabularyWord[]): VocabularyWord {
  const word = words.find((candidate) => candidate.id === featuredWordId);
  // `featuredWordId` refers to an entry in this same file, so this cannot
  // be undefined unless the sample data is edited inconsistently.
  if (!word) throw new Error(`Featured word "${featuredWordId}" not found in sample data`);
  return word;
}

/** Derive every headline count from the word list — never hardcode them. */
export function getVocabularyStats(words: VocabularyWord[]): VocabularyStats {
  let newCount = 0;
  let learningCount = 0;
  let masteredCount = 0;
  let dueCount = 0;
  let masteryTotal = 0;

  for (const word of words) {
    const status = getMasteryStatus(word);
    if (status === 'new') newCount += 1;
    else if (status === 'learning') learningCount += 1;
    else masteredCount += 1;

    if (word.dueForReview) dueCount += 1;
    masteryTotal += word.mastery;
  }

  return {
    totalWords: words.length,
    newCount,
    learningCount,
    masteredCount,
    dueCount,
    masteredRate: words.length === 0 ? 0 : masteredCount / words.length,
    averageMastery: words.length === 0 ? 0 : Math.round(masteryTotal / words.length),
  };
}

/** Consecutive completed days ending today (the last entry). */
export function getStreakDays(days: StudyDay[]): number {
  let streak = 0;
  for (let i = days.length - 1; i >= 0; i -= 1) {
    if (!days[i].completed) break;
    streak += 1;
  }
  return streak;
}
