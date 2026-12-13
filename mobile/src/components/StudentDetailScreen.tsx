import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { fetchStudentDetail } from '../api/client';
import { COLORS, formatTimeAgo, getGradeTone, getScoreStatusStyle } from '../theme';
import { GradedItem, StudentDetail, StudentListItem } from '../types';

interface StudentDetailScreenProps {
  studentSummary: StudentListItem;
  items: GradedItem[];
  onBack: () => void;
}

export function StudentDetailScreen({
  studentSummary,
  items,
  onBack,
}: StudentDetailScreenProps) {
  const [detail, setDetail] = useState<StudentDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [fromCache, setFromCache] = useState(false);
  const [savedAt, setSavedAt] = useState<string | null>(null);

  const loadDetail = async () => {
    setLoading(true);
    setError(null);
    const res = await fetchStudentDetail(studentSummary.id);
    if (res.data?.student) {
      setDetail(res.data.student);
    }
    setFromCache(res.fromCache);
    setSavedAt(res.savedAt);
    setError(res.error);
    setLoading(false);
  };

  useEffect(() => {
    let active = true;
    (async () => {
      setLoading(true);
      setError(null);
      const res = await fetchStudentDetail(studentSummary.id);
      if (!active) return;
      if (res.data?.student) {
        setDetail(res.data.student);
      }
      setFromCache(res.fromCache);
      setSavedAt(res.savedAt);
      setError(res.error);
      setLoading(false);
    })();
    return () => {
      active = false;
    };
  }, [studentSummary.id]);

  // Render known summary immediately while the ~5s detail call runs
  const current = detail || studentSummary;
  const tone = getGradeTone(current.overallPercent);

  const missingItems = items.filter((it) => current.scores[it.id]?.status === 'missing');
  const ungradedItems = items.filter((it) => current.scores[it.id]?.status === 'not_graded');
  const completedItems = items.filter((it) => {
    const st = current.scores[it.id]?.status;
    return st === 'graded' || st === 'late';
  });

  return (
    <View style={styles.container}>
      <View style={styles.topBar}>
        <Pressable
          onPress={onBack}
          style={styles.backBtn}
          accessibilityRole="button"
          accessibilityLabel="Go back"
        >
          <Text style={styles.backBtnText}>← Back</Text>
        </Pressable>
        <Text style={styles.topBarTitle}>Student Profile</Text>
      </View>

      <ScrollView contentContainerStyle={styles.content}>
        {/* Student Summary Hero (available immediately) */}
        <View style={styles.card}>
          <View style={styles.heroRow}>
            <View style={styles.heroLeft}>
              <Text style={styles.name}>{current.name}</Text>
              <Text style={styles.sub}>
                {current.studentNumber} · {current.section}
              </Text>
              <Text style={styles.email}>{current.email}</Text>
            </View>
            <View style={[styles.gradePill, { backgroundColor: tone.bg, borderColor: tone.border }]}>
              <Text style={[styles.gradeValue, { color: tone.text }]}>
                {current.overallPercent !== null ? `${current.overallPercent}%` : '—'}
              </Text>
              <Text style={[styles.gradeLetter, { color: tone.text }]}>
                {current.letterGrade}
              </Text>
            </View>
          </View>

          <View style={styles.categoryGrid}>
            {(['quiz', 'assignment', 'midterm'] as const).map((cat) => {
              const info = current.categoryBreakdown[cat];
              const label =
                cat === 'quiz' ? 'Quizzes' : cat === 'assignment' ? 'Assignments' : 'Midterm';
              return (
                <View key={cat} style={styles.catBox}>
                  <Text style={styles.catLabel}>
                    {label} ({info.weightPercent}%)
                  </Text>
                  <Text style={styles.catValue}>
                    {info.percent !== null ? `${info.percent}%` : 'Pending'}
                  </Text>
                  <Text style={styles.catSub}>
                    {info.countedItems}/{info.totalItems} counted
                  </Text>
                </View>
              );
            })}
          </View>
        </View>

        {/* 5-Second Detail Hydration Banner */}
        {loading ? (
          <View style={styles.hydratingCard}>
            <ActivityIndicator color={COLORS.primary} />
            <View style={styles.hydratingTextWrap}>
              <Text style={styles.hydratingTitle}>
                Loading detailed submission history (~5s)...
              </Text>
              <Text style={styles.hydratingSub}>
                Current grades above are already usable while rank, attendance & TA notes load.
              </Text>
            </View>
          </View>
        ) : error ? (
          <View style={styles.errorCard}>
            <Text style={styles.errorTitle}>
              {fromCache
                ? `Showing cached details (${formatTimeAgo(savedAt)})`
                : 'Could not load full student details'}
            </Text>
            <Text style={styles.errorSub}>{error}</Text>
            <Pressable onPress={loadDetail} style={styles.retryBtn}>
              <Text style={styles.retryBtnText}>Retry Detail Fetch</Text>
            </Pressable>
          </View>
        ) : detail ? (
          <View style={styles.card}>
            <Text style={styles.sectionTitle}>Class Standing & Instructor Context</Text>
            <View style={styles.metaStatsRow}>
              <View style={styles.metaChip}>
                <Text style={styles.metaLabel}>Class Rank</Text>
                <Text style={styles.metaVal}>#{detail.details.classRank} of 45</Text>
              </View>
              <View style={styles.metaChip}>
                <Text style={styles.metaLabel}>Attendance</Text>
                <Text style={styles.metaVal}>{detail.details.attendancePercent}%</Text>
              </View>
              <View style={styles.metaChip}>
                <Text style={styles.metaLabel}>Office Hours</Text>
                <Text style={styles.metaVal}>{detail.details.officeHoursVisits} visits</Text>
              </View>
            </View>
            <View style={styles.noteBox}>
              <Text style={styles.noteLabel}>Instructor Note</Text>
              <Text style={styles.noteBody}>{detail.details.instructorNote}</Text>
            </View>
          </View>
        ) : null}

        {/* Section 1: Missing Work */}
        <Text style={styles.sectionHeader}>
          Missing Work ({missingItems.length}) — Counts as 0
        </Text>
        <View style={styles.card}>
          {missingItems.length === 0 ? (
            <Text style={styles.okNote}>No missing submissions.</Text>
          ) : (
            missingItems.map((item) => {
              const meta = detail?.details.itemMeta[item.id];
              return (
                <View key={item.id} style={styles.itemBlock}>
                  <View style={styles.itemTop}>
                    <Text style={styles.itemTitle}>{item.title}</Text>
                    <View style={[styles.tag, { backgroundColor: COLORS.dangerBg }]}>
                      <Text style={[styles.tagText, { color: COLORS.dangerText }]}>
                        0 / {item.maxScore} · MISSING
                      </Text>
                    </View>
                  </View>
                  <Text style={styles.itemMeta}>Due {item.dueDate}</Text>
                  {meta ? <Text style={styles.itemFeedback}>{meta.feedback}</Text> : null}
                </View>
              );
            })
          )}
        </View>

        {/* Section 2: Waiting to be Graded */}
        <Text style={styles.sectionHeader}>
          Waiting to be Graded ({ungradedItems.length}) — Excluded Until Graded
        </Text>
        <View style={styles.card}>
          {ungradedItems.length === 0 ? (
            <Text style={styles.okNote}>Nothing waiting to be graded.</Text>
          ) : (
            ungradedItems.map((item) => {
              const meta = detail?.details.itemMeta[item.id];
              return (
                <View key={item.id} style={styles.itemBlock}>
                  <View style={styles.itemTop}>
                    <Text style={styles.itemTitle}>{item.title}</Text>
                    <View style={[styles.tag, { backgroundColor: COLORS.slateBg }]}>
                      <Text style={[styles.tagText, { color: COLORS.slateText }]}>
                        NOT GRADED
                      </Text>
                    </View>
                  </View>
                  <Text style={styles.itemMeta}>
                    Max {item.maxScore} pts · Due {item.dueDate}
                  </Text>
                  {meta ? <Text style={styles.itemFeedback}>{meta.feedback}</Text> : null}
                </View>
              );
            })
          )}
        </View>

        {/* Section 3: Graded & Late */}
        <Text style={styles.sectionHeader}>
          Graded & Late Items ({completedItems.length})
        </Text>
        <View style={styles.card}>
          {completedItems.map((item, idx) => {
            const sc = current.scores[item.id];
            const st = getScoreStatusStyle(sc.status);
            const meta = detail?.details.itemMeta[item.id];
            return (
              <View key={item.id} style={[styles.itemBlock, idx > 0 && styles.itemDivider]}>
                <View style={styles.itemTop}>
                  <Text style={styles.itemTitle}>{item.title}</Text>
                  <View style={[styles.tag, { backgroundColor: st.bg, borderColor: st.border }]}>
                    <Text style={[styles.tagText, { color: st.text }]}>
                      {sc.effectiveScore}/{sc.maxScore} ({sc.effectivePercent}%)
                    </Text>
                  </View>
                </View>
                {sc.status === 'late' ? (
                  <Text style={styles.lateDetail}>
                    Late {sc.daysLate}d (-{sc.penaltyPercent}%): raw {sc.rawScore}/{sc.maxScore} →{' '}
                    {sc.effectiveScore}/{sc.maxScore}
                  </Text>
                ) : null}
                {meta ? (
                  <Text style={styles.itemFeedback}>
                    {meta.gradedBy ? `${meta.gradedBy} · ` : ''}
                    {meta.feedback}
                  </Text>
                ) : null}
              </View>
            );
          })}
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.bg },
  topBar: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 14,
    paddingVertical: 10,
    backgroundColor: COLORS.surface,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  backBtn: {
    minHeight: 40,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 8,
    backgroundColor: COLORS.surfaceMuted,
    justifyContent: 'center',
  },
  backBtnText: { fontSize: 14, fontWeight: '700', color: COLORS.primaryText },
  topBarTitle: { fontSize: 17, fontWeight: '800', color: COLORS.text },
  content: { padding: 14, gap: 12, paddingBottom: 32 },
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 14,
    gap: 10,
  },
  heroRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    gap: 10,
  },
  heroLeft: { flex: 1, minWidth: 180 },
  name: { fontSize: 20, fontWeight: '800', color: COLORS.text },
  sub: { fontSize: 13, color: COLORS.textSecondary, marginTop: 2 },
  email: { fontSize: 12, color: COLORS.textMuted, marginTop: 2 },
  gradePill: {
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 8,
    alignItems: 'center',
  },
  gradeValue: { fontSize: 22, fontWeight: '800' },
  gradeLetter: { fontSize: 13, fontWeight: '700' },
  categoryGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  catBox: {
    flexGrow: 1,
    minWidth: 100,
    backgroundColor: COLORS.surfaceMuted,
    borderRadius: 10,
    padding: 10,
  },
  catLabel: { fontSize: 12, fontWeight: '600', color: COLORS.textMuted },
  catValue: { fontSize: 16, fontWeight: '800', color: COLORS.text, marginTop: 2 },
  catSub: { fontSize: 11, color: COLORS.textSecondary, marginTop: 2 },
  hydratingCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: COLORS.primarySoft,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#93C5FD',
    padding: 12,
  },
  hydratingTextWrap: { flex: 1 },
  hydratingTitle: { fontSize: 14, fontWeight: '700', color: COLORS.primaryText },
  hydratingSub: { fontSize: 12, color: COLORS.primaryText, marginTop: 2 },
  errorCard: {
    backgroundColor: COLORS.dangerBg,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.dangerBorder,
    padding: 12,
    gap: 6,
    alignItems: 'flex-start',
  },
  errorTitle: { fontSize: 14, fontWeight: '700', color: COLORS.dangerText },
  errorSub: { fontSize: 13, color: COLORS.dangerText },
  retryBtn: {
    backgroundColor: COLORS.dangerText,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 8,
    marginTop: 4,
  },
  retryBtnText: { color: '#FFFFFF', fontWeight: '700', fontSize: 13 },
  sectionTitle: { fontSize: 15, fontWeight: '800', color: COLORS.text },
  metaStatsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  metaChip: {
    flexGrow: 1,
    minWidth: 95,
    backgroundColor: COLORS.surfaceMuted,
    borderRadius: 10,
    padding: 10,
  },
  metaLabel: { fontSize: 11, fontWeight: '600', color: COLORS.textMuted },
  metaVal: { fontSize: 14, fontWeight: '800', color: COLORS.text, marginTop: 2 },
  noteBox: {
    backgroundColor: '#FFFBEB',
    borderRadius: 10,
    padding: 10,
    borderLeftWidth: 3,
    borderLeftColor: '#F59E0B',
  },
  noteLabel: { fontSize: 11, fontWeight: '700', color: '#92400E' },
  noteBody: { fontSize: 13, color: COLORS.text, marginTop: 2 },
  sectionHeader: { fontSize: 14, fontWeight: '800', color: COLORS.text, marginTop: 4 },
  okNote: { fontSize: 14, color: COLORS.successText, fontWeight: '600' },
  itemBlock: { gap: 4, paddingVertical: 6 },
  itemDivider: { borderTopWidth: 1, borderTopColor: COLORS.border, paddingTop: 10 },
  itemTop: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  itemTitle: { fontSize: 14, fontWeight: '700', color: COLORS.text, flexShrink: 1 },
  tag: { borderRadius: 8, paddingHorizontal: 8, paddingVertical: 4, borderWidth: 1, borderColor: 'transparent' },
  tagText: { fontSize: 12, fontWeight: '800' },
  itemMeta: { fontSize: 12, color: COLORS.textMuted },
  lateDetail: { fontSize: 12, fontWeight: '700', color: COLORS.warningText },
  itemFeedback: { fontSize: 12, color: COLORS.textSecondary },
});
