// Response shapes of the Symfony API (../yuki-cards/src/Controller). Keep in sync with the PHP serializers.

export type User = {
    id: number;
    email: string;
    displayName: string;
    roles: string[];
    isImpersonating: boolean;
    /** False for accounts created with Google, Facebook or Apple: they confirm deletion with their email. Missing in sessions saved before M8. */
    hasPassword?: boolean;
    /** The language pairs the learner studies (GET /api/me; absent in token responses and older sessions). */
    learning?: LearningState | null;
};

/** A language pair the learner studies (LearningLanguages::describe). Guest pairs use a "guest:from:to" id. */
export type LearningPair = { id: number | string; from: string; to: string; level: DeckLevel | null; active: boolean };

export type LearningState = {
    languages: LearningPair[];
    /** Never asked which language to learn (and no pair yet): show the one-time question. */
    onboardingNeeded: boolean;
    /** The most practised pair, pre-filled in that question for learners from before languages existed. */
    suggestion: { from: string; to: string } | null;
};

/** POST /api/mobile/login and /api/mobile/refresh (MobileAuthController). */
export type TokenResponse = {
    tokenType: 'Bearer';
    accessToken: string;
    accessTokenExpiresAt: string;
    refreshToken: string;
    refreshTokenExpiresAt: string;
    user: User;
};

/** GET /api/categories (PublicDeckApiController). */
export type Category = {
    value: string;
    names: Record<string, string>;
    imageUrl: string | null;
    publicDeckCount?: number;
};

export type DeckSort = 'popular' | 'trending' | 'last_practiced' | 'updated';

export type DeckLevel = 'beginner' | 'intermediate' | 'advanced';

/** A deck as listed by GET /api/public/decks and GET /api/decks (DeckRepository / DeckApiController). */
export type DeckSummary = {
    id: number;
    title: string;
    description: string | null;
    sourceLanguage: string;
    targetLanguage: string;
    category: string | null;
    level?: DeckLevel | null;
    /** A1…C2; sets its own band in `level`. */
    cefrLevel?: string | null;
    isPublic: boolean;
    imageOnlyPractice: boolean;
    coverUrl: string | null;
    isOwner: boolean;
    ownerName: string;
    cardCount: number;
    /** Some cards were written by AI and nobody has checked them yet. */
    isBeta?: boolean;
    attemptCount: number;
    practitionerCount: number;
    practitionerInitials: string[];
    accuracy: number | null;
    lastPracticeAt: string | null;
    averageElapsedSeconds: number;
    practiceModeCounts?: { all: number; review: number; slow: number; due?: number };
    updatedAt: string;
};

export type DeckFilters = { sort: DeckSort; category: string; q: string; from: string; to: string; level?: string };

/** GET /api/public/decks?page= (PublicDeckApiController::paginate). */
export type Pagination = { page: number; perPage: number; total: number; totalPages: number };

export type PracticeMode = 'all' | 'due' | 'review' | 'slow';

/** One saved answer in a practice report (PracticeReportRepository::forUser). */
export type ReportAttempt = {
    id: number;
    deckTitle: string;
    prompt: string | null;
    expectedAnswer: string;
    typedAnswer: string;
    spokenAnswer: string;
    /** URL of the learner's recording, when one was uploaded. */
    audio: string | null;
    sourceLanguage: string;
    targetLanguage: string;
    typingPassed: boolean;
    speakingPassed: boolean;
    passed: boolean;
    elapsedSeconds: number;
    createdAt: string;
};

/** GET /api/practice/decks/{id}/report?page=N */
export type PracticeReport = {
    summary: {
        total: number;
        correct: number;
        incorrect: number;
        typingPassed: number;
        speakingPassed: number;
        averageElapsedSeconds: number;
        totalElapsedSeconds: number;
        accuracy: number;
    };
    recentAttempts: ReportAttempt[];
    recentAttemptsPagination: { page: number; perPage: number; total: number; totalPages: number };
};

/** GET /api/practice/decks/{id}?mode= (PracticeApiController::deck). */
export type PracticeDeck = {
    deck: {
        id: number;
        title: string;
        description: string | null;
        isPublic: boolean;
        ownerName: string;
        sourceLanguage: string;
        targetLanguage: string;
        imageOnlyPractice: boolean;
        sourceTtsSupported: boolean;
        targetTtsSupported: boolean;
    };
    cards: { id: number; prompt: string | null; imageUrl: string | null }[];
};

