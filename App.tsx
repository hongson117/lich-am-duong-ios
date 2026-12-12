import { Text } from './src/components/Typography';
import React, { useEffect, useRef, useState } from 'react';
import { View, ScrollView, Pressable, StyleSheet, Platform, AppState, Linking, useWindowDimensions } from 'react-native';
import { Image } from 'expo-image';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider, initialWindowMetrics, useSafeAreaInsets } from 'react-native-safe-area-context';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Haptics from 'expo-haptics';
import * as DocumentPicker from 'expo-document-picker';
import * as Sharing from 'expo-sharing';
import { File, Paths } from 'expo-file-system';
import { todayVietnam, dateKey, vietnamHour } from './src/lib/calendar';
import { Memorial, validateMemorial } from './src/lib/memorials';
import { DailyContemplation, TAO_SOURCE, ZHUANGZI_SOURCE } from './src/data/quotes';
import { HomeScreen } from './src/components/HomeScreen';
import { MonthScreen } from './src/components/MonthScreen';
import { MemorialEditor, MemorialScreen } from './src/components/MemorialScreen';
import { MemorialPlanner } from './src/components/MemorialPlanner';
import { MindfulnessScreen, ChapterReader, ZhuangziChapterReader } from './src/components/MindfulnessScreen';
import {
  Chapter,
  ZhuangziChapter,
  chapters,
  zhuangziChapters,
  EMPTY_PERSONAL,
  PersonalData,
  encodeFullBackup,
  decodeFullBackup,
  backupBytes,
} from './src/lib/personal';
import { syncNotifications, listenNotifications } from './src/native/notifications';
import { refreshWidgets } from './src/native/widgets';
import { ExploreScreen } from './src/components/ExploreScreen';
import { CalendarTool } from './src/components/CalendarTool';
import { MaiHoaModal } from './src/components/MaiHoaModal';
import { BookReaderModal } from './src/components/BookReaderModal';
import { MiniAudioPlayer } from './src/components/MiniAudioPlayer';
import { AudioPlayerProvider } from './src/contexts/AudioPlayerContext';
import { C, Icon, IconName, IconButton, Sheet, Card, Button, s } from './src/components/UI';

const STORAGE_KEY = '@lich-am-duong/memorials/v1';
const DATA_KEY = '@lich-am-duong/data/v2';
type AppData = { memorials: Memorial[]; personal: PersonalData };
const TABS: { id: string; title: string; icon: IconName; activeIcon: IconName }[] = [
  { id: 'today', title: 'Hôm nay', icon: 'sunny-outline', activeIcon: 'sunny' },
  { id: 'month', title: 'Lịch tháng', icon: 'calendar-outline', activeIcon: 'calendar' },
  { id: 'memorials', title: 'Ngày giỗ', icon: 'flower-outline', activeIcon: 'flower' },
  { id: 'mindfulness', title: 'Tĩnh tâm', icon: 'leaf-outline', activeIcon: 'leaf' },
  { id: 'explore', title: 'Tiện ích', icon: 'options-outline', activeIcon: 'options' },
];
const DEFAULT_SAFE_AREA_METRICS = initialWindowMetrics ?? {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 47, left: 0, right: 0, bottom: 34 },
};

export default function App() {
  return (
    <SafeAreaProvider initialMetrics={DEFAULT_SAFE_AREA_METRICS}>
      <Application />
    </SafeAreaProvider>
  );
}

