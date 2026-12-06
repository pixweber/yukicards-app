// Response shapes of the Symfony API (../yuki-cards/src/Controller). Keep in sync with the PHP serializers.

export type User = {
    id: number;
    email: string;
    displayName: string;
    roles: string[];
    isImpersonating: boolean;
    /** False for accounts created with Google, Facebook or Apple: they confirm deletion with their email. Missing in sessions saved before M8. */
    hasPassword?: boolean;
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

export type DeckSort = 'popular' | 'trending' | 'last_practiced';

/** A deck as listed by GET /api/public/decks and GET /api/decks (DeckRepository / DeckApiController). */
export type DeckSummary = {
    id: number;
    title: string;
    description: string | null;
    sourceLanguage: string;
    targetLanguage: string;
    category: string | null;
    isPublic: boolean;
    imageOnlyPractice: boolean;
    coverUrl: string | null;
    isOwner: boolean;
    ownerName: string;
    cardCount: number;
    attemptCount: number;
    practitionerCount: number;
    practitionerInitials: string[];
    accuracy: number | null;
    lastPracticeAt: string | null;
    averageElapsedSeconds: number;
    practiceModeCounts?: { all: number; review: number; slow: number };
    updatedAt: string;
};

export type DeckFilters = { sort: DeckSort; category: string; q: string; from: string; to: string };

export type PracticeMode = 'all' | 'review' | 'slow';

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

/** POST /api/practice/cards/{id}/check. `points` is null for guests (nothing is saved). */
export type CheckResult = {
    passed: boolean;
    typingPassed: boolean;
    speakingPassed: boolean;
    correctAnswer: string;
    points: number | null;
};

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
};

/** GET /api/decks/{id}: the owner's deck with its cards (DeckApiController::serializeDeck). */
export type ManagedDeck = {
    id: number;
    title: string;
    description: string | null;
    sourceLanguage: string;
    targetLanguage: string;
    category: string | null;
    isPublic: boolean;
    imageOnlyPractice: boolean;
    coverUrl: string | null;
    isOwner: boolean;
    ownerName: string;
    cardCount: number;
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
