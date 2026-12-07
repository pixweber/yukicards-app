import { useQuery, useQueryClient } from '@tanstack/react-query';
import * as Haptics from 'expo-haptics';
import { Image } from 'expo-image';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { type ReactNode, useEffect, useRef, useState } from 'react';
import {
    ActivityIndicator,
    KeyboardAvoidingView,
    Modal,
    Platform,
    Pressable,
    ScrollView,
    StyleSheet,
    Text,
    TextInput,
    type TextInputInstance,
    View,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import {
    ArrowRightIcon,
    CheckIcon,
    ClockIcon,
    ExclamationTriangleIcon,
    MagnifyingGlassPlusIcon,
    MicrophoneIcon,
    QuestionMarkCircleIcon,
    SpeakerWaveIcon,
    StopIcon,
    TrophyIcon,
    XMarkIcon,
} from 'react-native-heroicons/outline';

import { errorMessage } from '@/api/errors';
import { apiImageSource } from '@/api/images';
import { checkAnswer, fetchPracticeDeck, finishDeckSession, skipCard, startDeckSession } from '@/api/practice';
import type { CheckResult, DeckSessionResult, PracticeDeck, PracticeMode, Streak } from '@/api/types';
import { useAuth } from '@/auth/AuthProvider';
import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { FormAlert } from '@/components/FormAlert';
import { ShareButton } from '@/components/ShareButton';
import { PushPrompt } from '@/features/notifications/PushPrompt';
import { deckRankingKey } from '@/features/deck/DeckRanking';
import { SessionComplete } from '@/features/practice/SessionComplete';
import {
    answerBannerKey,
    emptySessionKey,
    formatTimer,
    nextReviewMessage,
    padCount,
    shuffle,
    splitAroundAnswer,
} from '@/features/practice/session';
import { useAnswerLock } from '@/features/practice/useAnswerLock';
import { useCardTimer } from '@/features/practice/useCardTimer';
import { useSpeaker } from '@/features/practice/useSpeaker';
import { useSpeech } from '@/features/practice/useSpeech';
import { useI18n } from '@/i18n/I18nProvider';
import { colors, fonts, fontSize, maxFontScale, minTouchTarget, shadow } from '@/theme/tokens';
import { languageDisplayName, languageFor } from '@/utils/languages';
import { deviceTimezone } from '@/utils/timezone';

type Card = PracticeDeck['cards'][number];
const modes: PracticeMode[] = ['all', 'due', 'review', 'slow'];

// PracticeSession.vue: type the answer AND say it aloud in the target language, then the server checks both.
// Guests practise public decks without saving anything (points stay null).
export default function PracticeScreen() {
    const params = useLocalSearchParams<{ id: string; mode?: string }>();
    const deckId = Number(params.id);
    const mode: PracticeMode = modes.includes(params.mode as PracticeMode) ? (params.mode as PracticeMode) : 'all';
    const { t } = useI18n();
    const { user } = useAuth();
    const guest = !user;
    const practice = useQuery({
        queryKey: ['practiceDeck', deckId, mode, guest],
        queryFn: () => fetchPracticeDeck(deckId, mode),
        // A session works on one snapshot of the deck; refetching mid-session would reshuffle it.
        staleTime: Infinity,
        gcTime: 0,
    });

    if (practice.isPending) {
        return (
            <View style={styles.loading}>
                <ActivityIndicator color={colors.primary} />
                <AppText variant="muted">{t('loading')}</AppText>
            </View>
        );
    }
    const back = () => (router.canGoBack() ? router.back() : router.replace('/explore'));
    if (practice.isError || !practice.data.cards.length) {
        const message = practice.isError
            ? guest
                ? t('sharedDeckUnavailable')
                : errorMessage(t, practice.error)
            : t(emptySessionKey(mode, practice.data.deck.imageOnlyPractice));
        return (
            <View style={styles.errorPage}>
                <FormAlert tone="error" message={message} />
                <Button title={guest ? t('discoverYukiCards') : t('backToDeck')} onPress={back} />
            </View>
        );
    }
    return <Session key={`${deckId}-${mode}`} data={practice.data} guest={guest} mode={mode} />;
}

function Session({ data, guest, mode }: { data: PracticeDeck; guest: boolean; mode: PracticeMode }) {
    const { t, locale, languageName } = useI18n();
    const queryClient = useQueryClient();
    const { deck } = data;
    const [cards, setCards] = useState<Card[]>(() => shuffle(data.cards));
    const [index, setIndex] = useState(0);
    const [typed, setTyped] = useState('');
    const [result, setResult] = useState<CheckResult | null>(null);
    const [error, setError] = useState('');
    const [busy, setBusy] = useState(false);
    const [stats, setStats] = useState({ correct: 0, incorrect: 0 });
    const [completed, setCompleted] = useState(false);
    const [sessionSeconds, setSessionSeconds] = useState(0);
    const [imageOpen, setImageOpen] = useState(false);
    const [streak, setStreak] = useState<Streak | null>(null);
    const answerLock = useAnswerLock();
    const insets = useSafeAreaInsets();
    // Bumped by "Practice again", so the timer and the prompt restart even on the same card index.
    const [round, setRound] = useState(0);
    const sessionStartedAt = useRef(0);
    const typedInput = useRef<TextInputInstance>(null);
    const speech = useSpeech();
    const speaker = useSpeaker();

    const card = cards[index];
    const isLastCard = index + 1 === cards.length;
    const promptTts = !deck.imageOnlyPractice && deck.sourceTtsSupported;
    const submitted = result !== null;
    const speechError = speech.error ? t(speech.error.key, speech.error.params) : '';
    // After the check, show what the server matched (it may have picked another of the recogniser's guesses).
    const heard = result?.spokenAnswer || speech.transcript;
    const bannerKey = result ? answerBannerKey(result, guest) : null;
    const nextReview = result ? nextReviewMessage(result.nextReviewInDays) : null;

    const cardKey = `${round}:${index}`;
    // The clock runs while the learner answers; it freezes once the answer is checked (and on the summary).
    const { elapsed, secondsNow } = useCardTimer(cardKey, !completed && !submitted && !busy);

    useEffect(() => {
        sessionStartedAt.current = Date.now();
    }, [round]);

    // A signed-in learner's full run (mode "all") is a server session: once every card is answered, its points
    // become their deck score (DeckScores). "Practice again" (a new round) starts another one.
    const fullRun = !guest && mode === 'all';
    const deckSession = useRef<Promise<number | null>>(Promise.resolve(null));
    const [deckScore, setDeckScore] = useState<DeckSessionResult | null>(null);
    useEffect(() => {
        deckSession.current = fullRun ? startDeckSession(deck.id).catch(() => null) : Promise.resolve(null);
    }, [round, fullRun, deck.id]);

    async function finishRun() {
        const sessionId = await deckSession.current;
        if (!sessionId) return;
        try {
            setDeckScore(await finishDeckSession(sessionId));
            void queryClient.invalidateQueries({ queryKey: deckRankingKey(deck.id) });
        } catch {
            // An answer that failed to save leaves the run incomplete: the deck score stays as it was.
        }
    }

    // Each new card: read the prompt aloud when the source language has a voice.
    const { speak } = speaker;
    const prompt = card?.prompt;
    useEffect(() => {
        if (!completed && promptTts && prompt) void speak(prompt, deck.sourceLanguage, 'prompt');
    }, [cardKey, completed, promptTts, prompt, speak, deck.sourceLanguage]);

    function resetAnswer() {
        answerLock.release();
        setTyped('');
        setResult(null);
        setError('');
        speech.reset();
    }

    async function enableMic() {
        // Allowed from the system dialog: start listening at once, so one tap is enough.
        if (await speech.enableMic()) await listen();
    }

    async function listen() {
        if (busy || submitted) return;
        // Recognition and playback share the audio session: stop the prompt first (web: stopSpeaking()).
        speaker.stop();
        setError('');
        await speech.start(deck.targetLanguage);
    }

    // "I don't know" (skip) gives up on the card: it is saved as a miss and the answer is shown.
    async function check(skip = false) {
        if (busy || submitted) return;
        if (!skip && (speech.listening || !typed.trim() || !speech.transcript.trim())) return;
        if (skip) speech.cancel();
        const elapsedSeconds = secondsNow();
        const timezone = deviceTimezone();
        setBusy(true);
        setError('');
        try {
            const sessionId = await deckSession.current;
            const answer = skip
                ? await skipCard(card.id, elapsedSeconds, timezone, sessionId)
                : await checkAnswer(card.id, {
                      typedAnswer: typed,
                      spokenAnswer: speech.transcript,
                      spokenAlternatives: speech.alternatives,
                      elapsedSeconds,
                      timezone,
                      recordingUri: speech.recordingUri,
                      sessionId,
                  });
            setResult(answer);
            if (answer.streak) setStreak(answer.streak);
            setStats((current) =>
                answer.passed ? { ...current, correct: current.correct + 1 } : { ...current, incorrect: current.incorrect + 1 },
            );
            void Haptics.notificationAsync(
                answer.passed ? Haptics.NotificationFeedbackType.Success : Haptics.NotificationFeedbackType.Error,
            );
            if (deck.targetTtsSupported && answer.correctAnswer) {
                // "Next card" waits while the answer is spoken (useAnswerLock).
                answerLock.start(answer.correctAnswer);
                void speaker.speak(answer.correctAnswer, deck.targetLanguage, 'answer', {
                    onPlaying: answerLock.followAudio,
                    onEnd: answerLock.release,
                });
            }
            // The web emits report-updated: lists, counts and reports change after each saved answer.
            if (!guest) {
                void queryClient.invalidateQueries({ queryKey: ['myDecks'] });
                void queryClient.invalidateQueries({ queryKey: ['myDeck'] });
                void queryClient.invalidateQueries({ queryKey: ['deckReport'] });
                void queryClient.invalidateQueries({ queryKey: ['leaderboard'] });
                void queryClient.invalidateQueries({ queryKey: ['today'] });
                void queryClient.invalidateQueries({ queryKey: ['coverage'] });
                void queryClient.invalidateQueries({ queryKey: ['deckCards'] });
                void queryClient.invalidateQueries({ queryKey: ['notifications'] });
            }
        } catch (caught) {
            setError(errorMessage(t, caught));
        } finally {
            setBusy(false);
        }
    }

    function next() {
        if (answerLock.locked) return;
        speaker.stop();
        if (isLastCard) {
            setSessionSeconds(Math.max(0, Math.round((Date.now() - sessionStartedAt.current) / 1000)));
            setCompleted(true);
            void finishRun();
            return;
        }
        resetAnswer();
        setIndex((value) => value + 1);
        setTimeout(() => typedInput.current?.focus(), 50);
    }

    function restart() {
        resetAnswer();
        setCards((current) => shuffle(current));
        setIndex(0);
        setStats({ correct: 0, incorrect: 0 });
        setRound((value) => value + 1);
        setDeckScore(null);
        setCompleted(false);
    }

    if (completed) {
        return (
            <>
                <Stack.Screen options={{ title: '' }} />
                <SessionComplete
                    deckTitle={deck.title}
                    shareDeck={deck.isPublic ? { id: deck.id, title: deck.title } : null}
                    sourceFlag={languageFor(deck.sourceLanguage).flag}
                    targetFlag={languageFor(deck.targetLanguage).flag}
                    correct={stats.correct}
                    incorrect={stats.incorrect}
                    total={cards.length}
                    seconds={sessionSeconds}
                    streak={streak}
                    guest={guest}
                    deckScore={deckScore}
                    afterActions={guest ? null : <PushPrompt />}
                    onPracticeAgain={restart}
                    onChooseAnother={() => router.navigate(guest ? '/explore' : '/decks')}
                    onCreateAccount={() => router.push({ pathname: '/auth', params: { mode: 'register' } })}
                />
            </>
        );
    }

    return (
        <KeyboardAvoidingView style={styles.screen} behavior={Platform.OS === 'ios' ? 'padding' : undefined} keyboardVerticalOffset={90}>
            <Stack.Screen
                options={{
                    title: guest ? t('discoverYukiCards') : t('deckDetails'),
                    // .practice-header-share: public decks can be shared from the session.
                    headerRight: deck.isPublic ? () => <ShareButton deck={deck} variant="icon" testID="practice-share" /> : undefined,
                }}
            />
            <ScrollView contentContainerStyle={styles.page} keyboardShouldPersistTaps="handled">
                <View style={styles.header}>
                    <View style={styles.languages} testID="practice-languages">
                        <AppText style={styles.languageText}>
                            {languageFor(deck.sourceLanguage).flag} {languageDisplayName(deck.sourceLanguage, locale)}
                        </AppText>
                        <ArrowRightIcon color={colors.primaryDark} size={14} />
                        <AppText style={styles.languageText}>
                            {languageFor(deck.targetLanguage).flag} {languageDisplayName(deck.targetLanguage, locale)}
                        </AppText>
                    </View>
                    <AppText style={styles.deckTitle} accessibilityRole="header" numberOfLines={2}>
                        {deck.title}
                    </AppText>
                </View>

                <View>
                    <View
                        style={styles.track}
                        accessibilityRole="progressbar"
                        accessibilityValue={{ min: 0, max: cards.length, now: index + 1 }}>
                        <View style={[styles.trackValue, { width: `${((index + 1) / cards.length) * 100}%` }]} />
                    </View>
                    <View style={styles.progressMeta}>
                        <View style={styles.timer} accessible accessibilityLabel={`${t('elapsedTime')} ${formatTimer(elapsed)}`}>
                            <ClockIcon color={colors.primary} size={17} />
                            <Text maxFontSizeMultiplier={maxFontScale} style={styles.timerText}>
                                {formatTimer(elapsed)}
                            </Text>
                        </View>
                        <Text maxFontSizeMultiplier={maxFontScale} style={styles.counter} testID="practice-counter">
                            {padCount(index + 1)}{' '}
                            <Text maxFontSizeMultiplier={maxFontScale} style={styles.counterTotal}>
                                / {padCount(cards.length)}
                            </Text>
                        </Text>
                    </View>
                </View>

                <View style={styles.card}>
                    <View style={styles.prompt}>
                        <View style={styles.promptHeading}>
                            <AppText variant="small">{t('translateTo', { language: languageName(deck.targetLanguage) })}</AppText>
                            {promptTts ? (
                                <Pressable
                                    style={styles.promptAudio}
                                    accessibilityRole="button"
                                    accessibilityLabel={t('listenPrompt')}
                                    accessibilityState={{ busy: speaker.loadingKey === 'prompt' }}
                                    hitSlop={8}
                                    onPress={() => card.prompt && void speaker.speak(card.prompt, deck.sourceLanguage, 'prompt')}
                                    testID="prompt-audio">
                                    {speaker.loadingKey === 'prompt' ? (
                                        <ActivityIndicator size="small" color={colors.success} />
                                    ) : (
                                        <SpeakerWaveIcon color={colors.success} size={16} />
                                    )}
                                </Pressable>
                            ) : null}
                        </View>
                        {card.imageUrl ? (
                            <Pressable
                                style={styles.imageTrigger}
                                accessibilityRole="imagebutton"
                                accessibilityLabel={t('enlargeCardImage')}
                                onPress={() => setImageOpen(true)}>
                                <Image
                                    source={apiImageSource(card.imageUrl)}
                                    style={styles.image}
                                    contentFit="contain"
                                    accessibilityLabel={t('cardImage')}
                                />
                                <View style={styles.zoom}>
                                    <MagnifyingGlassPlusIcon color={colors.ink} size={16} />
                                </View>
                            </Pressable>
                        ) : null}
                        {!deck.imageOnlyPractice ? (
                            <Text maxFontSizeMultiplier={maxFontScale} style={styles.promptText} testID="practice-prompt">
                                {card.prompt}
                            </Text>
                        ) : null}
                    </View>

                    <View style={styles.answers}>
                        <View style={styles.answer}>
                            <AnswerLabel number={1} text={t('typeAnswer')} />
                            <View>
                                <TextInput
                                    maxFontSizeMultiplier={maxFontScale}
                                    ref={typedInput}
                                    value={typed}
                                    onChangeText={setTyped}
                                    editable={!submitted}
                                    placeholder={t('typePlaceholder')}
                                    placeholderTextColor={colors.muted}
                                    autoCapitalize="none"
                                    autoCorrect={false}
                                    autoComplete="off"
                                    returnKeyType="done"
                                    onSubmitEditing={() => (submitted ? next() : void check())}
                                    accessibilityLabel={t('typeAnswer')}
                                    style={[styles.input, submitted && styles.withResult, submitted && styles.inputDone]}
                                    testID="practice-typed"
                                />
                                {submitted ? (
                                    <ResultMark good={result.typingPassed} label={t(result.typingPassed ? 'matched' : 'incorrect')} />
                                ) : null}
                            </View>
                        </View>

                        <View style={styles.answer}>
                            <AnswerLabel number={2} text={t('sayAloud')}>
                                {speech.micBlocked && !submitted ? (
                                    <Pressable
                                        style={({ pressed }) => [styles.enableMic, pressed && styles.enableMicPressed]}
                                        accessibilityRole="button"
                                        hitSlop={{ top: 12, bottom: 12, left: 8, right: 8 }}
                                        onPress={() => void enableMic()}
                                        testID="practice-enable-mic">
                                        <ExclamationTriangleIcon color={colors.warning} size={18} />
                                        <AppText style={styles.enableMicText}>{t('enableMic')}</AppText>
                                    </Pressable>
                                ) : null}
                            </AnswerLabel>
                            <View>
                                <Pressable
                                    style={[styles.speech, speech.listening && styles.speechListening, submitted && styles.withResult]}
                                    disabled={!speech.available || busy || submitted}
                                    accessibilityRole="button"
                                    accessibilityState={{ disabled: !speech.available || busy || submitted, busy: speech.listening }}
                                    onPress={() => void listen()}
                                    testID="practice-speak">
                                    <View style={styles.speechIcon}>
                                        {speech.listening ? (
                                            <StopIcon color={colors.primaryDark} size={16} />
                                        ) : (
                                            <MicrophoneIcon color={colors.primaryDark} size={16} />
                                        )}
                                    </View>
                                    <AppText style={[styles.speechText, heard && !speech.listening && styles.speechHeard]}>
                                        {speech.listening ? t('listening') : heard || t('tapToSpeak')}
                                    </AppText>
                                </Pressable>
                                {submitted ? (
                                    <ResultMark
                                        good={result.speakingPassed}
                                        label={t(result.speakingPassed ? 'pronunciationMatched' : 'incorrect')}
                                    />
                                ) : null}
                            </View>
                            {!speech.available ? <AppText variant="small">{t('speechUnavailable')}</AppText> : null}
                        </View>
                    </View>

                    {error || speechError ? <FormAlert tone="error" message={error || speechError} /> : null}

                    <View style={styles.footer}>
                        {submitted && result.passed && result.typingVerdict === 'accent' ? (
                            <View style={[styles.banner, styles.bannerAccent]} testID="accent-reminder">
                                <AppText style={styles.bannerAccentText}>
                                    {t('accentReminder', { answer: result.closestAnswer || result.correctAnswer })}
                                </AppText>
                            </View>
                        ) : null}
                        {submitted && !result.passed && result.typingVerdict === 'almost' ? (
                            <View style={[styles.banner, styles.bannerAccent]} testID="almost-hint">
                                <AppText style={styles.bannerAccentText}>
                                    {t('almostSpelling', { answer: result.closestAnswer || result.correctAnswer })}
                                </AppText>
                            </View>
                        ) : null}
                        {submitted && bannerKey ? (
                            <AnswerBanner
                                passed={result.passed}
                                messageKey={bannerKey}
                                answer={result.correctAnswer}
                                testID={bannerKey === 'skippedAnswer' ? 'skipped-answer' : 'expected-answer'}
                            />
                        ) : null}
                        {nextReview ? (
                            <AppText variant="small" style={styles.nextReview} testID="next-review">
                                {t(nextReview.key, nextReview.params)}
                            </AppText>
                        ) : null}
                        {submitted && !result.skipped && typeof result.points === 'number' ? (
                            <View style={[styles.points, result.points > 0 && styles.pointsEarned]} testID="practice-points">
                                <TrophyIcon color={result.points > 0 ? colors.warningDark : colors.muted} size={16} />
                                <AppText style={[styles.pointsText, result.points > 0 && styles.pointsTextEarned]}>
                                    {result.points > 0
                                        ? t('practicePointsEarned', { count: result.points })
                                        : t('practicePointsAlreadyScored')}
                                </AppText>
                            </View>
                        ) : null}
                    </View>
                </View>

                {guest ? (
                    <View style={styles.guestNotice} testID="guest-notice">
                        <QuestionMarkCircleIcon color={colors.muted} size={18} />
                        <AppText variant="small" style={styles.guestNoticeText}>
                            {t('guestPracticeNotice')}{' '}
                            <AppText variant="small" style={styles.link} onPress={() => router.push('/auth')} accessibilityRole="link">
                                {t('guestSignInToSave')}
                            </AppText>
                        </AppText>
                    </View>
                ) : null}
            </ScrollView>
            {/* The actions stay at the bottom of the screen (above the keyboard), so "Check" and "Next card"
                never scroll out of reach when the result banners make the card tall. */}
            <View style={[styles.actionBar, { paddingBottom: 12 + insets.bottom }]} testID="practice-action-bar">
                {!submitted ? (
                    <View style={styles.actions}>
                        <Button
                            title={t('dontKnow')}
                            variant="ghost"
                            disabled={busy}
                            onPress={() => void check(true)}
                            accessibilityHint={t('dontKnowHint')}
                            style={styles.actionButton}
                            testID="practice-dont-know"
                        />
                        <Button
                            title={busy ? t('checking') : t('checkAnswers')}
                            loading={busy}
                            disabled={busy || speech.listening || !typed.trim() || !speech.transcript.trim()}
                            onPress={() => void check()}
                            style={styles.actionButton}
                            testID="practice-check"
                        />
                    </View>
                ) : (
                    <View>
                        <Button
                            title={isLastCard ? t('finishSession') : t('nextCard')}
                            icon={!isLastCard ? <ArrowRightIcon color={colors.surface} size={18} /> : undefined}
                            fullWidth
                            disabled={answerLock.locked}
                            onPress={next}
                            testID="practice-next"
                        />
                        {answerLock.locked ? (
                            <View style={styles.countdown} pointerEvents="none" testID="next-card-countdown">
                                <Text maxFontSizeMultiplier={maxFontScale} style={styles.countdownText}>
                                    {answerLock.secondsLeft}
                                </Text>
                            </View>
                        ) : (
                            <Text maxFontSizeMultiplier={maxFontScale} style={styles.srOnly} accessibilityLiveRegion="polite">
                                {t('nextCardReady')}
                            </Text>
                        )}
                    </View>
                )}
            </View>

            {card.imageUrl ? (
                <Modal visible={imageOpen} animationType="fade" onRequestClose={() => setImageOpen(false)} transparent>
                    <SafeAreaView style={styles.preview}>
                        <Pressable
                            style={styles.previewClose}
                            accessibilityRole="button"
                            accessibilityLabel={t('closeCardImage')}
                            onPress={() => setImageOpen(false)}>
                            <XMarkIcon color={colors.surface} size={26} />
                        </Pressable>
                        <Image
                            source={apiImageSource(card.imageUrl)}
                            style={styles.previewImage}
                            contentFit="contain"
                            accessibilityLabel={t('cardImage')}
                        />
                    </SafeAreaView>
                </Modal>
            ) : null}
        </KeyboardAvoidingView>
    );
}

function AnswerLabel({ number, text, children }: { number: number; text: string; children?: ReactNode }) {
    return (
        <View style={styles.answerLabel}>
            <View style={styles.answerNumber}>
                <Text maxFontSizeMultiplier={maxFontScale} style={styles.answerNumberText}>
                    {number}
                </Text>
            </View>
            <AppText style={styles.answerLabelText}>{text}</AppText>
            {children}
        </View>
    );
}

/** .result-banner with the expected answer in a badge: green after a pass, orange otherwise. */
function AnswerBanner({ passed, messageKey, answer, testID }: { passed: boolean; messageKey: string; answer: string; testID: string }) {
    const { t } = useI18n();
    const [before, after] = splitAroundAnswer((params) => t(messageKey, params));
    return (
        <View style={[styles.banner, passed ? styles.bannerPass : styles.bannerRetry]} testID={testID}>
            <AppText style={[styles.bannerText, { color: passed ? colors.success : colors.danger }]}>
                {before}
                <Text
                    maxFontSizeMultiplier={maxFontScale}
                    style={[styles.answerBadge, passed ? styles.answerBadgeGood : styles.answerBadgeBad]}
                    testID="expected-answer-badge">
                    {` ${answer} `}
                </Text>
                {after}
            </AppText>
        </View>
    );
}

function ResultMark({ good, label }: { good: boolean; label: string }) {
    return (
        <View style={styles.resultMark} accessible accessibilityLabel={label} accessibilityLiveRegion="polite">
            {good ? (
                <CheckIcon color={colors.success} size={20} strokeWidth={2.5} />
            ) : (
                <XMarkIcon color={colors.danger} size={20} strokeWidth={2.5} />
            )}
        </View>
    );
}

const styles = StyleSheet.create({
    loading: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12, backgroundColor: colors.learningCanvas },
    errorPage: { flex: 1, gap: 16, padding: 20, backgroundColor: colors.learningCanvas },
    screen: { flex: 1, backgroundColor: colors.learningCanvas },
    page: { gap: 12, padding: 16, paddingBottom: 24 },
    header: { alignItems: 'center', gap: 4 },
    // .eyebrow.practice-languages: flags and names, primary-dark, extra-bold.
    languages: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'center', gap: 6 },
    languageText: {
        fontFamily: fonts.extrabold,
        fontSize: fontSize.xs,
        letterSpacing: 1,
        color: colors.primaryDark,
        textTransform: 'uppercase',
    },
    deckTitle: { fontFamily: fonts.heading, fontSize: 20, lineHeight: 25, color: colors.ink, textAlign: 'center' },
    track: { height: 10, backgroundColor: colors.track },
    trackValue: { height: '100%', backgroundColor: colors.primary },
    progressMeta: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 6 },
    timer: { flexDirection: 'row', alignItems: 'center', gap: 6 },
    timerText: { fontFamily: fonts.bold, fontSize: 15, color: colors.muted, fontVariant: ['tabular-nums'] },
    counter: { fontFamily: fonts.extrabold, fontSize: 20, color: colors.ink },
    counterTotal: { fontSize: 15, color: colors.muted },
    // .practice-card: white, radius 22, the long soft shadow.
    card: { padding: 18, borderWidth: 1, borderColor: colors.line, borderRadius: 22, backgroundColor: colors.surface, ...shadow },
    prompt: { alignItems: 'center', gap: 8, paddingBottom: 16, borderBottomWidth: 1, borderBottomColor: colors.line },
    promptHeading: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
    promptAudio: {
        width: 28,
        height: 28,
        alignItems: 'center',
        justifyContent: 'center',
        borderRadius: 14,
        backgroundColor: colors.successSoft,
    },
    imageTrigger: { alignSelf: 'center' },
    image: { width: 260, height: 180, borderRadius: 8 },
    zoom: {
        position: 'absolute',
        right: 4,
        bottom: 4,
        width: 28,
        height: 28,
        alignItems: 'center',
        justifyContent: 'center',
        borderRadius: 14,
        backgroundColor: colors.surface,
        elevation: 2,
        shadowColor: colors.ink,
        shadowOpacity: 0.2,
        shadowRadius: 2,
        shadowOffset: { width: 0, height: 1 },
    },
    // .prompt-block h2: large and light.
    promptText: { fontFamily: fonts.regular, fontSize: 28, lineHeight: 35, color: colors.ink, textAlign: 'center' },
    answers: { gap: 16, paddingTop: 16 },
    answer: { gap: 6 },
    answerLabel: { flexDirection: 'row', alignItems: 'center', gap: 8 },
    // .answer-label i: an ink disc with the step number.
    answerNumber: { width: 24, height: 24, alignItems: 'center', justifyContent: 'center', borderRadius: 12, backgroundColor: colors.ink },
    answerNumberText: { fontFamily: fonts.bold, fontSize: fontSize.xs, color: colors.surface },
    answerLabelText: { flex: 1, fontFamily: fonts.extrabold, fontSize: 15 },
    // "Enable mic": a quiet warning link at the end of the "Say it aloud" label. It keeps the label row's height;
    // hitSlop stretches the touch target to 44 pt.
    enableMic: { flexDirection: 'row', alignItems: 'center', gap: 6 },
    enableMicPressed: { opacity: 0.6 },
    enableMicText: { fontFamily: fonts.semibold, fontSize: fontSize.sm, color: colors.warning },
    input: {
        minHeight: 48,
        paddingVertical: 8,
        paddingHorizontal: 14,
        borderWidth: 1,
        borderColor: colors.controlBorder,
        borderRadius: 9,
        backgroundColor: colors.surface,
        fontFamily: fonts.regular,
        fontSize: 16,
        color: colors.ink,
    },
    inputDone: { color: colors.ink, backgroundColor: colors.learningCanvas },
    withResult: { paddingRight: 42 },
    // .speech-button: the microphone in a primary-soft disc, then what was heard.
    speech: {
        minHeight: 48,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 9,
        paddingVertical: 6,
        paddingHorizontal: 12,
        borderWidth: 1,
        borderColor: colors.controlBorder,
        borderRadius: 9,
        backgroundColor: colors.surface,
    },
    speechListening: { borderColor: colors.primaryDark, backgroundColor: colors.canvas },
    speechIcon: {
        width: 33,
        height: 33,
        alignItems: 'center',
        justifyContent: 'center',
        borderRadius: 17,
        backgroundColor: colors.primarySoft,
    },
    speechText: { flex: 1, color: colors.muted },
    speechHeard: { color: colors.ink, fontSize: 16 },
    resultMark: { position: 'absolute', right: 12, top: 0, bottom: 0, justifyContent: 'center' },
    footer: { gap: 10, marginTop: 18 },
    // .result-banner: retry (danger tint), expected-pass (success tint), accent/almost hints (warning tint).
    banner: { paddingVertical: 8, paddingHorizontal: 12, borderWidth: 1, borderRadius: 9 },
    bannerRetry: { borderColor: colors.dangerLine, backgroundColor: colors.dangerSoft },
    bannerPass: { borderColor: colors.successLine, backgroundColor: colors.successSoft },
    bannerAccent: { borderColor: colors.warningLine, backgroundColor: colors.warningSoft },
    bannerAccentText: { color: colors.warningDark, textAlign: 'center', fontFamily: fonts.medium },
    bannerText: { textAlign: 'center', fontFamily: fonts.regular, lineHeight: 22 },
    // .answer-badge: the answer as a bold pill (good: green, bad: orange).
    answerBadge: { fontFamily: fonts.bold, borderRadius: 999 },
    answerBadgeGood: { backgroundColor: '#c8edd9', color: colors.success },
    answerBadgeBad: { backgroundColor: colors.warningSoft, color: colors.warningDark },
    nextReview: { textAlign: 'center' },
    // Sticky bottom bar: surface with a top hairline, like a native toolbar.
    actionBar: {
        paddingTop: 12,
        paddingHorizontal: 16,
        borderTopWidth: 1,
        borderTopColor: colors.line,
        backgroundColor: colors.surface,
    },
    actions: { flexDirection: 'row', gap: 10 },
    actionButton: { flex: 1 },
    // .practice-next-countdown: the seconds left at the right edge of the locked "Next card".
    countdown: {
        position: 'absolute',
        right: 14,
        top: 0,
        bottom: 0,
        justifyContent: 'center',
    },
    countdownText: {
        minWidth: 28,
        paddingHorizontal: 6,
        paddingVertical: 3,
        borderRadius: 999,
        overflow: 'hidden',
        backgroundColor: 'rgba(255, 255, 255, 0.22)',
        color: colors.surface,
        fontFamily: fonts.semibold,
        fontSize: fontSize.sm,
        textAlign: 'center',
        fontVariant: ['tabular-nums'],
    },
    srOnly: { position: 'absolute', width: 1, height: 1, opacity: 0 },
    // .practice-points: a small pill, warning-tinted when points were earned.
    points: {
        flexDirection: 'row',
        alignItems: 'center',
        alignSelf: 'center',
        gap: 6,
        paddingVertical: 4,
        paddingHorizontal: 12,
        borderRadius: 999,
        backgroundColor: colors.canvas,
    },
    pointsEarned: { backgroundColor: colors.warningSoft },
    pointsText: { fontFamily: fonts.bold, fontSize: fontSize.xs, color: colors.muted },
    pointsTextEarned: { color: colors.warningDark },
    guestNotice: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingHorizontal: 8 },
    guestNoticeText: { flexShrink: 1, textAlign: 'center' },
    link: { fontFamily: fonts.bold, color: colors.primaryDark, textDecorationLine: 'underline' },
    preview: { flex: 1, backgroundColor: 'rgba(16, 44, 70, 0.92)' },
    previewClose: {
        alignSelf: 'flex-end',
        width: minTouchTarget + 8,
        height: minTouchTarget + 8,
        alignItems: 'center',
        justifyContent: 'center',
    },
    previewImage: { flex: 1, margin: 16 },
});