function Application() {
  const inset = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const isTablet = width >= 600;
  const isWideTablet = width >= 840;

  const [tab, setTab] = useState('today');
  const [today, setToday] = useState(todayVietnam);
  const [date, setDate] = useState(todayVietnam);
  const [hour, setHour] = useState(vietnamHour);
  const [memorials, setMemorials] = useState<Memorial[]>([]);
  const [ready, setReady] = useState(false);
  const [storageError, setStorageError] = useState('');
  const [personal, setPersonal] = useState<PersonalData>(EMPTY_PERSONAL);
  const [chapter, setChapter] = useState<Chapter | null>(null);
  const [zhuangziChapter, setZhuangziChapter] = useState<ZhuangziChapter | null>(null);
  const [planner, setPlanner] = useState<{ memorial: Memorial; year: number } | null>(null);
  const [nativeStatus, setNativeStatus] = useState('');
  const dataRef = useRef<AppData>({ memorials: [], personal: EMPTY_PERSONAL });
  const writeQueue = useRef<Promise<void>>(Promise.resolve());
  const [editor, setEditor] = useState<Memorial | 'new' | null>(null);
  const [calendarTool, setCalendarTool] = useState<'jump' | 'convert' | null>(null);
  const [maiHoaOpen, setMaiHoaOpen] = useState(false);
  const [bookReader, setBookReader] = useState<'tao' | 'zhuangzi' | null>(null);
  const [info, setInfo] = useState(false);
  const [notice, setNotice] = useState('');
  const [transferBusy, setTransferBusy] = useState(false);
  const [pendingImport, setPendingImport] = useState<AppData | null>(null);
  const scroll = useRef<ScrollView>(null);
  const todayRef = useRef(today);
  const hourRef = useRef(hour);
  const chapterRef = useRef(chapter);
  const zhuangziChapterRef = useRef(zhuangziChapter);

  useEffect(() => {
    chapterRef.current = chapter;
    zhuangziChapterRef.current = zhuangziChapter;
  }, [chapter, zhuangziChapter]);

  const load = async () => {
    setStorageError('');
    try {
      const full = await AsyncStorage.getItem(DATA_KEY);
      let loaded: AppData = { memorials: [], personal: EMPTY_PERSONAL };
      if (full) loaded = decodeFullBackup(full);
      else {
        const stored = await AsyncStorage.getItem(STORAGE_KEY);
        if (stored) {
          const data = JSON.parse(stored);
          if (
            !Array.isArray(data) ||
            data.length > 1000 ||
            !data.every(validateMemorial) ||
            new Set(data.map(m => m.id)).size !== data.length
          )
            throw new Error('invalid');
          loaded.memorials = data;
        }
      }
      dataRef.current = loaded;
      setMemorials(loaded.memorials);
      setPersonal(loaded.personal);
      setReady(true);
    } catch {
      setStorageError('Chưa đọc được dữ liệu ngày giỗ. Dữ liệu hiện có được giữ nguyên; vui lòng thử lại.');
    }
  };

  useEffect(() => {
    void load();
  }, []);

  useEffect(() => {
    const refresh = () => {
      const next = todayVietnam();
      if (dateKey(next) !== dateKey(todayRef.current)) {
        const old = todayRef.current;
        todayRef.current = next;
        setToday(next);
        setDate(d => (dateKey(d) === dateKey(old) ? next : d));
      }
      const nextHour = vietnamHour();
      if (nextHour !== hourRef.current) {
        hourRef.current = nextHour;
        setHour(nextHour);
      }
    };
    const timer = setInterval(refresh, 30000);
    const sub = AppState.addEventListener('change', state => {
      if (state === 'active') refresh();
    });
    return () => {
      clearInterval(timer);
      sub.remove();
    };
  }, []);

  useEffect(() => {
    if (notice) {
      const timer = setTimeout(() => setNotice(''), 4500);
      return () => clearTimeout(timer);
    }
  }, [notice]);

  const navigate = (next: string) => {
    setTab(next);
    scroll.current?.scrollTo({ y: 0, animated: false });
    if (Platform.OS !== 'web') void Haptics.selectionAsync().catch(() => {});
  };

  const commit = (update: (previous: AppData) => AppData): Promise<void> => {
    if (!ready) return Promise.reject(new Error('Storage unavailable'));
    const run = writeQueue.current
      .catch(() => {})
      .then(async () => {
        const next = update(dataRef.current);
        const serialized = encodeFullBackup(next.memorials, next.personal);
        if (backupBytes(serialized) > 2_000_000) throw new Error('Dữ liệu vượt giới hạn sao lưu 2 MB. Hãy rút gọn ghi chú.');
        await AsyncStorage.setItem(DATA_KEY, serialized);
        dataRef.current = next;
        setMemorials(next.memorials);
        setPersonal(next.personal);
      });
    writeQueue.current = run;
    return run;
  };

  const persist = (next: Memorial[]) => commit(p => ({ ...p, memorials: next }));
  const persistPersonal = (update: (p: PersonalData) => PersonalData) => commit(p => ({ ...p, personal: update(p.personal) }));
  const save = async (m: Memorial) => {
    const next = memorials.some(x => x.id === m.id) ? memorials.map(x => (x.id === m.id ? m : x)) : [...memorials, m];
    if (next.length > 1000) throw new Error('Too many records');
    await persist(next);
    setNotice('Đã lưu ngày giỗ của ' + m.name);
  };
  const remove = async (id: string) => {
    await persist(memorials.filter(m => m.id !== id));
    setNotice('Đã xóa ngày giỗ.');
  };

  const backup = async () => {
    setTransferBusy(true);
    try {
      await writeQueue.current;
      const text = encodeFullBackup(dataRef.current.memorials, dataRef.current.personal);
      const name = `lich-am-duong-sao-luu-${dateKey(today)}.json`;
      if (Platform.OS === 'web') {
        const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
        const a = document.createElement('a');
        a.href = url;
        a.download = name;
        a.click();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
        setNotice('Đã tải bản sao lưu ngày giỗ.');
      } else {
        const file = new File(Paths.cache, name);
        file.write(text);
        if (await Sharing.isAvailableAsync())
          await Sharing.shareAsync(file.uri, { mimeType: 'application/json', UTI: 'public.json', dialogTitle: 'Lưu bản sao ngày giỗ' });
        else setNotice('Thiết bị chưa hỗ trợ chia sẻ tệp.');
      }
    } catch {
      setNotice('Chưa xuất được bản sao lưu. Vui lòng thử lại.');
    } finally {
      setTransferBusy(false);
    }
  };

  const restore = async () => {
    setTransferBusy(true);
    try {
      const result = await DocumentPicker.getDocumentAsync({ type: ['application/json', 'text/plain'], copyToCacheDirectory: true });
      if (!result.canceled) {
        const asset = result.assets[0];
        if (asset.size && asset.size > 2_000_000) throw new Error('Tệp sao lưu quá lớn.');
        const text = Platform.OS === 'web' && asset.file ? await asset.file.text() : await new File(asset.uri).text();
        setPendingImport(decodeFullBackup(text));
      }
    } catch (error) {
      setNotice(error instanceof Error ? error.message : 'Không đọc được tệp sao lưu.');
    } finally {
      setTransferBusy(false);
    }
  };

  const confirmImport = async () => {
    if (!pendingImport || transferBusy) return;
    setTransferBusy(true);
    try {
      await commit(current => {
        const ids = new Set(current.memorials.map(m => m.id));
        const additions = pendingImport.memorials.filter(m => !ids.has(m.id));
        if (current.memorials.length + additions.length > 1000) throw new Error('Quá giới hạn 1.000 ngày giỗ.');
        const mergedZzFavs = [
          ...new Set([...(current.personal.zhuangziFavorites ?? []), ...(pendingImport.personal.zhuangziFavorites ?? [])]),
        ];
        const mergedZzNotes = {
          ...(pendingImport.personal.zhuangziNotes ?? {}),
          ...(current.personal.zhuangziNotes ?? {}),
        };
        return {
          memorials: [...current.memorials, ...additions],
          personal: {
            ...current.personal,
            favorites: [...new Set([...current.personal.favorites, ...pendingImport.personal.favorites])],
            notes: { ...pendingImport.personal.notes, ...current.personal.notes },
            ...(mergedZzFavs.length > 0 ? { zhuangziFavorites: mergedZzFavs } : {}),
            ...(Object.keys(mergedZzNotes).length > 0 ? { zhuangziNotes: mergedZzNotes } : {}),
            ...(pendingImport.personal.readingProgress || current.personal.readingProgress
              ? {
                  readingProgress: {
                    ...(pendingImport.personal.readingProgress ?? {}),
                    ...(current.personal.readingProgress ?? {}),
                  },
                }
              : {}),
            ...(current.personal.preferredVoice
              ? { preferredVoice: current.personal.preferredVoice }
              : pendingImport.personal.preferredVoice
                ? { preferredVoice: pendingImport.personal.preferredVoice }
                : {}),
          },
        };
      });
      setPendingImport(null);
      setNotice('Đã khôi phục dữ liệu mới; giữ nguyên nội dung hiện có.');
    } catch (error) {
      setNotice(error instanceof Error ? error.message : 'Chưa thể lưu dữ liệu khôi phục.');
    } finally {
      setTransferBusy(false);
    }
  };

  useEffect(() => {
    if (!ready || Platform.OS === 'web') return;
    let live = true;
    const refresh = () => {
      void (async () => {
        try {
          const count = await syncNotifications(memorials, personal.reminders);
          if (live) setNativeStatus(`Đã lập lịch ${count} thông báo sắp tới.`);
        } catch (error) {
          if (live) setNativeStatus(error instanceof Error ? error.message : 'Chưa đồng bộ được nhắc lịch.');
        }
        await refreshWidgets().catch(() => {});
      })();
    };
    refresh();
    const listener = AppState.addEventListener('change', state => {
      if (state === 'active') refresh();
    });
    return () => {
      live = false;
      listener.remove();
    };
  }, [ready, memorials, personal.reminders, dateKey(today)]);

  useEffect(() => listenNotifications(route => { navigate(route); setDate(todayVietnam()); }), []);

  useEffect(() => {
    const handle = (url: string | null) => {
      if (url?.startsWith('lichamduong://today')) {
        navigate('today');
        setDate(todayVietnam());
      }
    };
    void Linking.getInitialURL().then(handle);
    const listener = Linking.addEventListener('url', e => handle(e.url));
    return () => listener.remove();
  }, []);

  const handleOpenQuote = (item: DailyContemplation) => {
    if (item.book === 'zhuangzi') {
      setZhuangziChapter(zhuangziChapters[item.chapter - 1] ?? zhuangziChapters[0]);
    } else {
      setChapter(chapters[item.chapter - 1] ?? chapters[0]);
    }
  };

  return (
    <AudioPlayerProvider
      initialVoice={personal.preferredVoice ?? 'nam-minh'}
      onVoiceChange={nextVoice => {
        void persistPersonal(p => ({ ...p, preferredVoice: nextVoice })).catch(() => {});
      }}
      onBookChapterChange={(b, num) => {
        if (b === 'zhuangzi' && zhuangziChapterRef.current) {
          setZhuangziChapter(zhuangziChapters[num - 1] ?? zhuangziChapters[0]);
        } else if (b === 'tao' && chapterRef.current) {
          setChapter(chapters[num - 1] ?? chapters[0]);
        }
      }}
    >
      <View style={[styles.background, isTablet && { backgroundColor: C.bg }]}>
      <StatusBar style="dark" />
      <View
        style={[
          styles.app,
          {
            maxWidth: isWideTablet ? '100%' : isTablet ? 780 : 520,
            flexDirection: isWideTablet ? 'row' : 'column',
            paddingTop: isWideTablet ? 0 : Math.max(inset.top, Platform.OS === 'web' ? 12 : 0),
          },
        ]}
      >
        {isWideTablet && (
          <View
            style={[
              styles.rail,
              {
                paddingTop: Math.max(inset.top, Platform.OS === 'web' ? 16 : 12),
                paddingBottom: Math.max(inset.bottom, 16),
                paddingLeft: Math.max(inset.left, 8),
              },
            ]}
          >
            <Image source={require('./assets/logo-ui.webp')} style={{ width: 44, height: 44, borderRadius: 12, marginBottom: 14 }} />
            <View style={{ flex: 1, width: '100%', gap: 8, alignItems: 'center' }}>
              {TABS.map(t => (
                <Pressable
                  accessibilityRole="tab"
                  accessibilityLabel={t.title}
                  accessibilityState={{ selected: t.id === tab }}
                  aria-selected={t.id === tab}
                  onPress={() => navigate(t.id)}
                  key={t.id}
                  style={styles.railTab}
                >
                  <View style={[styles.railIcon, t.id === tab && { backgroundColor: C.pale }]}>
                    <Icon name={t.id === tab ? t.activeIcon : t.icon} size={22} color={t.id === tab ? C.green : '#818A7B'} />
                  </View>
                  <Text style={{ fontSize: 11, fontWeight: t.id === tab ? '700' : '500', color: t.id === tab ? C.green : C.muted, textAlign: 'center' }}>
                    {t.title}
                  </Text>
                </Pressable>
              ))}
            </View>
            <IconButton name="information-circle-outline" label="Thông tin ứng dụng" onPress={() => setInfo(true)} />
          </View>
        )}
        <View
          style={{
            flex: 1,
            minWidth: 0,
            paddingTop: isWideTablet ? Math.max(inset.top, Platform.OS === 'web' ? 12 : 0) : 0,
          }}
        >
        <View
          style={[
            styles.header,
            isTablet && { paddingHorizontal: 28 },
            isWideTablet && { paddingHorizontal: 32, paddingBottom: 10 },
          ]}
        >
          <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10 }}>
            {!isWideTablet && (
              <Image source={require('./assets/logo-ui.webp')} style={{ width: 37, height: 37, borderRadius: 10 }} />
            )}
            <View style={{ flexShrink: 1 }}>
              <Text numberOfLines={1} style={styles.brand}>Lịch Âm Dương 2027 – Đạo Gia</Text>
              <Text numberOfLines={1} style={styles.tagline}>NẾP VIỆT · LÃO TRANG TRONG TỪNG NGÀY</Text>
            </View>
          </View>
          {!isWideTablet && (
            <IconButton name="information-circle-outline" label="Thông tin ứng dụng" onPress={() => setInfo(true)} />
          )}
        </View>
        {!!storageError && (
          <View style={{ backgroundColor: C.peach, padding: 12, gap: 7 }}>
            <Text style={s.error}>{storageError}</Text>
            <Button
              secondary
              onPress={() => {
                void load();
              }}
            >
              Thử đọc lại dữ liệu
            </Button>
          </View>
        )}
        <ScrollView
          ref={scroll}
          contentContainerStyle={[
            styles.content,
            isTablet && { paddingHorizontal: 28 },
            isWideTablet && { maxWidth: 1120, width: '100%', alignSelf: 'center', paddingHorizontal: 32, gap: 20 },
          ]}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          {tab === 'today' && (
            <HomeScreen
              date={date}
              today={today}
              hour={hour}
              dailyBookMode={personal.dailyBookMode ?? 'both'}
              onDate={d => {
                setDate(d);
                scroll.current?.scrollTo({ y: 0, animated: true });
              }}
              onJump={() => setCalendarTool('jump')}
              onCalendar={() => navigate('month')}
              onMemorials={() => navigate('memorials')}
              onQuote={handleOpenQuote}
              onOpenMaiHoa={() => setMaiHoaOpen(true)}
              memorials={memorials}
            />
          )}
          {tab === 'month' && (
            <MonthScreen
              date={date}
              today={today}
              onDate={setDate}
              onViewDay={() => navigate('today')}
              onJump={() => setCalendarTool('jump')}
              onConvert={() => setCalendarTool('convert')}
              memorials={memorials}
            />
          )}
          {tab === 'memorials' && (
            <MemorialScreen
              memorials={memorials}
              today={today}
              onEdit={m => setEditor(m)}
              onPlan={(memorial, year) => setPlanner({ memorial, year })}
              onAdd={() => setEditor('new')}
              ready={ready}
            />
          )}
          {tab === 'mindfulness' && (
            <MindfulnessScreen
              personal={personal}
              onChapter={setChapter}
              onZhuangziChapter={setZhuangziChapter}
              onOpenBookReader={setBookReader}
            />
          )}
          {tab === 'explore' && (
            <ExploreScreen
              onMindfulness={() => navigate('mindfulness')}
              personal={personal}
              onPersonal={persistPersonal}
              nativeStatus={nativeStatus}
              onConvert={() => setCalendarTool('convert')}
              onOpenMaiHoa={() => setMaiHoaOpen(true)}
              onBackup={() => {
                void backup();
              }}
              onRestore={() => {
                void restore();
              }}
              onInfo={() => setInfo(true)}
              ready={ready}
              busy={transferBusy}
            />
          )}
        </ScrollView>
        {!!notice && (
          <View accessibilityRole="alert" style={styles.toast}>
            <Text style={{ color: '#fff', fontSize: 13, lineHeight: 20, flex: 1 }}>{notice}</Text>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Đóng thông báo"
              onPress={() => setNotice('')}
              style={{ padding: 9 }}
            >
              <Icon name="close" color="#fff" size={18} />
            </Pressable>
          </View>
        )}
        <MiniAudioPlayer
          onOpenCurrent={(b, num) => {
            if (b === 'zhuangzi') {
              setZhuangziChapter(zhuangziChapters[num - 1] ?? zhuangziChapters[0]);
            } else {
              setChapter(chapters[num - 1] ?? chapters[0]);
            }
          }}
        />
        {!isWideTablet && (
          <View style={[styles.tabs, { paddingBottom: Math.max(inset.bottom, 13) }]}>
            {TABS.map(t => (
              <Pressable
                accessibilityRole="tab"
                accessibilityLabel={t.title}
                accessibilityState={{ selected: t.id === tab }}
                aria-selected={t.id === tab}
                onPress={() => navigate(t.id)}
                key={t.id}
                style={styles.tab}
              >
                <View style={[styles.tabIcon, t.id === tab && { backgroundColor: C.pale }]}>
                  <Icon name={t.id === tab ? t.activeIcon : t.icon} size={22} color={t.id === tab ? C.green : '#818A7B'} />
                </View>
                <Text style={{ fontSize: 10, fontWeight: t.id === tab ? '700' : '500', color: t.id === tab ? C.green : C.muted }}>
                  {t.title}
                </Text>
              </Pressable>
            ))}
          </View>
        )}
        </View>
        {editor !== null && (
          <MemorialEditor value={editor === 'new' ? null : editor} onSave={save} onDelete={remove} onClose={() => setEditor(null)} />
        )}
        {planner && <MemorialPlanner memorial={planner.memorial} year={planner.year} onSave={save} onClose={() => setPlanner(null)} />}
        {chapter && (
          <ChapterReader
            chapter={chapter}
            personal={personal}
            onChange={persistPersonal}
            onClose={() => setChapter(null)}
            onSelectChapter={setChapter}
          />
        )}
        {zhuangziChapter && (
          <ZhuangziChapterReader
            chapter={zhuangziChapter}
            personal={personal}
            onChange={persistPersonal}
            onClose={() => setZhuangziChapter(null)}
            onSelectChapter={setZhuangziChapter}
          />
        )}
        {maiHoaOpen && (
          <MaiHoaModal date={date} initialHour={hour} onClose={() => setMaiHoaOpen(false)} />
        )}
        {bookReader && (
          <BookReaderModal
            book={bookReader}
            initialChapter={
              bookReader === 'tao'
                ? personal.readingProgress?.tao ?? 1
                : personal.readingProgress?.zhuangzi ?? 1
            }
            onProgress={(b, num) => {
              void persistPersonal(p => ({
                ...p,
                readingProgress: { ...(p.readingProgress ?? {}), [b]: num },
              })).catch(() => {});
            }}
            onClose={() => setBookReader(null)}
          />
        )}
        {calendarTool && (
          <CalendarTool
            kind={calendarTool}
            date={date}
            onClose={() => setCalendarTool(null)}
            onSelect={d => {
              setDate(d);
              navigate('today');
            }}
          />
        )}
        <Sheet visible={info} title="Về Lịch Âm Dương 2027 – Đạo Gia" onClose={() => setInfo(false)}>
          <Image source={require('./assets/logo-ui.webp')} style={{ width: 150, height: 150, alignSelf: 'center', borderRadius: 32 }} />
          <Text style={[s.title, { textAlign: 'center' }]}>Lịch Âm Dương 2027 – Đạo Gia</Text>
          <Text style={[s.body, { textAlign: 'center' }]}>Gìn giữ nếp Việt · Phiên bản 1.1.5</Text>
          <Card>
            <Text style={s.bodyStrong}>Lịch Việt Nam & Tiết lệ Đạo Gia · 1900–2100</Text>
            <Text style={s.body}>
              Âm lịch được tính từ điểm sóc và trung khí thiên văn với múi giờ cố định UTC+7, kèm bảng 60 Hoa Giáp Ngũ Hành Nạp Âm, Tam Nguyên, Ngũ Lạp, Bát Tiết, 12 Tích Quái theo tháng, 60 Quẻ Trực Nhật theo ngày, Lập quẻ Mai Hoa 64 quẻ và nhịp dưỡng sinh theo 12 canh giờ mang tính tham khảo văn hóa.
            </Text>
            <Text style={s.bodyStrong}>Đạo Đức Kinh (81) & Nam Hoa Kinh (33)</Text>
            <Text style={s.body}>
              Đạo Đức Kinh gồm 81 chương bản Vương Bật kèm thơ 4 câu, phiên âm Hán Việt, dịch nghĩa, điển tích, 81 tranh minh họa và chú giải Ngô Tất Tố – Nguyễn Đức Tịnh (1942). Nam Hoa Kinh (Trang Tử) gồm trọn bộ 7 Nội thiên, 15 Ngoại thiên và 11 Tạp thiên với thơ 8 câu lục bát, 92 điển tích, 33 tranh thủy mặc và nguyên văn dịch mới trọn vẹn từ nguyên tác chữ Hán Quách Tượng.
            </Text>
            <Text style={s.bodyStrong}>Giọng đọc Nam - Vi & Nữ - Vi</Text>
            <Text style={s.body}>
              Tích hợp mô hình giọng đọc mới Giọng Nam - Vi và Giọng Nữ - Vi xử lý trực tiếp trên thiết bị để đọc cả bản tóm tắt lẫn nguyên văn không cần kết nối mạng và không thu thập dữ liệu.
            </Text>
            <Text style={s.bodyStrong}>Ngày giỗ & quyền riêng tư</Text>
            <Text style={s.body}>
              Không cần tài khoản. Toàn bộ ngày giỗ và ghi chú được lưu cục bộ trên máy với tính năng sao lưu/khôi phục chủ động qua tệp JSON.
            </Text>
          </Card>
          <Button
            secondary
            onPress={() => {
              void Linking.openURL('https://github.com/cosinekitty/astronomy').catch(() => {});
            }}
          >
            Nguồn tính toán thiên văn
          </Button>
          <Button
            secondary
            onPress={() => {
              void Linking.openURL(TAO_SOURCE).catch(() => {});
            }}
          >
            Nguyên văn Đạo Đức Kinh (Wikisource)
          </Button>
          <Button
            secondary
            onPress={() => {
              void Linking.openURL(ZHUANGZI_SOURCE).catch(() => {});
            }}
          >
            Nguyên văn Nam Hoa Kinh (Wikisource)
          </Button>
        </Sheet>
        <Sheet
          visible={pendingImport !== null}
          title="Khôi phục dữ liệu"
          onClose={() => {
            if (!transferBusy) setPendingImport(null);
          }}
        >
          <Text style={s.body}>
            Tệp có {pendingImport?.memorials.length ?? 0} ngày giỗ,{' '}
            {Object.keys(pendingImport?.personal.notes ?? {}).length +
              Object.keys(pendingImport?.personal.zhuangziNotes ?? {}).length}{' '}
            ghi chú và{' '}
            {(pendingImport?.personal.favorites.length ?? 0) +
              (pendingImport?.personal.zhuangziFavorites?.length ?? 0)}{' '}
            bài đánh dấu. Nội dung đã có được giữ nguyên; chỉ bổ sung dữ liệu mới.
          </Text>
          <Button
            onPress={() => {
              void confirmImport();
            }}
            disabled={transferBusy}
          >
            Bổ sung vào danh sách
          </Button>
          <Button secondary onPress={() => setPendingImport(null)} disabled={transferBusy}>
            Hủy
          </Button>
        </Sheet>
      </View>
    </View>
    </AudioPlayerProvider>
  );
}