export type Streak = { current: number; best: number; practicedToday: boolean };

/** exact, accent (passed, but the accents were missing), almost (a spelling slip) or wrong. */
export type TypingVerdict = 'exact' | 'accent' | 'almost' | 'wrong';

/** POST /api/practice/cards/{id}/check. `points`, `nextReviewInDays` and `streak` are null for guests (nothing is saved). */
export type CheckResult = {
    passed: boolean;
    /** "I don't know": the learner gave up on the card. */
    skipped?: boolean;
    typingPassed: boolean;
    speakingPassed: boolean;
    typingVerdict?: TypingVerdict;
    /** The recogniser's guess the server matched (it may pick an alternative). */
    spokenAnswer?: string;
    correctAnswer: string;
    /** The accepted answer closest to what was typed, for accent and spelling hints. */
    closestAnswer?: string | null;
    points: number | null;
    nextReviewInDays?: number | null;
    streak?: Streak | null;
};

/** GET /api/practice/today (PracticeApiController::today). */
export type TodayWork = {
    dueCount: number;
    decks: { deckId: number; title: string; dueCount: number }[];
    streak: Streak;
    reminders: boolean;
};

export type CoverageBand = { from: number; to: number; known: number; total: number };

/** GET /api/practice/coverage (SpeechCoverage::score). */
export type Coverage =
    | { available: false }
    | {
          available: true;
          language: string;
          coverage: number;
          knownWords: number;
          listedWords: number;
          bands: CoverageBand[];
          nextBand: CoverageBand | null;
          credit: string;
      };

export type CardStatus = 'new' | 'due' | 'learning' | 'mastered';

/** GET /api/practice/decks/{id}/cards: the learner's progress per card, without answers. */
export type CardProgress = { id: number; prompt: string | null; status: CardStatus; dueOn: string | null };

/** GET /api/decks/{id}/siblings: the same topic in the family's other language pairs. */
export type SiblingDeck = { id: number; title: string; sourceLanguage: string; targetLanguage: string };

/** GET /api/reminders/settings (ReminderApiController::describe). */
export type ReminderSettings = {
    email: boolean;
    pushPublicKey: string | null;
    pushDevices: boolean;
    hour: number | null;
    learnedHour: number | null;
    recommendedHour: number;
    effectiveHour: number;
    allowedHours: number[];
    /** Native push (Expo) is configured on the server. */
    mobilePushAvailable?: boolean;
    /** Leaderboard news ("someone took your place", Monday recap); CompetitionNudges on the server. */
    competition?: boolean;
};

/** GET /api/notifications (Notifications::listFor). */
export type AppNotification = {
    id: number;
    type: string;
    day: string | null;
    /** reminder: dueCount, streakDays, since, decks (with dueCount). overtaken / weekly_recap: decks (with rivals); weekly_recap also rank and winner. */
    data: {
        dueCount?: number;
        streakDays?: number;
        since?: string | null;
        decks?: NotificationDeck[];
        rank?: number | null;
        points?: number;
        winner?: { displayName: string; points: number } | null;
    };
    createdAt: string;
    read: boolean;
    done: boolean;
};

/** A deck in a notification: due cards (reminder) or the learner who took the place (overtaken, weekly_recap). */
export type NotificationDeck = {
    deckId: number;
    title: string;
    dueCount?: number;
    rival?: string;
    rivalCount?: number;
    rivalScore?: number;
    userScore?: number;
};

/**
 * POST /api/practice/sessions/{id}/finish (DeckScores::finish): the run's points became the deck score.
 * rank/total count the deck's ranked learners; ahead is the next one up.
 */
export type DeckSessionResult = {
    score: number;
    previousScore: number | null;
    cardCount: number;
    passed: number;
    ranked: boolean;
    rank: number;
    total: number;
    ahead: { displayName: string; score: number } | null;
};

/** GET /api/practice/decks/{id}/ranking (DeckScores::ranking). */
export type DeckRankingEntry = { rank: number; displayName: string; score: number; cardCount: number; achievedAt: string; isMe: boolean };
export type DeckRanking = {
    entries: DeckRankingEntry[];
    me: {
        score: number;
        cardCount: number;
        ranked: boolean;
        rank: number;
        total: number;
        ahead: { displayName: string; score: number } | null;
    } | null;
};

export type NotificationList = { unread: number; items: AppNotification[] };

