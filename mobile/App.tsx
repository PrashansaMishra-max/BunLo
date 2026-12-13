import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import {
  fetchCourseOverview,
  fetchServerHealth,
  fetchStudentsPage,
  toggleServerFailureMode,
} from './src/api/client';
import { AskClassScreen } from './src/components/AskClassScreen';
import { GradebookScreen } from './src/components/GradebookScreen';
import { NetworkBanner } from './src/components/NetworkBanner';
import { OverviewScreen } from './src/components/OverviewScreen';
import { StudentDetailScreen } from './src/components/StudentDetailScreen';
import { COLORS } from './src/theme';
import {
  ChatAction,
  ChatMessage,
  CourseOverviewData,
  GradebookFilterState,
  GradedItem,
  StudentListItem,
} from './src/types';

type TabName = 'overview' | 'gradebook' | 'ask';

const DEFAULT_FILTER: GradebookFilterState = {
  mode: 'students',
  filterChip: 'all',
  maxPercent: null,
  itemId: 'q1',
  itemStatus: 'all',
  searchQuery: '',
  sortBy: 'name_asc',
  aiFilterLabel: null,
};

export default function App() {
  const [activeTab, setActiveTab] = useState<TabName>('overview');

  // Overview state
  const [overviewData, setOverviewData] = useState<CourseOverviewData | null>(null);
  const [overviewLoading, setOverviewLoading] = useState(true);

  // Paginated students state (20/page)
  const [students, setStudents] = useState<StudentListItem[]>([]);
  const [items, setItems] = useState<GradedItem[]>([]);
  const [loadedPage, setLoadedPage] = useState(0);
  const [totalStudents, setTotalStudents] = useState(45);
  const [hasMorePages, setHasMorePages] = useState(true);
  const [loadingPage, setLoadingPage] = useState(false);
  const [pageError, setPageError] = useState<string | null>(null);

  // Network & failure-mode tracking
  const [lastSyncAt, setLastSyncAt] = useState<string | null>(null);
  const [lastError, setLastError] = useState<string | null>(null);
  const [fromCache, setFromCache] = useState(false);
  const [serverFailureMode, setServerFailureMode] = useState<'normal' | 'high'>('normal');

  // Gradebook filter & navigation
  const [filter, setFilter] = useState<GradebookFilterState>(DEFAULT_FILTER);
  const [selectedStudent, setSelectedStudent] = useState<StudentListItem | null>(null);
  const [cameFromChat, setCameFromChat] = useState(false);

  // Chat history
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);

  const loadingAllRef = useRef(false);

  const loadHealth = useCallback(async () => {
    try {
      const h = await fetchServerHealth();
      setServerFailureMode(h.failureMode);
    } catch {
      // Ignore if unreachable
    }
  }, []);

  const loadOverview = useCallback(async () => {
    setOverviewLoading(true);
    const res = await fetchCourseOverview();
    if (res.data) {
      setOverviewData(res.data);
      if (res.data.items?.length) {
        setItems(res.data.items);
      }
    }
    if (res.savedAt) setLastSyncAt(res.savedAt);
    setFromCache(res.fromCache);
    setLastError(res.error);
    setOverviewLoading(false);
  }, []);

  const loadStudentPage = useCallback(async (pageToLoad: number, replace = false) => {
    setLoadingPage(true);
    setPageError(null);
    const res = await fetchStudentsPage(pageToLoad);
    if (res.data) {
      const payload = res.data;
      if (payload.items?.length) setItems(payload.items);
      setTotalStudents(payload.total);
      setHasMorePages(payload.hasMore);
      setLoadedPage(payload.page);

      setStudents((prev) => {
        const base = replace ? [] : prev;
        const map = new Map<string, StudentListItem>();
        for (const s of base) map.set(s.id, s);
        for (const s of payload.students) map.set(s.id, s);
        return Array.from(map.values());
      });

      if (res.savedAt) setLastSyncAt(res.savedAt);
      setFromCache(res.fromCache);
      setLastError(res.error ?? null);
    } else if (res.error) {
      setPageError(res.error);
      setLastError(res.error);
    }
    setLoadingPage(false);
  }, []);

  const refreshAll = useCallback(async () => {
    await Promise.all([loadHealth(), loadOverview(), loadStudentPage(1, true)]);
  }, [loadHealth, loadOverview, loadStudentPage]);

  useEffect(() => {
    refreshAll();
  }, [refreshAll]);

  // Fetch remaining pages in order when a filter/search needs full-class coverage
  const ensureAllPagesLoaded = useCallback(async (): Promise<StudentListItem[]> => {
    if (loadingAllRef.current || !hasMorePages) return students;
    loadingAllRef.current = true;
    setLoadingPage(true);
    setPageError(null);

    let accumulated = [...students];
    try {
      let next = loadedPage + 1;
      let more: boolean = hasMorePages;
      while (more && next <= 3) {
        const res = await fetchStudentsPage(next);
        if (!res.data) {
          if (res.error) {
            setPageError(res.error);
            setLastError(res.error);
          }
          break;
        }
        const payload = res.data;
        const map = new Map<string, StudentListItem>();
        for (const s of accumulated) map.set(s.id, s);
        for (const s of payload.students) map.set(s.id, s);
        accumulated = Array.from(map.values());

        setStudents(accumulated);
        setLoadedPage(payload.page);
        setHasMorePages(payload.hasMore);
        if (res.savedAt) setLastSyncAt(res.savedAt);
        setFromCache(res.fromCache);
        if (res.error) setLastError(res.error);

        more = payload.hasMore;
        next += 1;
      }
    } finally {
      loadingAllRef.current = false;
      setLoadingPage(false);
    }
    return accumulated;
  }, [hasMorePages, loadedPage, students]);

  const handleNavigateGradebook = useCallback(
    (partialFilter: Partial<GradebookFilterState>) => {
      setSelectedStudent(null);
      setCameFromChat(false);
      setFilter((prev) => ({ ...prev, ...partialFilter }));
      setActiveTab('gradebook');
      if (hasMorePages) {
        ensureAllPagesLoaded();
      }
    },
    [hasMorePages, ensureAllPagesLoaded]
  );

  const handleToggleFailureMode = async (mode: 'normal' | 'high') => {
    const res = await toggleServerFailureMode(mode);
    setServerFailureMode(res.failureMode);
  };

  const handleExecuteChatAction = useCallback(
    async (action: ChatAction) => {
      if (action.type === 'FILTER_GRADEBOOK') {
        setSelectedStudent(null);
        setCameFromChat(true);
        setFilter((prev) => ({
          ...prev,
          mode: action.mode,
          filterChip: action.filterChip,
          maxPercent: action.maxPercent,
          itemId: action.itemId || prev.itemId,
          itemStatus: action.itemStatus || 'all',
          searchQuery: action.searchQuery || '',
          sortBy: action.sortBy || 'name_asc',
          aiFilterLabel: action.label,
        }));
        setActiveTab('gradebook');
        if (hasMorePages) {
          ensureAllPagesLoaded();
        }
        return;
      }

      if (action.type === 'OPEN_STUDENT') {
        let target = students.find((s) => s.id === action.studentId) || null;
        if (!target && hasMorePages) {
          const all = await ensureAllPagesLoaded();
          target = all.find((s) => s.id === action.studentId) || null;
        }
        if (target) {
          setSelectedStudent(target);
        }
        return;
      }

      if (action.type === 'NAVIGATE_OVERVIEW') {
        setSelectedStudent(null);
        setActiveTab('overview');
      }
    },
    [students, hasMorePages, ensureAllPagesLoaded]
  );

  return (
    <SafeAreaProvider>
      <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
        <StatusBar style="dark" />

        {/* Persistent Top Header */}
        <View style={styles.appHeader}>
          <View>
            <Text style={styles.appHeaderTitle}>Scholera · CS 240</Text>
            <Text style={styles.appHeaderSub}>Mobile Course Dashboard</Text>
          </View>
        </View>

        <NetworkBanner
          lastSyncAt={lastSyncAt}
          lastError={lastError}
          fromCache={fromCache}
          serverFailureMode={serverFailureMode}
          onRetryAll={refreshAll}
          onToggleFailureMode={handleToggleFailureMode}
          onUrlChanged={refreshAll}
        />

        {/* Main Content */}
        <View style={styles.body}>
          {selectedStudent ? (
            <StudentDetailScreen
              studentSummary={selectedStudent}
              items={items}
              onBack={() => setSelectedStudent(null)}
            />
          ) : activeTab === 'overview' ? (
            <OverviewScreen
              data={overviewData}
              loading={overviewLoading}
              onRefresh={refreshAll}
              onNavigateGradebook={handleNavigateGradebook}
            />
          ) : activeTab === 'gradebook' ? (
            <GradebookScreen
              students={students}
              items={items}
              totalStudents={totalStudents}
              hasMorePages={hasMorePages}
              loadingPage={loadingPage}
              pageError={pageError}
              filter={filter}
              cameFromChat={cameFromChat}
              onChangeFilter={(next) => {
                setFilter((prev) => ({ ...prev, ...next }));
                if (
                  hasMorePages &&
                  (next.filterChip || next.searchQuery || next.mode === 'by_item')
                ) {
                  ensureAllPagesLoaded();
                }
              }}
              onResetFilter={() => {
                setCameFromChat(false);
                setFilter(DEFAULT_FILTER);
              }}
              onLoadMore={() => {
                if (hasMorePages && !loadingPage) {
                  loadStudentPage(loadedPage + 1, false);
                }
              }}
              onRefresh={() => loadStudentPage(1, true)}
              onOpenStudent={(stu) => setSelectedStudent(stu)}
              onBackToChat={() => {
                setCameFromChat(false);
                setActiveTab('ask');
              }}
            />
          ) : (
            <AskClassScreen
              messages={chatMessages}
              onAppendMessage={(m) => setChatMessages((prev) => [...prev, m])}
              onExecuteAction={handleExecuteChatAction}
            />
          )}
        </View>

        {/* Bottom Navigation Bar (wraps cleanly at huge text size) */}
        {!selectedStudent ? (
          <View style={styles.tabBar}>
            {(
              [
                { id: 'overview', label: 'Overview' },
                { id: 'gradebook', label: 'Gradebook' },
                { id: 'ask', label: 'Ask Class' },
              ] as Array<{ id: TabName; label: string }>
            ).map((tab) => {
              const active = activeTab === tab.id;
              return (
                <Pressable
                  key={tab.id}
                  onPress={() => setActiveTab(tab.id)}
                  style={[styles.tabBtn, active && styles.tabBtnActive]}
                  accessibilityRole="tab"
                  accessibilityState={{ selected: active }}
                >
                  <Text style={[styles.tabText, active && styles.tabTextActive]}>
                    {tab.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        ) : null}
      </SafeAreaView>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: COLORS.surface },
  appHeader: {
    paddingHorizontal: 14,
    paddingVertical: 10,
    backgroundColor: COLORS.surface,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  appHeaderTitle: { fontSize: 18, fontWeight: '800', color: COLORS.text },
  appHeaderSub: { fontSize: 12, color: COLORS.textSecondary },
  body: { flex: 1, backgroundColor: COLORS.bg },
  tabBar: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    backgroundColor: COLORS.surface,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
    paddingHorizontal: 8,
    paddingVertical: 6,
    gap: 6,
  },
  tabBtn: {
    flexGrow: 1,
    minWidth: 92,
    minHeight: 44,
    borderRadius: 10,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 8,
    paddingVertical: 8,
  },
  tabBtnActive: {
    backgroundColor: COLORS.primarySoft,
  },
  tabText: {
    fontSize: 14,
    fontWeight: '600',
    color: COLORS.textSecondary,
    textAlign: 'center',
  },
  tabTextActive: {
    color: COLORS.primaryText,
    fontWeight: '800',
  },
});