const styles = StyleSheet.create({
  background: { flex: 1, backgroundColor: '#E4E9DE', alignItems: 'center' },
  app: { width: '100%', maxWidth: 520, flex: 1, backgroundColor: C.bg },
  header: { paddingHorizontal: 21, paddingTop: 7, paddingBottom: 17, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  brand: { fontSize: 16, fontWeight: '700', color: C.ink, letterSpacing: -0.3 },
  tagline: { fontSize: 7, letterSpacing: 1.7, fontWeight: '600', color: C.muted, marginTop: 4 },
  content: { paddingHorizontal: 21, paddingTop: 8, paddingBottom: 28, gap: 17 },
  tabs: { borderTopWidth: 1, borderColor: '#E6E8DC', backgroundColor: '#FFFEF9', flexDirection: 'row', paddingTop: 9, paddingHorizontal: 8 },
  tab: { flex: 1, alignItems: 'center', gap: 4, minHeight: 50 },
  tabIcon: { paddingHorizontal: 19, paddingVertical: 6, borderRadius: 16 },
  rail: { width: 96, borderRightWidth: 1, borderColor: '#E6E8DC', backgroundColor: '#FFFEF9', alignItems: 'center', paddingHorizontal: 8 },
  railTab: { width: '100%', alignItems: 'center', gap: 4, minHeight: 58, justifyContent: 'center', paddingVertical: 6 },
  railIcon: { width: 56, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center' },
  toast: { position: 'absolute', bottom: 95, left: 16, right: 16, backgroundColor: C.ink, borderRadius: 16, padding: 14, flexDirection: 'row', alignItems: 'center', gap: 5, zIndex: 10 },
});