/** GET /api/leaderboard (Leaderboard::view). */
export type LeaderboardBoard = 'points' | 'accuracy' | 'streak';
export type LeaderboardPeriod = 'week' | 'month' | 'all';

export type LeaderboardEntry = {
    rank: number;
    displayName: string;
    points: number;
    attempts: number;
    correct: number;
    accuracy: number | null;
    streak: number;
    /** Places gained since yesterday (points board); null without a previous rank. */
    movement: number | null;
    isNew: boolean;
    /** Up to two language codes the learner practised. */
    languages: string[];
    isMe: boolean;
};

export type LeaderboardStanding = {
    displayName: string;
    visible: boolean;
    /** Administrators are never ranked. */
    excluded: boolean;
    rank: number | null;
    points: number;
    attempts: number;
    correct: number;
    accuracy: number | null;
    streak: number;
    attemptsToQualify: number;
    next: { displayName: string; points: number } | null;
    pointsToTop: number | null;
};

export type Leaderboard = {
    board: LeaderboardBoard;
    period: LeaderboardPeriod;
    language: string | null;
    periodStart: string | null;
    resetsAt: string | null;
    generatedAt: string;
    refreshSeconds: number;
    rules: {
        accuracyMinAttempts: number;
        streakDailyAttempts: number;
        correct: number;
        oneSkill: number;
        effort: number;
        fastBonus: number;
        quickBonus: number;
    };
    languages: string[];
    movementAvailable: boolean;
    entries: LeaderboardEntry[];
    hallOfFame: { weekStart: string; winners: { rank: number; displayName: string; points: number }[] }[];
    /** The signed-in learner's standing; null for guests. */
    me: LeaderboardStanding | null;
};

/** A card as the owner edits it (DeckApiController::serializeCard). */
export type ManagedCard = {
    id: number;
    prompt: string;
    imageUrl: string | null;
    answer: string;
    acceptedAnswers: string[];
    spokenAcceptedAnswers: string[];
    position: number;
    /** Written by AI and not checked yet; saving the card from the editor counts as checking it. */
    machineTranslated?: boolean;
};

/** GET /api/decks/{id}: the owner's deck with its cards (DeckApiController::serializeDeck). */
export type ManagedDeck = {
    id: number;
    title: string;
    description: string | null;
    sourceLanguage: string;
    targetLanguage: string;
    category: string | null;
    level?: DeckLevel | null;
    cefrLevel?: string | null;
    isPublic: boolean;
    imageOnlyPractice: boolean;
    coverUrl: string | null;
    isOwner: boolean;
    ownerName: string;
    cardCount: number;
    /** AI-written cards nobody has checked yet; the deck shows as "Beta" while there are any. */
    reviewPendingCount?: number;
    updatedAt: string;
    cards: ManagedCard[];
};

/** The deck settings form (DeckEditor.vue blankDeck / formFor). */
export type DeckSettings = {
    title: string;
    description: string;
    sourceLanguage: string;
    targetLanguage: string;
    category: string | null;
    level: DeckLevel | null;
    cefrLevel: string | null;
    isPublic: boolean;
    imageOnlyPractice: boolean;
};

/** The card form; alternative answers are typed comma-separated, as on the web. */
export type CardForm = { prompt: string; answer: string; acceptedAnswers: string; spokenAcceptedAnswers: string };

/** GET /api/decks/{id}/cover/generator (CoverGenerator::status). */
export type CoverGeneratorStatus = {
    enabled: boolean;
    configured: boolean;
    limit: number;
    remaining: number;
    unlimited: boolean;
    defaultSubject: string;
    suggested: boolean;
    canSuggest: boolean;
    background: string;
    backgrounds: string[];
    format: string;
    formats: { key: string; width: number; height: number }[];
    position: string;
    positions: string[];
};

export type CoverDraft = { draftId: string; previewUrl: string; remaining: number };

/** A deck of the edited deck's family (DeckFamilyApiController::describe, DeckFamilies::summary). */
export type FamilyDeck = {
    id: number;
    title: string;
    sourceLanguage: string;
    targetLanguage: string;
    isPublic: boolean;
    isOriginal: boolean;
    ownerName: string;
    cardCount: number;
};

export type FamilyMember = FamilyDeck & {
    isCurrent: boolean;
    canEdit: boolean;
    reviewPendingCount: number;
    /** An AI language version being written (admin feature); shown, never started from the app. */
    translation: { status: 'pending' | 'running' | 'done' | 'failed'; doneCards: number; totalCards: number; error: string | null } | null;
};
