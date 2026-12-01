import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { learnApi } from '@/api/client';
import { greetingWords } from '@/api/greetingsWords';
import type { Category, Word, WordEntryType } from '@/api/types';
import { categoryIcon } from '@/components/categoryIcon';
import { GradientScreen } from '@/components/GradientScreen';
import { Segmented } from '@/components/Segmented';
import { Sheet } from '@/components/Sheet';
import { usePlayAudio } from '@/hooks/usePlayAudio';
import { colors, fonts, radius, shadow, spacing, TAB_BAR_SPACE } from '@/theme';

const ENTRY_TYPE_OPTIONS = [
  { value: 'phrase', label: 'Phrases' },
  { value: 'word', label: 'Words' },
] as const satisfies readonly { value: WordEntryType; label: string }[];

const GREETING_AUDIO_BASE_URL =
  'https://raw.githubusercontent.com/alex9r/rwc-rohingya-english-app/598a2275bb0828f2b02e3cbb8bbe200e1d02d8bb/data/audio';

function getGreetingAudioUrl(id: string): string | null {
  const match = /(?:^|:)(greeting_\d{3})$/.exec(id);
  if (!match) return null;
  const greetingId = match[1];
  const number = Number(greetingId.slice(-3));
  if (number < 1 || number > 40) return null;
  return `${GREETING_AUDIO_BASE_URL}/${greetingId}_en_tts_placeholder.mp3`;
}

function mergeGreetingWords(apiWords: Word[]): Word[] {
  const greetingIdsFromApi = new Set(
    apiWords
      .map((word) => /(?:^|:)(greeting_\d{3})$/.exec(word.id)?.[1])
      .filter((id): id is string => id !== undefined),
  );
  const missingGreetingWords = greetingWords
    .filter((word) => !greetingIdsFromApi.has(word.id))
    .map((word) => ({ ...word, categoryId: 'daily_life', entryType: 'word' as const }));

  return [...apiWords, ...missingGreetingWords];
}

function QuestionPicture({ word }: { word: Word }) {
  const [imageFailed, setImageFailed] = useState(false);

  if (word.imageUrl && !imageFailed) {
    return (
      <View style={styles.questionImageFrame}>
        <Image
          accessibilityLabel={`${word.english} illustration`}
          contentFit="contain"
          onError={() => setImageFailed(true)}
          source={{ uri: word.imageUrl }}
          style={styles.questionImage}
        />
      </View>
    );
  }

  return (
    <View accessibilityLabel="Picture coming soon" style={styles.imagePlaceholder}>
      <Ionicons name="image-outline" size={30} color={colors.primary} />
      <Text style={styles.placeholderText}>Picture coming soon</Text>
    </View>
  );
}

