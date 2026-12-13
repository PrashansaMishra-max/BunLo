import React, { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import {
  GradebookFilterState,
  GradedItem,
  ItemStatusFilter,
  StudentFilterChip,
  StudentListItem,
  StudentSortBy,
} from '../types';
import { COLORS, getGradeTone, getScoreStatusStyle } from '../theme';

interface GradebookScreenProps {
  students: StudentListItem[];
  items: GradedItem[];
  totalStudents: number;
  hasMorePages: boolean;
  loadingPage: boolean;
  pageError: string | null;
  filter: GradebookFilterState;
  cameFromChat: boolean;
  onChangeFilter: (next: Partial<GradebookFilterState>) => void;
  onResetFilter: () => void;
  onLoadMore: () => void;
  onRefresh: () => void;
  onOpenStudent: (student: StudentListItem) => void;
  onBackToChat: () => void;
}

const FILTER_CHIPS: Array<{ id: StudentFilterChip; label: string }> = [
  { id: 'all', label: 'All' },
  { id: 'at_risk', label: 'At Risk <70%' },
  { id: 'below_60', label: '<60%' },
  { id: 'missing', label: 'Has Missing' },
  { id: 'late', label: 'Has Late' },
  { id: 'not_graded', label: 'Ungraded' },
];

const SORT_OPTIONS: Array<{ id: StudentSortBy; label: string }> = [
  { id: 'name_asc', label: 'Name A–Z' },
  { id: 'grade_asc', label: 'Grade Low→High' },
  { id: 'grade_desc', label: 'Grade High→Low' },
  { id: 'missing_desc', label: 'Most Missing' },
];

const ITEM_STATUS_CHIPS: Array<{ id: ItemStatusFilter; label: string }> = [
  { id: 'all', label: 'All' },
  { id: 'missing', label: 'Missing' },
  { id: 'late', label: 'Late' },
  { id: 'not_graded', label: 'Not Graded' },
  { id: 'graded', label: 'Graded' },
];

export function GradebookScreen({
  students,
  items,
  totalStudents,
  hasMorePages,
  loadingPage,
  pageError,
  filter,
  cameFromChat,
  onChangeFilter,
  onResetFilter,
  onLoadMore,
  onRefresh,
  onOpenStudent,
  onBackToChat,
}: GradebookScreenProps) {
  // Tracks which student+item pill is currently expanded inline (quick-peek)
  const [peeked, setPeeked] = useState<{ studentId: string; itemId: string } | null>(null);

  const selectedItem = useMemo(
    () => items.find((it) => it.id === filter.itemId) || items[0] || null,
    [items, filter.itemId]
  );

  const filteredStudents = useMemo(() => {
    let list = [...students];

    if (filter.searchQuery.trim()) {
      const q = filter.searchQuery.trim().toLowerCase();
      list = list.filter(
        (s) =>
          s.name.toLowerCase().includes(q) || s.studentNumber.toLowerCase().includes(q)
      );
    }

    if (filter.mode === 'students') {
      if (typeof filter.maxPercent === 'number') {
        list = list.filter(
          (s) => s.overallPercent !== null && s.overallPercent < filter.maxPercent!
        );
      } else if (filter.filterChip === 'at_risk') {
        list = list.filter((s) => s.overallPercent !== null && s.overallPercent < 70);
      } else if (filter.filterChip === 'below_60') {
        list = list.filter((s) => s.overallPercent !== null && s.overallPercent < 60);
      } else if (filter.filterChip === 'missing') {
        list = list.filter((s) => s.counts.missing > 0);
      } else if (filter.filterChip === 'late') {
        list = list.filter((s) => s.counts.late > 0);
      } else if (filter.filterChip === 'not_graded') {
        list = list.filter((s) => s.counts.notGraded > 0);
      }
    } else if (selectedItem && filter.itemStatus !== 'all') {
      list = list.filter((s) => s.scores[selectedItem.id]?.status === filter.itemStatus);
    }

    if (filter.sortBy === 'grade_asc') {
      list.sort((a, b) => (a.overallPercent ?? 999) - (b.overallPercent ?? 999));
    } else if (filter.sortBy === 'grade_desc') {
      list.sort((a, b) => (b.overallPercent ?? -1) - (a.overallPercent ?? -1));
    } else if (filter.sortBy === 'missing_desc') {
      list.sort((a, b) => b.counts.missing - a.counts.missing);
    } else {
      list.sort((a, b) => a.name.localeCompare(b.name));
    }

    return list;
  }, [students, filter, selectedItem]);

  const cycleSort = () => {
    const idx = SORT_OPTIONS.findIndex((o) => o.id === filter.sortBy);
    const next = SORT_OPTIONS[(idx + 1) % SORT_OPTIONS.length];
    onChangeFilter({ sortBy: next.id });
  };

  const activeSortLabel =
    SORT_OPTIONS.find((o) => o.id === filter.sortBy)?.label || 'Name A–Z';

  const renderHeaderControls = () => (
    <View style={styles.controlsWrap}>
      {filter.aiFilterLabel ? (
        <View style={styles.aiBanner}>
          <View style={styles.aiBannerLeft}>
            <Text style={styles.aiBannerTitle}>Ask the Class: {filter.aiFilterLabel}</Text>
          </View>
          <View style={styles.aiBannerBtns}>
            {cameFromChat ? (
              <Pressable onPress={onBackToChat} style={styles.aiBtnSecondary}>
                <Text style={styles.aiBtnSecondaryText}>Back to Chat</Text>
              </Pressable>
            ) : null}
            <Pressable onPress={onResetFilter} style={styles.aiBtnClear}>
              <Text style={styles.aiBtnClearText}>Clear</Text>
            </Pressable>
          </View>
        </View>
      ) : null}

      {/* Mode Switcher: By Student vs By Item */}
      <View style={styles.modeSwitcher}>
        <Pressable
          onPress={() => onChangeFilter({ mode: 'students' })}
          style={[styles.modeTab, filter.mode === 'students' && styles.modeTabActive]}
          accessibilityRole="button"
        >
          <Text
            style={[
              styles.modeTabText,
              filter.mode === 'students' && styles.modeTabTextActive,
            ]}
          >
            By Student
          </Text>
        </Pressable>
        <Pressable
          onPress={() => onChangeFilter({ mode: 'by_item' })}
          style={[styles.modeTab, filter.mode === 'by_item' && styles.modeTabActive]}
          accessibilityRole="button"
        >
          <Text
            style={[
              styles.modeTabText,
              filter.mode === 'by_item' && styles.modeTabTextActive,
            ]}
          >
            By Item (Pivot)
          </Text>
        </Pressable>
      </View>

      {/* Search + Sort Row */}
      <View style={styles.searchSortRow}>
        <TextInput
          value={filter.searchQuery}
          onChangeText={(text) => onChangeFilter({ searchQuery: text })}
          placeholder="Search student or ID..."
          placeholderTextColor={COLORS.textMuted}
          style={styles.searchInput}
          accessibilityLabel="Search students by name or ID"
        />
        <Pressable
          onPress={cycleSort}
          style={styles.sortBtn}
          accessibilityRole="button"
          accessibilityLabel={`Sort order: ${activeSortLabel}. Tap to change.`}
        >
          <Text style={styles.sortBtnText}>{activeSortLabel}</Text>
        </Pressable>
      </View>

      {/* Filter Chips */}
      {filter.mode === 'students' ? (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.chipRow}
        >
          {FILTER_CHIPS.map((chip) => {
            const active = !filter.maxPercent && filter.filterChip === chip.id;
            return (
              <Pressable
                key={chip.id}
                onPress={() =>
                  onChangeFilter({
                    filterChip: chip.id,
                    maxPercent: null,
                    aiFilterLabel: null,
                  })
                }
                style={[styles.chip, active && styles.chipActive]}
                accessibilityRole="button"
              >
                <Text style={[styles.chipText, active && styles.chipTextActive]}>
                  {chip.label}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>
      ) : (
        <View style={styles.byItemSelector}>
          <View style={styles.itemPillWrap}>
            {items.map((it) => {
              const active = selectedItem?.id === it.id;
              return (
                <Pressable
                  key={it.id}
                  onPress={() => onChangeFilter({ itemId: it.id })}
                  style={[styles.itemSelectPill, active && styles.itemSelectPillActive]}
                  accessibilityRole="button"
                >
                  <Text
                    style={[
                      styles.itemSelectPillText,
                      active && styles.itemSelectPillTextActive,
                    ]}
                  >
                    {it.shortLabel}
                  </Text>
                </Pressable>
              );
            })}
          </View>
          {selectedItem ? (
            <Text style={styles.selectedItemTitle}>
              {selectedItem.title} (max {selectedItem.maxScore} pts · due {selectedItem.dueDate})
            </Text>
          ) : null}
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.chipRow}
          >
            {ITEM_STATUS_CHIPS.map((chip) => {
              const active = filter.itemStatus === chip.id;
              return (
                <Pressable
                  key={chip.id}
                  onPress={() => onChangeFilter({ itemStatus: chip.id })}
                  style={[styles.chip, active && styles.chipActive]}
                  accessibilityRole="button"
                >
                  <Text style={[styles.chipText, active && styles.chipTextActive]}>
                    {chip.label}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>
        </View>
      )}

      {/* Roster coverage status */}
      <View style={styles.rosterBar}>
        <Text style={styles.rosterText}>
          Showing {filteredStudents.length} match{filteredStudents.length === 1 ? '' : 'es'} (
          {students.length}/{totalStudents} loaded)
        </Text>
        {hasMorePages ? (
          <Pressable onPress={onLoadMore} style={styles.loadAllInline}>
            <Text style={styles.loadAllInlineText}>
              {loadingPage ? 'Loading...' : 'Load next 20'}
            </Text>
          </Pressable>
        ) : null}
      </View>
    </View>
  );

  const renderStudentCard = ({ item: student }: { item: StudentListItem }) => {
    const tone = getGradeTone(student.overallPercent);

    if (filter.mode === 'by_item' && selectedItem) {
      const sc = student.scores[selectedItem.id];
      const stStyle = getScoreStatusStyle(sc.status);

      return (
        <Pressable
          onPress={() => onOpenStudent(student)}
          style={styles.studentCard}
          accessibilityRole="button"
          accessibilityLabel={`${student.name}, ${stStyle.label}`}
        >
          <View style={styles.cardHeaderRow}>
            <View style={styles.studentIdentity}>
              <Text style={styles.studentName}>{student.name}</Text>
              <Text style={styles.studentMeta}>
                {student.studentNumber} · Overall{' '}
                {student.overallPercent !== null ? `${student.overallPercent}%` : '—'}
              </Text>
            </View>
            <View
              style={[
                styles.itemPivotBadge,
                { backgroundColor: stStyle.bg, borderColor: stStyle.border },
              ]}
            >
              <Text style={[styles.itemPivotBadgeText, { color: stStyle.text }]}>
                {sc.status === 'graded'
                  ? `${sc.effectiveScore}/${sc.maxScore} (${sc.effectivePercent}%)`
                  : sc.status === 'late'
                    ? `${sc.effectiveScore}/${sc.maxScore} · ${sc.daysLate}d late (-${sc.penaltyPercent}%)`
                    : sc.status === 'missing'
                      ? 'Missing (0 pts)'
                      : 'Not graded yet'}
              </Text>
            </View>
          </View>
        </Pressable>
      );
    }

    const activePeekItem =
      peeked?.studentId === student.id
        ? items.find((i) => i.id === peeked.itemId) || null
        : null;
    const activePeekScore =
      activePeekItem ? student.scores[activePeekItem.id] : null;

    return (
      <View style={styles.studentCard}>
        {/* Tappable Header opens One Student */}
        <Pressable
          onPress={() => onOpenStudent(student)}
          style={styles.cardHeaderRow}
          accessibilityRole="button"
          accessibilityLabel={`Open ${student.name}, overall ${student.overallPercent ?? 'ungraded'} percent`}
        >
          <View style={styles.studentIdentity}>
            <Text style={styles.studentName}>{student.name}</Text>
            <Text style={styles.studentMeta}>
              {student.studentNumber} · {student.section}
            </Text>
          </View>

          <View style={[styles.gradeBadge, { backgroundColor: tone.bg, borderColor: tone.border }]}>
            <Text style={[styles.gradeBadgeText, { color: tone.text }]}>
              {student.overallPercent !== null ? `${student.overallPercent}%` : '—'} ·{' '}
              {student.letterGrade}
            </Text>
          </View>
        </Pressable>

        {/* Issue Summary Pills */}
        {(student.counts.missing > 0 ||
          student.counts.late > 0 ||
          student.counts.notGraded > 0) ? (
          <View style={styles.issueRow}>
            {student.counts.missing > 0 ? (
              <View style={[styles.issuePill, { backgroundColor: COLORS.dangerBg }]}>
                <Text style={[styles.issueText, { color: COLORS.dangerText }]}>
                  {student.counts.missing} missing
                </Text>
              </View>
            ) : null}
            {student.counts.late > 0 ? (
              <View style={[styles.issuePill, { backgroundColor: COLORS.warningBg }]}>
                <Text style={[styles.issueText, { color: COLORS.warningText }]}>
                  {student.counts.late} late
                </Text>
              </View>
            ) : null}
            {student.counts.notGraded > 0 ? (
              <View style={[styles.issuePill, { backgroundColor: COLORS.slateBg }]}>
                <Text style={[styles.issueText, { color: COLORS.slateText }]}>
                  {student.counts.notGraded} pending
                </Text>
              </View>
            ) : null}
          </View>
        ) : null}

        {/* 9-Item Micro-Grid: wraps gracefully at largest text size */}
        <View style={styles.microGrid}>
          {items.map((item) => {
            const sc = student.scores[item.id];
            const st = getScoreStatusStyle(sc.status);
            const isSelected =
              peeked?.studentId === student.id && peeked?.itemId === item.id;

            let valueText = 'PEND';
            if (sc.status === 'graded') {
              valueText = `${sc.effectiveScore}/${sc.maxScore}`;
            } else if (sc.status === 'late') {
              valueText = `${sc.effectiveScore}·L${sc.daysLate}`;
            } else if (sc.status === 'missing') {
              valueText = '0·MISS';
            }

            return (
              <Pressable
                key={item.id}
                onPress={() =>
                  setPeeked((prev) =>
                    prev?.studentId === student.id && prev?.itemId === item.id
                      ? null
                      : { studentId: student.id, itemId: item.id }
                  )
                }
                style={[
                  styles.microTile,
                  { backgroundColor: st.bg, borderColor: isSelected ? COLORS.primary : st.border },
                  isSelected && styles.microTileSelected,
                ]}
                accessibilityRole="button"
                accessibilityLabel={`${item.title}: ${st.label}`}
              >
                <Text style={[styles.microCode, { color: st.text }]}>{item.shortLabel}</Text>
                <Text style={[styles.microValue, { color: st.text }]}>{valueText}</Text>
              </Pressable>
            );
          })}
        </View>

        {/* Inline Quick-Peek for tapped item */}
        {activePeekItem && activePeekScore ? (
          <View style={styles.peekBox}>
            <Text style={styles.peekTitle}>{activePeekItem.title}</Text>
            <Text style={styles.peekBody}>
              {activePeekScore.status === 'graded'
                ? `Score: ${activePeekScore.effectiveScore}/${activePeekScore.maxScore} (${activePeekScore.effectivePercent}%)`
                : activePeekScore.status === 'late'
                  ? `Late (${activePeekScore.daysLate}d, -${activePeekScore.penaltyPercent}%): raw ${activePeekScore.rawScore}/${activePeekScore.maxScore} → ${activePeekScore.effectiveScore}/${activePeekScore.maxScore} (${activePeekScore.effectivePercent}%)`
                  : activePeekScore.status === 'missing'
                    ? 'Missing — counts as 0 toward grade.'
                    : 'Not graded yet — excluded from current grade.'}
            </Text>
            <Pressable
              onPress={() => onOpenStudent(student)}
              style={styles.peekProfileBtn}
            >
              <Text style={styles.peekProfileBtnText}>Open Full Student Profile →</Text>
            </Pressable>
          </View>
        ) : null}
      </View>
    );
  };

  const renderFooter = () => {
    if (pageError) {
      return (
        <View style={styles.footerErrorCard}>
          <Text style={styles.footerErrorTitle}>
            Couldn’t load next page of students ({pageError})
          </Text>
          <Text style={styles.footerErrorSub}>
            Loaded students remain available above.
          </Text>
          <Pressable onPress={onLoadMore} style={styles.footerRetryBtn}>
            <Text style={styles.footerRetryBtnText}>Retry Next Page</Text>
          </Pressable>
        </View>
      );
    }

    if (loadingPage) {
      return (
        <View style={styles.footerLoading}>
          <ActivityIndicator color={COLORS.primary} />
          <Text style={styles.footerLoadingText}>Loading students (20/page)...</Text>
        </View>
      );
    }

    if (hasMorePages) {
      return (
        <Pressable onPress={onLoadMore} style={styles.loadMoreBtn}>
          <Text style={styles.loadMoreBtnText}>
            Load More Students ({students.length} of {totalStudents})
          </Text>
        </Pressable>
      );
    }

    return (
      <Text style={styles.endText}>
        All {students.length} students loaded
      </Text>
    );
  };

  return (
    <View style={styles.container}>
      <FlatList
        data={filteredStudents}
        keyExtractor={(item) => item.id}
        renderItem={renderStudentCard}
        ListHeaderComponent={renderHeaderControls}
        ListFooterComponent={renderFooter}
        ListEmptyComponent={
          loadingPage ? undefined : (
            <View style={styles.emptyBox}>
              <Text style={styles.emptyText}>No students match this filter.</Text>
              <Pressable onPress={onResetFilter} style={styles.resetBtn}>
                <Text style={styles.resetBtnText}>Reset Filters</Text>
              </Pressable>
            </View>
          )
        }
        onRefresh={onRefresh}
        refreshing={loadingPage && students.length === 0}
        onEndReachedThreshold={0.35}
        onEndReached={() => {
          if (hasMorePages && !loadingPage && !pageError) {
            onLoadMore();
          }
        }}
        contentContainerStyle={styles.listContent}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.bg },
  listContent: { padding: 12, gap: 12, paddingBottom: 32 },
  controlsWrap: { gap: 10, marginBottom: 4 },
  aiBanner: {
    backgroundColor: COLORS.primarySoft,
    borderColor: '#93C5FD',
    borderWidth: 1,
    borderRadius: 12,
    padding: 10,
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  aiBannerLeft: { flexShrink: 1, flexGrow: 1 },
  aiBannerTitle: { fontSize: 13, fontWeight: '700', color: COLORS.primaryText },
  aiBannerBtns: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  aiBtnSecondary: {
    backgroundColor: COLORS.primary,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
  },
  aiBtnSecondaryText: { color: '#FFFFFF', fontSize: 12, fontWeight: '700' },
  aiBtnClear: {
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#93C5FD',
  },
  aiBtnClearText: { color: COLORS.primaryText, fontSize: 12, fontWeight: '700' },
  modeSwitcher: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    backgroundColor: COLORS.surfaceMuted,
    borderRadius: 12,
    padding: 4,
    gap: 4,
  },
  modeTab: {
    flexGrow: 1,
    minWidth: 120,
    minHeight: 42,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
  modeTabActive: {
    backgroundColor: COLORS.surface,
    shadowColor: '#000',
    shadowOpacity: 0.06,
    shadowRadius: 3,
    elevation: 1,
  },
  modeTabText: { fontSize: 14, fontWeight: '600', color: COLORS.textSecondary },
  modeTabTextActive: { color: COLORS.primaryText, fontWeight: '800' },
  searchSortRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  searchInput: {
    flexGrow: 1,
    minWidth: 180,
    minHeight: 44,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
    fontSize: 15,
    color: COLORS.text,
  },
  sortBtn: {
    minHeight: 44,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
    justifyContent: 'center',
  },
  sortBtnText: { fontSize: 13, fontWeight: '700', color: COLORS.text },
  chipRow: { gap: 8, paddingVertical: 2 },
  chip: {
    minHeight: 38,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 20,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    justifyContent: 'center',
  },
  chipActive: {
    backgroundColor: COLORS.primary,
    borderColor: COLORS.primary,
  },
  chipText: { fontSize: 13, fontWeight: '600', color: COLORS.textSecondary },
  chipTextActive: { color: '#FFFFFF', fontWeight: '700' },
  byItemSelector: { gap: 8 },
  itemPillWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  itemSelectPill: {
    minWidth: 48,
    minHeight: 38,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    alignItems: 'center',
    justifyContent: 'center',
  },
  itemSelectPillActive: {
    backgroundColor: COLORS.primary,
    borderColor: COLORS.primary,
  },
  itemSelectPillText: { fontSize: 13, fontWeight: '700', color: COLORS.text },
  itemSelectPillTextActive: { color: '#FFFFFF' },
  selectedItemTitle: { fontSize: 13, fontWeight: '600', color: COLORS.textSecondary },
  rosterBar: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  rosterText: { fontSize: 12, fontWeight: '600', color: COLORS.textMuted },
  loadAllInline: { paddingVertical: 4, paddingHorizontal: 8 },
  loadAllInlineText: { fontSize: 12, fontWeight: '700', color: COLORS.primary },
  studentCard: {
    backgroundColor: COLORS.surface,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 12,
    gap: 10,
  },
  cardHeaderRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: 8,
  },
  studentIdentity: { flex: 1, minWidth: 160 },
  studentName: { fontSize: 16, fontWeight: '800', color: COLORS.text },
  studentMeta: { fontSize: 12, color: COLORS.textSecondary, marginTop: 2 },
  gradeBadge: {
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  gradeBadgeText: { fontSize: 14, fontWeight: '800' },
  itemPivotBadge: {
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  itemPivotBadgeText: { fontSize: 13, fontWeight: '700' },
  issueRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  issuePill: { borderRadius: 6, paddingHorizontal: 8, paddingVertical: 3 },
  issueText: { fontSize: 12, fontWeight: '700' },
  microGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  microTile: {
    flexGrow: 1,
    flexBasis: 60,
    minWidth: 58,
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 6,
    paddingVertical: 6,
    alignItems: 'center',
  },
  microTileSelected: {
    borderWidth: 2,
  },
  microCode: { fontSize: 11, fontWeight: '800' },
  microValue: { fontSize: 11, fontWeight: '600', marginTop: 1 },
  peekBox: {
    backgroundColor: COLORS.surfaceMuted,
    borderRadius: 10,
    padding: 10,
    gap: 4,
    borderLeftWidth: 3,
    borderLeftColor: COLORS.primary,
  },
  peekTitle: { fontSize: 13, fontWeight: '700', color: COLORS.text },
  peekBody: { fontSize: 13, color: COLORS.textSecondary, lineHeight: 18 },
  peekProfileBtn: { marginTop: 4, paddingVertical: 4 },
  peekProfileBtnText: { fontSize: 13, fontWeight: '700', color: COLORS.primary },
  footerLoading: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 14,
  },
  footerLoadingText: { fontSize: 14, color: COLORS.textSecondary },
  loadMoreBtn: {
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.primary,
    borderRadius: 12,
    padding: 14,
    alignItems: 'center',
    minHeight: 46,
    justifyContent: 'center',
  },
  loadMoreBtnText: { fontSize: 14, fontWeight: '700', color: COLORS.primary },
  footerErrorCard: {
    backgroundColor: COLORS.dangerBg,
    borderColor: COLORS.dangerBorder,
    borderWidth: 1,
    borderRadius: 12,
    padding: 12,
    gap: 6,
    alignItems: 'flex-start',
  },
  footerErrorTitle: { fontSize: 14, fontWeight: '700', color: COLORS.dangerText },
  footerErrorSub: { fontSize: 13, color: COLORS.dangerText },
  footerRetryBtn: {
    backgroundColor: COLORS.dangerText,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 8,
    marginTop: 4,
  },
  footerRetryBtnText: { color: '#FFFFFF', fontWeight: '700', fontSize: 13 },
  endText: {
    textAlign: 'center',
    fontSize: 13,
    color: COLORS.textMuted,
    paddingVertical: 12,
  },
  emptyBox: {
    backgroundColor: COLORS.surface,
    borderRadius: 14,
    padding: 20,
    alignItems: 'center',
    gap: 10,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  emptyText: { fontSize: 15, color: COLORS.textSecondary },
  resetBtn: {
    backgroundColor: COLORS.primarySoft,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 10,
  },
  resetBtnText: { color: COLORS.primaryText, fontWeight: '700', fontSize: 14 },
});
