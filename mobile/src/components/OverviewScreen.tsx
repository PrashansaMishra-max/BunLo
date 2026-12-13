import React from 'react';
import {
  ActivityIndicator,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { CourseOverviewData, GradebookFilterState } from '../types';
import { COLORS, getGradeTone } from '../theme';

interface OverviewScreenProps {
  data: CourseOverviewData | null;
  loading: boolean;
  onRefresh: () => void;
  onNavigateGradebook: (partialFilter: Partial<GradebookFilterState>) => void;
}

const DIST_COLORS: Record<'A' | 'B' | 'C' | 'D' | 'F', string> = {
  A: '#16A34A',
  B: '#2563EB',
  C: '#D97706',
  D: '#EA580C',
  F: '#DC2626',
};

export function OverviewScreen({
  data,
  loading,
  onRefresh,
  onNavigateGradebook,
}: OverviewScreenProps) {
  if (!data && loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color={COLORS.primary} />
        <Text style={styles.loadingText}>Loading course overview...</Text>
      </View>
    );
  }

  if (!data) {
    return (
      <View style={styles.center}>
        <Text style={styles.emptyTitle}>Couldn’t load course overview</Text>
        <Text style={styles.emptySub}>
          No cached snapshot is available yet. Check your connection and try again.
        </Text>
        <Pressable onPress={onRefresh} style={styles.retryBigBtn} accessibilityRole="button">
          <Text style={styles.retryBigBtnText}>Try Again</Text>
        </Pressable>
      </View>
    );
  }

  const { course, overview } = data;
  const distTotal = Math.max(
    1,
    Object.values(overview.distribution).reduce((sum, n) => sum + n, 0)
  );
  const avgTone = getGradeTone(overview.averagePercent);

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.content}
      refreshControl={<RefreshControl refreshing={loading} onRefresh={onRefresh} />}
    >
      {/* Course Health Hero */}
      <View style={styles.card}>
        <View style={styles.heroHeader}>
          <View style={styles.heroTitleCol}>
            <Text style={styles.courseCode}>
              {course.code} · {course.term}
            </Text>
            <Text style={styles.courseTitle}>{course.title}</Text>
            <Text style={styles.courseMeta}>
              {course.totalStudents} students · {course.instructor}
            </Text>
          </View>
          <View style={[styles.avgBadge, { backgroundColor: avgTone.bg, borderColor: avgTone.border }]}>
            <Text style={[styles.avgValue, { color: avgTone.text }]}>
              {overview.averagePercent}%
            </Text>
            <Text style={[styles.avgLabel, { color: avgTone.text }]}>Class Avg</Text>
          </View>
        </View>

        <View style={styles.statRow}>
          <View style={styles.statBox}>
            <Text style={styles.statLabel}>Median</Text>
            <Text style={styles.statValue}>{overview.medianPercent}%</Text>
          </View>
          <View style={styles.statBox}>
            <Text style={styles.statLabel}>Weights</Text>
            <Text style={styles.statValue}>30 / 40 / 30%</Text>
          </View>
          <View style={styles.statBox}>
            <Text style={styles.statLabel}>Late Policy</Text>
            <Text style={styles.statValue}>-10%/d (max 50%)</Text>
          </View>
        </View>

        <Text style={styles.subHeading}>Grade Distribution</Text>
        <View style={styles.distBar}>
          {(['A', 'B', 'C', 'D', 'F'] as const).map((letter) => {
            const count = overview.distribution[letter];
            if (count === 0) return null;
            return (
              <View
                key={letter}
                style={{
                  flex: count / distTotal,
                  backgroundColor: DIST_COLORS[letter],
                  height: 12,
                }}
              />
            );
          })}
        </View>
        <View style={styles.distLegend}>
          {(['A', 'B', 'C', 'D', 'F'] as const).map((letter) => (
            <View key={letter} style={styles.legendChip}>
              <View style={[styles.legendDot, { backgroundColor: DIST_COLORS[letter] }]} />
              <Text style={styles.legendText}>
                {letter}: {overview.distribution[letter]}
              </Text>
            </View>
          ))}
        </View>
      </View>

      {/* Needs Attention Triage */}
      <Text style={styles.sectionTitle}>Needs Attention</Text>
      <View style={styles.triageGrid}>
        <Pressable
          onPress={() =>
            onNavigateGradebook({
              mode: 'students',
              filterChip: 'at_risk',
              maxPercent: null,
              sortBy: 'grade_asc',
              aiFilterLabel: null,
            })
          }
          style={[styles.triageCard, { borderColor: COLORS.dangerBorder, backgroundColor: COLORS.dangerBg }]}
          accessibilityRole="button"
          accessibilityLabel={`View ${overview.alerts.atRiskBelow70} at-risk students below 70 percent`}
        >
          <Text style={[styles.triageCount, { color: COLORS.dangerText }]}>
            {overview.alerts.atRiskBelow70}
          </Text>
          <Text style={[styles.triageLabel, { color: COLORS.dangerText }]}>
            At Risk (&lt;70%)
          </Text>
          <Text style={styles.triageHint}>
            {overview.alerts.failingBelow60} below 60% · Tap to view
          </Text>
        </Pressable>

        <Pressable
          onPress={() =>
            onNavigateGradebook({
              mode: 'students',
              filterChip: 'missing',
              maxPercent: null,
              sortBy: 'missing_desc',
              aiFilterLabel: null,
            })
          }
          style={[styles.triageCard, { borderColor: COLORS.warningBorder, backgroundColor: COLORS.warningBg }]}
          accessibilityRole="button"
          accessibilityLabel={`View ${overview.alerts.studentsWithMissing} students with missing work`}
        >
          <Text style={[styles.triageCount, { color: COLORS.warningText }]}>
            {overview.alerts.totalMissingSubmissions}
          </Text>
          <Text style={[styles.triageLabel, { color: COLORS.warningText }]}>
            Missing Items
          </Text>
          <Text style={styles.triageHint}>
            Across {overview.alerts.studentsWithMissing} students · Tap to view
          </Text>
        </Pressable>

        <Pressable
          onPress={() =>
            onNavigateGradebook({
              mode: 'students',
              filterChip: 'not_graded',
              maxPercent: null,
              sortBy: 'name_asc',
              aiFilterLabel: null,
            })
          }
          style={[styles.triageCard, { borderColor: COLORS.slateBorder, backgroundColor: COLORS.surface }]}
          accessibilityRole="button"
          accessibilityLabel={`View ${overview.alerts.totalUngradedSubmissions} items waiting to be graded`}
        >
          <Text style={[styles.triageCount, { color: COLORS.primaryText }]}>
            {overview.alerts.totalUngradedSubmissions}
          </Text>
          <Text style={[styles.triageLabel, { color: COLORS.text }]}>
            Ungraded Queue
          </Text>
          <Text style={styles.triageHint}>
            {overview.alerts.totalLateSubmissions} late penalized · Tap to view
          </Text>
        </Pressable>
      </View>

      {/* Assessment Breakdown */}
      <Text style={styles.sectionTitle}>9 Graded Items (Tap to inspect)</Text>
      <View style={styles.card}>
        {overview.items.map((item, idx) => {
          const tone = getGradeTone(item.averagePercent);
          return (
            <Pressable
              key={item.id}
              onPress={() =>
                onNavigateGradebook({
                  mode: 'by_item',
                  itemId: item.id,
                  itemStatus: 'all',
                  aiFilterLabel: null,
                })
              }
              style={[styles.itemRow, idx > 0 && styles.itemRowBorder]}
              accessibilityRole="button"
              accessibilityLabel={`Inspect ${item.title} in gradebook`}
            >
              <View style={styles.itemLeft}>
                <View style={styles.itemTitleRow}>
                  <View style={styles.shortBadge}>
                    <Text style={styles.shortBadgeText}>{item.shortLabel}</Text>
                  </View>
                  <Text style={styles.itemTitle}>{item.title}</Text>
                </View>
                <Text style={styles.itemMeta}>
                  {item.counts.graded} graded · {item.counts.late} late ·{' '}
                  {item.counts.missing} missing · {item.counts.notGraded} pending
                </Text>
              </View>
              <View style={[styles.itemAvgPill, { backgroundColor: tone.bg, borderColor: tone.border }]}>
                <Text style={[styles.itemAvgText, { color: tone.text }]}>
                  {item.averagePercent !== null ? `${item.averagePercent}%` : '—'}
                </Text>
              </View>
            </Pressable>
          );
        })}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.bg },
  content: { padding: 14, gap: 14, paddingBottom: 28 },
  center: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
    gap: 10,
  },
  loadingText: { fontSize: 15, color: COLORS.textSecondary },
  emptyTitle: { fontSize: 18, fontWeight: '700', color: COLORS.text, textAlign: 'center' },
  emptySub: { fontSize: 14, color: COLORS.textSecondary, textAlign: 'center', lineHeight: 20 },
  retryBigBtn: {
    marginTop: 6,
    backgroundColor: COLORS.primary,
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 10,
    minHeight: 44,
    justifyContent: 'center',
  },
  retryBigBtnText: { color: '#FFFFFF', fontWeight: '700', fontSize: 15 },
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 14,
    gap: 10,
  },
  heroHeader: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: 10,
  },
  heroTitleCol: { flex: 1, minWidth: 180 },
  courseCode: { fontSize: 12, fontWeight: '700', color: COLORS.primary, textTransform: 'uppercase' },
  courseTitle: { fontSize: 19, fontWeight: '800', color: COLORS.text, marginTop: 2 },
  courseMeta: { fontSize: 13, color: COLORS.textSecondary, marginTop: 4 },
  avgBadge: {
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 8,
    alignItems: 'center',
  },
  avgValue: { fontSize: 22, fontWeight: '800' },
  avgLabel: { fontSize: 11, fontWeight: '700' },
  statRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  statBox: {
    flexGrow: 1,
    minWidth: 95,
    backgroundColor: COLORS.surfaceMuted,
    borderRadius: 10,
    padding: 10,
  },
  statLabel: { fontSize: 12, color: COLORS.textMuted, fontWeight: '600' },
  statValue: { fontSize: 14, color: COLORS.text, fontWeight: '700', marginTop: 2 },
  subHeading: { fontSize: 13, fontWeight: '700', color: COLORS.text, marginTop: 4 },
  distBar: {
    flexDirection: 'row',
    borderRadius: 6,
    overflow: 'hidden',
    backgroundColor: COLORS.slateBg,
  },
  distLegend: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  legendChip: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  legendDot: { width: 10, height: 10, borderRadius: 5 },
  legendText: { fontSize: 13, fontWeight: '600', color: COLORS.textSecondary },
  sectionTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: COLORS.text,
    marginTop: 2,
  },
  triageGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  triageCard: {
    flexGrow: 1,
    flexBasis: 145,
    borderRadius: 14,
    borderWidth: 1,
    padding: 12,
    gap: 4,
    minHeight: 88,
  },
  triageCount: { fontSize: 24, fontWeight: '800' },
  triageLabel: { fontSize: 14, fontWeight: '700' },
  triageHint: { fontSize: 12, color: COLORS.textSecondary },
  itemRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 10,
  },
  itemRowBorder: {
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
  },
  itemLeft: { flex: 1, minWidth: 180, gap: 4 },
  itemTitleRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8 },
  shortBadge: {
    backgroundColor: COLORS.primarySoft,
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: 6,
  },
  shortBadgeText: { fontSize: 12, fontWeight: '800', color: COLORS.primaryText },
  itemTitle: { fontSize: 14, fontWeight: '700', color: COLORS.text, flexShrink: 1 },
  itemMeta: { fontSize: 12, color: COLORS.textSecondary },
  itemAvgPill: {
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  itemAvgText: { fontSize: 14, fontWeight: '800' },
});