export default function LearnScreen() {
  const insets = useSafeAreaInsets();
  const [categories, setCategories] = useState<Category[]>([]);
  const [words, setWords] = useState<Word[]>([]);
  const [entryType, setEntryType] = useState<WordEntryType>('phrase');
  const [selectedCategoryId, setSelectedCategoryId] = useState<string | null>(null);
  const [questionIndex, setQuestionIndex] = useState(0);
  const [selectedWordId, setSelectedWordId] = useState<string | null>(null);
  const [completed, setCompleted] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [loadAttempt, setLoadAttempt] = useState(0);
  const playAudio = usePlayAudio();

  useEffect(() => {
    let active = true;
    Promise.all([learnApi.getCategories(), learnApi.getWords()])
      .then(([loadedCategories, loadedWords]) => {
        if (active) {
          setCategories(loadedCategories);
          setWords(mergeGreetingWords(loadedWords));
        }
      })
      .catch((error: unknown) => {
        if (active) {
          setLoadError(
            error instanceof Error
              ? error.message
              : 'An unexpected error occurred while loading learning activities.',
          );
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [loadAttempt]);

  const retryLoading = () => {
    setLoading(true);
    setLoadError(null);
    setLoadAttempt((attempt) => attempt + 1);
  };

  const changeEntryType = (type: WordEntryType) => {
    setEntryType(type);
    setSelectedCategoryId(null);
    setQuestionIndex(0);
    setSelectedWordId(null);
    setCompleted(false);
  };

  const selectAnswer = (selectedWord: Word) => {
    setSelectedWordId(selectedWord.id);
    if (!question) return;
    playAudio({
      url: question.audioUrl ?? (entryType === 'word' ? getGreetingAudioUrl(question.id) : null),
      fallbackText: question.english,
    });
  };

  const entryNoun = entryType === 'phrase' ? 'phrase' : 'word';
  const entryNounPlural = `${entryNoun}s`;
  const entries = words.filter((word) => word.entryType === entryType);
  const activeCategory = categories.find((category) => category.id === selectedCategoryId) ?? null;
  const categoryWords = entries.filter((word) => word.categoryId === selectedCategoryId);
  const question = categoryWords[questionIndex] ?? null;
  const otherWords = question ? entries.filter((word) => word.id !== question.id) : [];
  const distractors = question
    ? Array.from(
        { length: Math.min(3, otherWords.length) },
        (_, index) => otherWords[(questionIndex * 3 + index) % otherWords.length],
      )
    : [];
  const choices = question
    ? [...distractors, question]
        .slice(questionIndex % 4)
        .concat([...distractors, question].slice(0, questionIndex % 4))
    : [];
  const isAnswered = selectedWordId !== null;

  const startCategory = (categoryId: string) => {
    setSelectedCategoryId(categoryId);
    setQuestionIndex(0);
    setSelectedWordId(null);
    setCompleted(false);
  };

  const returnToCategories = () => {
    setSelectedCategoryId(null);
    setQuestionIndex(0);
    setSelectedWordId(null);
    setCompleted(false);
  };

  const advance = () => {
    if (questionIndex + 1 >= categoryWords.length) {
      setCompleted(true);
      return;
    }
    setQuestionIndex((index) => index + 1);
    setSelectedWordId(null);
  };

  return (
    <GradientScreen>
      <View
        style={[
          styles.header,
          activeCategory && styles.quizHeader,
          { paddingTop: insets.top + spacing.lg },
        ]}
      >
        {activeCategory ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Back to learning categories"
            onPress={returnToCategories}
            style={styles.back}
          >
            <Ionicons name="chevron-back" size={22} color={colors.text} />
            <Text style={styles.backText}>Categories</Text>
          </Pressable>
        ) : null}
        <Text style={[styles.title, activeCategory && styles.quizTitle]}>
          {activeCategory?.name ?? 'Learn'}
        </Text>
        <Text style={styles.sub}>
          {activeCategory
            ? completed
              ? 'You finished this category.'
              : `Question ${questionIndex + 1} of ${categoryWords.length}`
            : `Choose a category to practice ${entryNounPlural}.`}
        </Text>
        {!activeCategory ? (
          <Segmented options={ENTRY_TYPE_OPTIONS} value={entryType} onChange={changeEntryType} />
        ) : null}
      </View>

      <Sheet>
        {loading ? (
          <View style={styles.messageWrap}>
            <ActivityIndicator size="large" color={colors.primary} />
            <Text style={styles.empty}>Loading learning activities…</Text>
          </View>
        ) : loadError ? (
          <View style={styles.messageWrap}>
            <Text style={styles.empty}>We couldn’t load the learning activities. {loadError}</Text>
            <Pressable
              accessibilityRole="button"
              onPress={retryLoading}
              style={({ pressed }) => [styles.primaryButton, pressed && styles.pressed]}
            >
              <Text style={styles.primaryButtonText}>Try again</Text>
            </Pressable>
          </View>
        ) : activeCategory ? (
          completed ? (
            <View style={styles.completion}>
              <View style={styles.completionIcon}>
                <Ionicons name="trophy" size={40} color={colors.primary} />
              </View>
              <Text style={styles.completionTitle}>Great work!</Text>
              <Text style={styles.completionText}>
                You practiced all {categoryWords.length}{' '}
                {categoryWords.length === 1 ? entryNoun : entryNounPlural} in {activeCategory.name}.
              </Text>
              <Pressable
                accessibilityRole="button"
                onPress={() => startCategory(activeCategory.id)}
                style={({ pressed }) => [styles.primaryButton, pressed && styles.pressed]}
              >
                <Text style={styles.primaryButtonText}>Practice again</Text>
              </Pressable>
              <Pressable
                accessibilityRole="button"
                onPress={returnToCategories}
                style={({ pressed }) => [styles.secondaryButton, pressed && styles.pressed]}
              >
                <Text style={styles.secondaryButtonText}>Choose another category</Text>
              </Pressable>
            </View>
          ) : question ? (
            <ScrollView
              contentContainerStyle={[
                styles.quizContent,
                { paddingBottom: insets.bottom + TAB_BAR_SPACE + spacing.xl },
              ]}
            >
              <QuestionPicture key={question.id} word={question} />

              <Text style={styles.answerRohingya}>
                {question.rohingya ?? question.rohingyalish ?? 'Rohingya translation pending'}
              </Text>

              <Text style={styles.prompt}>Choose the matching {entryType}</Text>
              <Text
                accessibilityLabel={
                  question.verification === 'verified'
                    ? 'Translation verified'
                    : 'Translation not verified'
                }
                style={[
                  styles.verificationBadge,
                  question.verification === 'verified'
                    ? styles.verifiedBadge
                    : styles.unverifiedBadge,
                ]}
              >
                {question.verification === 'verified' ? 'Verified' : 'Not verified'}
              </Text>
              <View style={styles.options}>
                {choices.map((choice, index) => {
                  const isCorrect = choice.id === question.id;
                  const isSelected = selectedWordId === choice.id;
                  const showCorrect = isAnswered && isCorrect;
                  const showIncorrect = isSelected && !isCorrect;
                  return (
                    <Pressable
                      key={choice.id}
                      accessibilityRole="button"
                      accessibilityLabel={`Option ${index + 1}: ${choice.english}`}
                      accessibilityState={{ disabled: isAnswered, selected: isSelected }}
                      disabled={isAnswered}
                      onPress={() => selectAnswer(choice)}
                      style={({ pressed }) => [
                        styles.option,
                        showCorrect && styles.correctOption,
                        showIncorrect && styles.incorrectOption,
                        pressed && !isAnswered && styles.pressed,
                      ]}
                    >
                      <Text style={styles.optionLetter}>{String.fromCharCode(65 + index)}</Text>
                      <Text style={styles.optionText}>{choice.english}</Text>
                      {showCorrect ? (
                        <Ionicons name="checkmark-circle" size={22} color={colors.confidenceHigh} />
                      ) : showIncorrect ? (
                        <Ionicons name="close-circle" size={22} color={colors.danger} />
                      ) : null}
                    </Pressable>
                  );
                })}
              </View>

              {isAnswered ? (
                <View style={styles.answerArea}>
                  <Pressable
                    accessibilityRole="button"
                    onPress={advance}
                    style={({ pressed }) => [styles.primaryButton, pressed && styles.pressed]}
                  >
                    <Text style={styles.primaryButtonText}>
                      {questionIndex + 1 === categoryWords.length
                        ? 'Finish practice'
                        : 'Next question'}
                    </Text>
                    <Ionicons name="arrow-forward" size={20} color={colors.textOnPrimary} />
                  </Pressable>
                </View>
              ) : null}
            </ScrollView>
          ) : (
            <View style={styles.messageWrap}>
              <Text style={styles.empty}>
                No {entryNounPlural} are available in this category yet.
              </Text>
            </View>
          )
        ) : (
          <FlatList
            data={categories}
            numColumns={2}
            keyExtractor={(category) => category.id}
            contentContainerStyle={[
              styles.grid,
              { paddingBottom: insets.bottom + TAB_BAR_SPACE + spacing.xl },
            ]}
            ListEmptyComponent={
              <Text style={styles.empty}>
                {categories.length
                  ? `No ${entryNounPlural} are available in these categories yet.`
                  : 'No learning categories are available yet.'}
              </Text>
            }
            renderItem={({ item }) => {
              const total = entries.filter((word) => word.categoryId === item.id).length;
              return (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`${item.name}, ${total} ${total === 1 ? entryNoun : entryNounPlural}`}
                  onPress={() => startCategory(item.id)}
                  style={({ pressed }) => [styles.card, pressed && styles.pressed]}
                >
                  <View style={styles.categoryIcon}>
                    <Ionicons name={categoryIcon(item.id)} size={32} color={colors.primary} />
                  </View>
                  <Text style={styles.categoryName}>{item.name}</Text>
                  <Text style={styles.categoryMeta}>
                    {total} {total === 1 ? entryNoun : entryNounPlural}
                  </Text>
                </Pressable>
              );
            }}
          />
        )}
      </Sheet>
    </GradientScreen>
  );
}

const styles = StyleSheet.create({
  header: { paddingHorizontal: spacing.xl, paddingBottom: spacing.xl, gap: spacing.sm },
  quizHeader: { paddingBottom: spacing.sm, gap: spacing.xs },
  title: { fontSize: fonts.size.xl, fontWeight: fonts.weight.regular, color: colors.text },
  quizTitle: { fontSize: fonts.size.lg },
  sub: { fontSize: fonts.size.md, color: colors.textMuted },
  back: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs, minHeight: 44 },
  backText: { fontSize: fonts.size.sm, color: colors.text },
  grid: { padding: spacing.md, paddingTop: spacing.xl },
  card: {
    flex: 1,
    margin: spacing.sm,
    padding: spacing.lg,
    gap: spacing.sm,
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    ...shadow.card,
  },
  categoryIcon: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  categoryName: {
    fontSize: fonts.size.md,
    fontWeight: fonts.weight.bold,
    color: colors.text,
    textAlign: 'center',
  },
  categoryMeta: { fontSize: fonts.size.sm, color: colors.textMuted },
  quizContent: { padding: spacing.md, gap: spacing.xs },
  imagePlaceholder: {
    height: 240,
    width: '100%',
    borderRadius: radius.md,
    borderWidth: 2,
    borderStyle: 'dashed',
    borderColor: colors.border,
    backgroundColor: colors.background,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
  },
  questionImageFrame: {
    height: 240,
    width: '100%',
    borderRadius: radius.md,
    backgroundColor: colors.surface,
    overflow: 'hidden',
  },
  questionImage: { width: '100%', height: '100%' },
  placeholderText: { fontSize: fonts.size.sm, color: colors.textMuted },
  answerRohingya: {
    fontSize: fonts.size.md,
    fontWeight: fonts.weight.bold,
    color: colors.primary,
    textAlign: 'center',
  },
  prompt: {
    fontSize: fonts.size.md,
    fontWeight: fonts.weight.bold,
    color: colors.text,
    textAlign: 'center',
  },
  verificationBadge: {
    alignSelf: 'center',
    paddingHorizontal: spacing.sm,
    paddingVertical: 2,
    borderRadius: radius.pill,
    fontSize: fonts.size.sm,
    fontWeight: fonts.weight.bold,
  },
  verifiedBadge: { color: colors.confidenceHigh, backgroundColor: colors.primarySoft },
  unverifiedBadge: { color: colors.text, backgroundColor: colors.directionOrangeSoft },
  options: { gap: spacing.xs },
  option: {
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  optionLetter: {
    width: 28,
    height: 28,
    lineHeight: 28,
    borderRadius: 14,
    overflow: 'hidden',
    backgroundColor: colors.primarySoft,
    color: colors.primary,
    fontSize: fonts.size.sm,
    fontWeight: fonts.weight.bold,
    textAlign: 'center',
  },
  optionText: {
    flex: 1,
    color: colors.text,
    fontSize: fonts.size.md,
    fontWeight: fonts.weight.bold,
  },
  correctOption: { borderColor: colors.confidenceHigh, backgroundColor: '#EFF9F4' },
  incorrectOption: { borderColor: colors.danger, backgroundColor: colors.recordingSoft },
  pressed: { opacity: 0.88 },
  answerArea: { gap: spacing.md },
  primaryButton: {
    minHeight: 56,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.lg,
    borderRadius: radius.md,
    backgroundColor: colors.primary,
    ...shadow.card,
  },
  primaryButtonText: {
    color: colors.textOnPrimary,
    fontSize: fonts.size.md,
    fontWeight: fonts.weight.bold,
  },
  secondaryButton: { minHeight: 52, alignItems: 'center', justifyContent: 'center' },
  secondaryButtonText: {
    color: colors.primary,
    fontSize: fonts.size.md,
    fontWeight: fonts.weight.bold,
  },
  completion: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.xl,
    gap: spacing.lg,
  },
  completionIcon: {
    width: 80,
    height: 80,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 40,
    backgroundColor: colors.primarySoft,
  },
  completionTitle: { fontSize: fonts.size.xl, fontWeight: fonts.weight.bold, color: colors.text },
  completionText: {
    fontSize: fonts.size.md,
    color: colors.textMuted,
    textAlign: 'center',
    lineHeight: 24,
  },
  messageWrap: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.md,
    padding: spacing.xl,
  },
  empty: { color: colors.textMuted, fontSize: fonts.size.md, textAlign: 'center' },
});
