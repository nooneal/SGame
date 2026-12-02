import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Pressable,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import Animated, {
  interpolateColor,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import {
  Gesture,
  GestureDetector,
  GestureHandlerRootView,
} from 'react-native-gesture-handler';
import {
  errorCodes,
  isErrorWithCode,
  keepLocalCopy,
  pick,
  types,
} from '@react-native-documents/picker';
import RNFS from 'react-native-fs';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { GameProvider, ThemeData, ThemeId, useGame } from './src/state/GameContext';
import { parseGameFile } from './src/domain/dataImport';
import {
  DEFAULT_RULES,
  GestureInput,
  indicatorForLevel,
  INPUT_LABELS,
  selectDataString,
} from './src/domain/excitement';

type Palette = {
  title: string;
  primary: string;
  deep: string;
  pale: string;
  track: string;
  glow: string;
  icon: string;
};

const palettes: Record<ThemeId, Palette> = {
  blue: {
    title: 'الأزرق',
    primary: '#4D8DFF',
    deep: '#17429A',
    pale: '#EEF5FF',
    track: '#D9E7FF',
    glow: '#CBE0FF',
    icon: 'B',
  },
  pink: {
    title: 'الزهري',
    primary: '#EF6EA8',
    deep: '#A93670',
    pale: '#FFF0F6',
    track: '#F8DCE9',
    glow: '#FFD2E5',
    icon: 'P',
  },
};

const supportedTypes = [types.xlsx, types.xls, ...types.csv, types.json, types.plainText];

function localUriToPath(uri: string) {
  const withoutScheme = uri.replace(/^file:\/\//, '');
  return decodeURIComponent(withoutScheme);
}

function isExcel(fileName: string) {
  return /\.(xlsx|xls|xlsm|xlsb)$/i.test(fileName);
}

function AppRoot() {
  const game = useGame();
  if (!game.isHydrated) {
    return (
      <SafeAreaView style={styles.loadingScreen}>
        <ActivityIndicator size="large" color="#4D8DFF" />
        <Text style={styles.loadingText}>جارٍ فتح ملفاتك المحفوظة على الجهاز…</Text>
      </SafeAreaView>
    );
  }
  if (game.activeTheme && game.themes[game.activeTheme]) {
    return <GameScreen themeId={game.activeTheme} data={game.themes[game.activeTheme]!} />;
  }
  return <HomeScreen />;
}

function HomeScreen() {
  const { themes, saveTheme, openTheme } = useGame();
  const [busyTheme, setBusyTheme] = useState<ThemeId | null>(null);

  const importForTheme = useCallback(async (themeId: ThemeId) => {
    setBusyTheme(themeId);
    try {
      const [document] = await pick({
        mode: 'import',
        type: supportedTypes,
        allowVirtualFiles: true,
      });
      if (!document) return;
      if (!document.hasRequestedType && !/\.(xlsx|xls|xlsm|xlsb|csv|tsv|json)$/i.test(document.name ?? '')) {
        throw new Error('اختاري ملف Excel أو CSV أو JSON.');
      }
      const fileName = document.name ?? `game-${themeId}.xlsx`;
      const extension = fileName.split('.').pop()?.toLowerCase() ?? '';
      const convertible = document.convertibleToMimeTypes?.find(item =>
        item.extension?.toLowerCase() === extension,
      );
      const copied = await keepLocalCopy({
        destination: 'documentDirectory',
        files: [
          {
            uri: document.uri,
            fileName,
            ...(document.isVirtual && convertible
              ? { convertVirtualFileToType: convertible.mimeType }
              : {}),
          },
        ],
      });
      const localCopy = copied[0];
      if (localCopy.status !== 'success') {
        throw new Error(localCopy.copyError || 'تعذّر نسخ الملف إلى مساحة التطبيق.');
      }
      const content = await RNFS.readFile(
        localUriToPath(localCopy.localUri),
        isExcel(fileName) ? 'base64' : 'utf8',
      );
      const rows = parseGameFile(fileName, content);
      const data: ThemeData = {
        fileName,
        localFileUri: localCopy.localUri,
        rows,
        importedAt: new Date().toISOString(),
      };
      saveTheme(themeId, data);
      Alert.alert('تم استيراد الملف', `تم ربط «${fileName}» باللون ${palettes[themeId].title}.`);
    } catch (error) {
      if (isErrorWithCode(error) && error.code === errorCodes.OPERATION_CANCELED) return;
      Alert.alert(
        'تعذّر استيراد الملف',
        error instanceof Error ? error.message : 'حدث خطأ أثناء قراءة الملف.',
      );
    } finally {
      setBusyTheme(null);
    }
  }, [saveTheme]);

  return (
    <SafeAreaView style={styles.safeArea}>
      <StatusBar barStyle="dark-content" />
      <ScrollView contentContainerStyle={styles.homeContent}>
        <View style={styles.headerRow}>
          <View style={styles.brandMark}><Text style={styles.brandMarkText}>ن</Text></View>
          <View style={styles.offlineBadge}>
            <View style={styles.onlineDot} />
            <Text style={styles.offlineText}>يعمل دون إنترنت</Text>
          </View>
        </View>

        <Text style={styles.eyebrow}>لعبة تفاعلية محلية</Text>
        <Text style={styles.heroTitle}>اختاري لون اللعبة</Text>
        <Text style={styles.heroDescription}>
          لكل لون ملف Excel مستقل. استوردي الملف مرة واحدة، وتُحفظ بياناته على هذا الجهاز للعب أوفلاين.
        </Text>

        <ThemeCard
          themeId="blue"
          data={themes.blue}
          busy={busyTheme === 'blue'}
          onImport={() => importForTheme('blue')}
          onPlay={() => openTheme('blue')}
        />
        <ThemeCard
          themeId="pink"
          data={themes.pink}
          busy={busyTheme === 'pink'}
          onImport={() => importForTheme('pink')}
          onPlay={() => openTheme('pink')}
        />

        <View style={styles.schemaCard}>
          <Text style={styles.schemaTitle}>ما الذي يجب أن يحتويه الملف؟</Text>
          <Text style={styles.schemaText}>
            أعمدة مقترحة: input_type، min_level، max_level، data_string. الأنواع: SHORT_TAP وLONG_PRESS وSWIPE.
          </Text>
          <Text style={styles.schemaTextSmall}>
            يمكن استخدام intensity بدل حدود المستوى: LOW أو MODERATE أو INTENSE أو PEAK.
          </Text>
        </View>
        <Text style={styles.footerNote}>لا تُرسل الملفات أو العبارات إلى أي خادم.</Text>
      </ScrollView>
    </SafeAreaView>
  );
}

type ThemeCardProps = {
  themeId: ThemeId;
  data: ThemeData | null;
  busy: boolean;
  onImport: () => void;
  onPlay: () => void;
};

function ThemeCard({ themeId, data, busy, onImport, onPlay }: ThemeCardProps) {
  const palette = palettes[themeId];
  return (
    <View style={[styles.themeCard, { borderColor: palette.track }]}>
      <View style={styles.themeCardHeader}>
        <View style={[styles.themeSwatch, { backgroundColor: palette.pale, borderColor: palette.track }]}>
          <View style={[styles.themeSwatchDot, { backgroundColor: palette.primary }]} />
        </View>
        <View style={styles.themeTextGroup}>
          <Text style={styles.themeTitle}>اللعبة {palette.title}</Text>
          <Text style={styles.themeFile} numberOfLines={1}>
            {data ? `${data.fileName} · ${data.rows.length} نتيجة` : 'لم يتم اختيار ملف بعد'}
          </Text>
        </View>
        {data ? <View style={[styles.readyPill, { backgroundColor: palette.pale }]}><Text style={[styles.readyText, { color: palette.deep }]}>جاهزة</Text></View> : null}
      </View>
      <View style={styles.cardActions}>
        <Pressable
          accessibilityRole="button"
          onPress={onImport}
          disabled={busy}
          style={[styles.importButton, { borderColor: palette.track }]}
        >
          {busy ? <ActivityIndicator size="small" color={palette.deep} /> : <Text style={[styles.importButtonText, { color: palette.deep }]}>{data ? 'تغيير الملف' : 'استيراد ملف Excel'}</Text>}
        </Pressable>
        <Pressable
          accessibilityRole="button"
          onPress={onPlay}
          disabled={!data || busy}
          style={[styles.playButton, { backgroundColor: palette.primary }, (!data || busy) && styles.disabledButton]}
        >
          <Text style={styles.playButtonText}>ابدئي اللعبة</Text>
          <Text style={styles.playArrow}>←</Text>
        </Pressable>
      </View>
    </View>
  );
}

function GameScreen({ themeId, data }: { themeId: ThemeId; data: ThemeData }) {
  const { excitementLevel, updateLevelFromInput, resetLevel, closeGame } = useGame();
  const palette = palettes[themeId];
  const [result, setResult] = useState<string | null>(null);
  const [lastInput, setLastInput] = useState<GestureInput | null>(null);
  const [showRules, setShowRules] = useState(false);
  const animatedLevel = useSharedValue(excitementLevel);
  const trackWidth = useSharedValue(0);

  useEffect(() => {
    animatedLevel.value = withTiming(excitementLevel, { duration: 420 });
  }, [animatedLevel, excitementLevel]);

  const colorStyle = useAnimatedStyle(() => ({
    backgroundColor: interpolateColor(
      animatedLevel.value,
      [0, 50, 100],
      [palette.pale, '#F5F7FB', palette.glow],
    ),
  }), [palette]);

  const progressStyle = useAnimatedStyle(() => ({
    width: withSpring((animatedLevel.value / 100) * trackWidth.value, {
      damping: 18,
      stiffness: 110,
    }),
    backgroundColor: interpolateColor(
      animatedLevel.value,
      [0, 50, 100],
      [palette.primary, palette.deep, palette.primary],
    ),
  }), [palette]);

  const handleInput = useCallback((input: GestureInput) => {
    const nextLevel = updateLevelFromInput(input);
    setLastInput(input);
    setResult(selectDataString(data.rows, input, nextLevel));
  }, [data.rows, updateLevelFromInput]);

  const gesture = useMemo(() => {
    const longPress = Gesture.LongPress()
      .minDuration(520)
      .onStart(() => handleInput('LONG_PRESS'))
      .runOnJS(true);
    const swipe = Gesture.Pan()
      .activeOffsetX([-16, 16])
      .activeOffsetY([-16, 16])
      .onEnd(event => {
        if (Math.abs(event.translationX) >= 24 || Math.abs(event.translationY) >= 24) {
          handleInput('SWIPE');
        }
      })
      .runOnJS(true);
    const tap = Gesture.Tap()
      .maxDuration(300)
      .maxDistance(16)
      .onEnd(() => handleInput('SHORT_TAP'))
      .runOnJS(true);
    return Gesture.Exclusive(longPress, swipe, tap);
  }, [handleInput]);

  const reset = () => {
    resetLevel();
    setResult(null);
    setLastInput(null);
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <StatusBar barStyle="dark-content" />
      <Animated.View style={[styles.gameBackground, colorStyle]}>
        <ScrollView contentContainerStyle={styles.gameContent}>
          <View style={styles.gameTopRow}>
            <Pressable accessibilityRole="button" onPress={closeGame} style={styles.backButton}>
              <Text style={styles.backButtonText}>→ عودة للألوان</Text>
            </Pressable>
            <Text style={[styles.gameColorLabel, { color: palette.deep }]}>اللعبة {palette.title}</Text>
          </View>

          <View style={styles.fileStrip}>
            <View style={[styles.fileMiniMark, { backgroundColor: palette.primary }]} />
            <Text style={styles.fileStripText} numberOfLines={1}>{data.fileName}</Text>
            <Text style={styles.rowCount}>{data.rows.length} نتيجة</Text>
          </View>

          <View style={styles.meterCard}>
            <View style={styles.levelHeader}>
              <View>
                <Text style={styles.sectionLabel}>مستوى الإثارة</Text>
                <Text style={[styles.levelIndicator, { color: palette.deep }]}>{indicatorForLevel(excitementLevel)}</Text>
              </View>
              <View style={[styles.levelNumberBubble, { backgroundColor: palette.primary }]}>
                <Text style={styles.levelNumber}>{excitementLevel}</Text>
              </View>
            </View>
            <View
              onLayout={event => { trackWidth.value = event.nativeEvent.layout.width; }}
              style={[styles.progressTrack, { backgroundColor: palette.track }]}
            >
              <Animated.View style={[styles.progressFill, progressStyle]} />
            </View>
            <View style={styles.scaleLabels}>
              <Text style={styles.scaleLabel}>0</Text>
              <Text style={styles.scaleLabel}>25</Text>
              <Text style={styles.scaleLabel}>50</Text>
              <Text style={styles.scaleLabel}>75</Text>
              <Text style={styles.scaleLabel}>100</Text>
            </View>
          </View>

          <Text style={styles.promptTitle}>جرّبي حركة</Text>
          <Text style={styles.promptDescription}>المساحة التالية تتعرف على النقر والضغط المطوّل والسحب.</Text>
          <GestureDetector gesture={gesture}>
            <View style={[styles.gesturePad, { borderColor: palette.track }]}>
              <View style={[styles.gestureOrbit, { borderColor: palette.track }]}> 
                <View style={[styles.gestureCore, { backgroundColor: palette.pale, borderColor: palette.track }]}>
                  <View style={[styles.gestureDot, { backgroundColor: palette.primary }]} />
                </View>
              </View>
              <Text style={styles.gesturePadTitle}>المس هنا</Text>
              <Text style={styles.gesturePadHint}>نقرة قصيرة · اضغطي مطوّلًا · أو اسحبي</Text>
            </View>
          </GestureDetector>

          <View style={styles.resultCard}>
            <View style={styles.resultHeader}>
              <Text style={styles.resultTitle}>النتيجة المطابقة</Text>
              {lastInput ? <Text style={[styles.lastAction, { color: palette.deep }]}>{INPUT_LABELS[lastInput]}</Text> : null}
            </View>
            {result !== null ? (
              <Text selectable style={styles.resultText}>{result}</Text>
            ) : (
              <Text style={styles.emptyResult}>{lastInput ? 'لا يوجد سطر يطابق هذا الفعل والمستوى في الملف.' : 'ستظهر هنا العبارة المطابقة من الملف كما هي.'}</Text>
            )}
            {result !== null ? <Text style={styles.resultMeta}>المستوى الحالي: {excitementLevel} / 100</Text> : null}
          </View>

          <View style={styles.bottomControls}>
            <Pressable accessibilityRole="button" onPress={reset} style={[styles.resetButton, { borderColor: palette.track }]}>
              <Text style={[styles.resetText, { color: palette.deep }]}>إعادة المستوى إلى 0</Text>
            </Pressable>
            <Pressable accessibilityRole="button" onPress={() => setShowRules(value => !value)} style={styles.rulesToggle}>
              <Text style={styles.rulesToggleText}>{showRules ? 'إخفاء القواعد' : 'قواعد المستوى'}</Text>
            </Pressable>
          </View>
          {showRules ? (
            <View style={styles.rulesCard}>
              <Text style={styles.rulesTitle}>القواعد الافتراضية القابلة للتعديل لاحقًا</Text>
              <Text style={styles.rulesText}>SHORT_TAP  +{DEFAULT_RULES.SHORT_TAP}  ·  LONG_PRESS  +{DEFAULT_RULES.LONG_PRESS}  ·  SWIPE  {DEFAULT_RULES.SWIPE}</Text>
              <Text style={styles.rulesText}>تُحدّث القيمة أولًا، ثم يُبحث عن السطر ضمن نطاق المستوى الجديد، مع حصره بين 0 و100.</Text>
            </View>
          ) : null}
          <Text style={styles.offlineFootnote}>المعالجة والملفات محفوظة محليًا على الجهاز.</Text>
        </ScrollView>
      </Animated.View>
    </SafeAreaView>
  );
}

export default function App() {
  return (
    <GestureHandlerRootView style={styles.gestureRoot}>
      <SafeAreaProvider>
        <GameProvider>
          <AppRoot />
        </GameProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({
  gestureRoot: { flex: 1 },
  safeArea: { flex: 1, backgroundColor: '#F8FAFE' },
  loadingScreen: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: '#F8FAFE' },
  loadingText: { marginTop: 14, color: '#65718A', fontSize: 14, writingDirection: 'rtl' },
  homeContent: { paddingHorizontal: 20, paddingTop: 10, paddingBottom: 34 },
  headerRow: { flexDirection: 'row-reverse', alignItems: 'center', justifyContent: 'space-between', marginBottom: 28 },
  brandMark: { width: 42, height: 42, borderRadius: 15, alignItems: 'center', justifyContent: 'center', backgroundColor: '#192743' },
  brandMarkText: { color: '#FFFFFF', fontSize: 23, fontWeight: '800' },
  offlineBadge: { flexDirection: 'row-reverse', alignItems: 'center', borderRadius: 20, paddingHorizontal: 12, paddingVertical: 8, backgroundColor: '#E8F7EF' },
  onlineDot: { width: 7, height: 7, borderRadius: 4, backgroundColor: '#32A86B', marginLeft: 7 },
  offlineText: { color: '#26724A', fontWeight: '700', fontSize: 12, writingDirection: 'rtl' },
  eyebrow: { color: '#74819A', fontSize: 13, fontWeight: '700', marginBottom: 7, textAlign: 'right', writingDirection: 'rtl' },
  heroTitle: { color: '#18243A', fontSize: 29, fontWeight: '800', textAlign: 'right', writingDirection: 'rtl' },
  heroDescription: { color: '#66738B', fontSize: 14, lineHeight: 23, textAlign: 'right', writingDirection: 'rtl', marginTop: 10, marginBottom: 22 },
  themeCard: { backgroundColor: '#FFFFFF', borderWidth: 1, borderRadius: 22, padding: 16, marginBottom: 14, shadowColor: '#22334D', shadowOpacity: 0.04, shadowRadius: 12, shadowOffset: { width: 0, height: 5 }, elevation: 2 },
  themeCardHeader: { flexDirection: 'row-reverse', alignItems: 'center' },
  themeSwatch: { width: 48, height: 48, borderRadius: 17, borderWidth: 1, justifyContent: 'center', alignItems: 'center' },
  themeSwatchDot: { width: 18, height: 18, borderRadius: 9 },
  themeTextGroup: { flex: 1, alignItems: 'flex-end', marginHorizontal: 12 },
  themeTitle: { color: '#1B2940', fontSize: 18, fontWeight: '800', textAlign: 'right', writingDirection: 'rtl' },
  themeFile: { color: '#7D8799', fontSize: 12, marginTop: 5, maxWidth: 210, textAlign: 'right', writingDirection: 'rtl' },
  readyPill: { borderRadius: 12, paddingHorizontal: 9, paddingVertical: 6 },
  readyText: { fontWeight: '700', fontSize: 11, writingDirection: 'rtl' },
  cardActions: { flexDirection: 'row-reverse', marginTop: 17 },
  importButton: { flex: 1, minHeight: 46, borderWidth: 1, borderRadius: 14, alignItems: 'center', justifyContent: 'center', marginLeft: 9 },
  importButtonText: { fontSize: 13, fontWeight: '700', writingDirection: 'rtl' },
  playButton: { flex: 1, minHeight: 46, borderRadius: 14, alignItems: 'center', justifyContent: 'center', flexDirection: 'row-reverse' },
  disabledButton: { opacity: 0.42 },
  playButtonText: { color: '#FFFFFF', fontSize: 13, fontWeight: '800', writingDirection: 'rtl' },
  playArrow: { color: '#FFFFFF', marginRight: 9, fontSize: 16, fontWeight: '800' },
  schemaCard: { borderRadius: 18, padding: 16, backgroundColor: '#EFF2F8', marginTop: 9 },
  schemaTitle: { color: '#293750', textAlign: 'right', writingDirection: 'rtl', fontWeight: '800', fontSize: 14 },
  schemaText: { color: '#59677F', textAlign: 'right', writingDirection: 'rtl', fontSize: 12, lineHeight: 20, marginTop: 8 },
  schemaTextSmall: { color: '#77839A', textAlign: 'right', writingDirection: 'rtl', fontSize: 11, lineHeight: 18, marginTop: 5 },
  footerNote: { color: '#8792A5', fontSize: 11, textAlign: 'center', writingDirection: 'rtl', marginTop: 18 },
  gameBackground: { flex: 1 },
  gameContent: { paddingHorizontal: 20, paddingTop: 8, paddingBottom: 28 },
  gameTopRow: { flexDirection: 'row-reverse', alignItems: 'center', justifyContent: 'space-between', marginBottom: 17 },
  backButton: { paddingVertical: 9, paddingHorizontal: 12, borderRadius: 12, backgroundColor: 'rgba(255,255,255,0.72)' },
  backButtonText: { color: '#536079', fontSize: 12, fontWeight: '700', writingDirection: 'rtl' },
  gameColorLabel: { fontWeight: '800', fontSize: 14, writingDirection: 'rtl' },
  fileStrip: { flexDirection: 'row-reverse', alignItems: 'center', padding: 11, borderRadius: 14, backgroundColor: 'rgba(255,255,255,0.75)', marginBottom: 16 },
  fileMiniMark: { width: 8, height: 8, borderRadius: 4, marginLeft: 9 },
  fileStripText: { flex: 1, color: '#5F6C82', fontSize: 11, textAlign: 'right', writingDirection: 'rtl' },
  rowCount: { color: '#8A94A5', fontSize: 10, marginRight: 9, writingDirection: 'rtl' },
  meterCard: { borderRadius: 22, padding: 17, backgroundColor: '#FFFFFF', shadowColor: '#18243A', shadowOpacity: 0.05, shadowRadius: 16, shadowOffset: { width: 0, height: 6 }, elevation: 2 },
  levelHeader: { flexDirection: 'row-reverse', alignItems: 'center', justifyContent: 'space-between' },
  sectionLabel: { color: '#7C8799', fontSize: 12, fontWeight: '700', textAlign: 'right', writingDirection: 'rtl' },
  levelIndicator: { fontSize: 13, fontWeight: '800', marginTop: 7, textAlign: 'right' },
  levelNumberBubble: { width: 55, height: 55, borderRadius: 19, alignItems: 'center', justifyContent: 'center' },
  levelNumber: { color: '#FFFFFF', fontSize: 21, fontWeight: '900' },
  progressTrack: { height: 12, borderRadius: 7, overflow: 'hidden', marginTop: 18 },
  progressFill: { height: '100%', borderRadius: 7 },
  scaleLabels: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 7 },
  scaleLabel: { color: '#8993A4', fontSize: 10 },
  promptTitle: { color: '#202D43', fontSize: 20, fontWeight: '800', textAlign: 'right', writingDirection: 'rtl', marginTop: 23 },
  promptDescription: { color: '#77839A', fontSize: 12, textAlign: 'right', writingDirection: 'rtl', marginTop: 5, marginBottom: 12 },
  gesturePad: { minHeight: 176, borderWidth: 1, borderRadius: 23, alignItems: 'center', justifyContent: 'center', padding: 17, overflow: 'hidden' },
  gestureOrbit: { width: 84, height: 84, borderRadius: 42, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  gestureCore: { width: 58, height: 58, borderRadius: 29, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  gestureDot: { width: 17, height: 17, borderRadius: 9 },
  gesturePadTitle: { color: '#2D3950', fontSize: 15, fontWeight: '800', textAlign: 'center', writingDirection: 'rtl', marginTop: 9 },
  gesturePadHint: { color: '#8993A4', fontSize: 11, textAlign: 'center', writingDirection: 'rtl', marginTop: 5 },
  resultCard: { borderRadius: 22, padding: 17, backgroundColor: '#FFFFFF', marginTop: 16, minHeight: 120, shadowColor: '#18243A', shadowOpacity: 0.04, shadowRadius: 13, shadowOffset: { width: 0, height: 5 }, elevation: 1 },
  resultHeader: { flexDirection: 'row-reverse', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 },
  resultTitle: { color: '#7B879A', fontSize: 12, fontWeight: '700', writingDirection: 'rtl' },
  lastAction: { fontSize: 11, fontWeight: '800', writingDirection: 'rtl' },
  resultText: { color: '#1E2B41', fontSize: 17, fontWeight: '700', lineHeight: 27, textAlign: 'right', writingDirection: 'rtl' },
  emptyResult: { color: '#9099A9', fontSize: 13, lineHeight: 21, textAlign: 'right', writingDirection: 'rtl' },
  resultMeta: { color: '#98A1AF', fontSize: 10, textAlign: 'right', writingDirection: 'rtl', marginTop: 12 },
  bottomControls: { flexDirection: 'row-reverse', alignItems: 'center', justifyContent: 'space-between', marginTop: 14 },
  resetButton: { borderWidth: 1, borderRadius: 13, backgroundColor: 'rgba(255,255,255,0.72)', paddingVertical: 11, paddingHorizontal: 14 },
  resetText: { fontSize: 12, fontWeight: '800', writingDirection: 'rtl' },
  rulesToggle: { padding: 10 },
  rulesToggleText: { color: '#6F7B90', fontSize: 12, fontWeight: '700', writingDirection: 'rtl' },
  rulesCard: { borderRadius: 16, backgroundColor: 'rgba(255,255,255,0.78)', padding: 14, marginTop: 12 },
  rulesTitle: { color: '#45536B', fontSize: 12, fontWeight: '800', textAlign: 'right', writingDirection: 'rtl' },
  rulesText: { color: '#69768C', fontSize: 11, lineHeight: 18, textAlign: 'right', writingDirection: 'rtl', marginTop: 7 },
  offlineFootnote: { color: '#8893A5', fontSize: 10, textAlign: 'center', writingDirection: 'rtl', marginTop: 18 },
});
