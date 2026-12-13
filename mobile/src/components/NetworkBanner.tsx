import React, { useState } from 'react';
import {
  Modal,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { COLORS, formatTimeAgo } from '../theme';
import { getApiBaseUrl, setApiBaseUrl } from '../api/client';
import { clearAllCache } from '../api/storage';

interface NetworkBannerProps {
  lastSyncAt: string | null;
  lastError: string | null;
  fromCache: boolean;
  serverFailureMode: 'normal' | 'high';
  onRetryAll: () => void;
  onToggleFailureMode: (mode: 'normal' | 'high') => Promise<void>;
  onUrlChanged: () => void;
}

export function NetworkBanner({
  lastSyncAt,
  lastError,
  fromCache,
  serverFailureMode,
  onRetryAll,
  onToggleFailureMode,
  onUrlChanged,
}: NetworkBannerProps) {
  const [modalOpen, setModalOpen] = useState(false);
  const [urlInput, setUrlInput] = useState(getApiBaseUrl());
  const [toggling, setToggling] = useState(false);

  const hasIssue = Boolean(lastError) || serverFailureMode === 'high';

  const handleToggle = async (mode: 'normal' | 'high') => {
    setToggling(true);
    try {
      await onToggleFailureMode(mode);
    } finally {
      setToggling(false);
    }
  };

  const handleSaveUrl = () => {
    const trimmed = urlInput.trim();
    if (trimmed) {
      setApiBaseUrl(trimmed);
      setModalOpen(false);
      onUrlChanged();
    }
  };

  const handleClearCache = async () => {
    await clearAllCache();
    setModalOpen(false);
    onRetryAll();
  };

  return (
    <>
      <View
        style={[
          styles.banner,
          lastError
            ? styles.bannerError
            : serverFailureMode === 'high'
              ? styles.bannerChaos
              : styles.bannerOk,
        ]}
      >
        <View style={styles.bannerTextWrap}>
          <Text
            style={[
              styles.bannerTitle,
              lastError ? styles.textDanger : hasIssue ? styles.textWarn : styles.textOk,
            ]}
          >
            {lastError
              ? fromCache
                ? `Offline/Cached (${formatTimeAgo(lastSyncAt)})`
                : 'Connection error'
              : serverFailureMode === 'high'
                ? 'High-failure test mode (70%)'
                : `Synced ${formatTimeAgo(lastSyncAt)}`}
          </Text>
          {lastError ? (
            <Text style={styles.bannerSub}>{lastError}</Text>
          ) : null}
        </View>

        <View style={styles.bannerActions}>
          {lastError ? (
            <Pressable
              onPress={onRetryAll}
              style={styles.retryBtn}
              accessibilityRole="button"
              accessibilityLabel="Retry syncing course data"
            >
              <Text style={styles.retryBtnText}>Retry</Text>
            </Pressable>
          ) : null}
          <Pressable
            onPress={() => {
              setUrlInput(getApiBaseUrl());
              setModalOpen(true);
            }}
            style={styles.netBtn}
            accessibilityRole="button"
            accessibilityLabel="Open network and failure simulation settings"
          >
            <Text style={styles.netBtnText}>
              {serverFailureMode === 'high' ? 'Chaos: ON' : 'Network'}
            </Text>
          </Pressable>
        </View>
      </View>

      <Modal
        visible={modalOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setModalOpen(false)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>Network & Server Controls</Text>
            <Text style={styles.modalDesc}>
              Test bad Wi-Fi resilience by flipping the server-side failure switch or clearing
              cached course data.
            </Text>

            <Text style={styles.fieldLabel}>Server Failure Switch</Text>
            <View style={styles.toggleRow}>
              <Pressable
                disabled={toggling}
                onPress={() => handleToggle('normal')}
                style={[
                  styles.modeBtn,
                  serverFailureMode === 'normal' && styles.modeBtnActive,
                ]}
              >
                <Text
                  style={[
                    styles.modeBtnText,
                    serverFailureMode === 'normal' && styles.modeBtnTextActive,
                  ]}
                >
                  Normal (10% fail)
                </Text>
              </Pressable>
              <Pressable
                disabled={toggling}
                onPress={() => handleToggle('high')}
                style={[
                  styles.modeBtn,
                  serverFailureMode === 'high' && styles.modeBtnDanger,
                ]}
              >
                <Text
                  style={[
                    styles.modeBtnText,
                    serverFailureMode === 'high' && styles.modeBtnDangerText,
                  ]}
                >
                  Chaos (70% fail)
                </Text>
              </Pressable>
            </View>

            <Text style={styles.fieldLabel}>API Server URL</Text>
            <TextInput
              value={urlInput}
              onChangeText={setUrlInput}
              autoCapitalize="none"
              autoCorrect={false}
              style={styles.input}
              placeholder="http://192.168.1.x:4000"
              placeholderTextColor={COLORS.textMuted}
            />

            <View style={styles.modalFooter}>
              <Pressable onPress={handleClearCache} style={styles.secondaryBtn}>
                <Text style={styles.secondaryBtnText}>Clear Cache</Text>
              </Pressable>
              <View style={styles.rightBtns}>
                <Pressable onPress={() => setModalOpen(false)} style={styles.secondaryBtn}>
                  <Text style={styles.secondaryBtnText}>Close</Text>
                </Pressable>
                <Pressable onPress={handleSaveUrl} style={styles.primaryBtn}>
                  <Text style={styles.primaryBtnText}>Save URL</Text>
                </Pressable>
              </View>
            </View>
          </View>
        </View>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  banner: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderBottomWidth: 1,
  },
  bannerOk: {
    backgroundColor: '#F8FAFC',
    borderBottomColor: COLORS.border,
  },
  bannerChaos: {
    backgroundColor: COLORS.warningBg,
    borderBottomColor: COLORS.warningBorder,
  },
  bannerError: {
    backgroundColor: COLORS.dangerBg,
    borderBottomColor: COLORS.dangerBorder,
  },
  bannerTextWrap: {
    flexShrink: 1,
    flexGrow: 1,
    minWidth: 160,
  },
  bannerTitle: {
    fontSize: 13,
    fontWeight: '700',
  },
  bannerSub: {
    fontSize: 12,
    color: COLORS.dangerText,
    marginTop: 2,
  },
  textOk: { color: COLORS.textSecondary },
  textWarn: { color: COLORS.warningText },
  textDanger: { color: COLORS.dangerText },
  bannerActions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    alignItems: 'center',
  },
  retryBtn: {
    backgroundColor: COLORS.dangerText,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
    minHeight: 36,
    justifyContent: 'center',
  },
  retryBtnText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
  },
  netBtn: {
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    minHeight: 36,
    justifyContent: 'center',
  },
  netBtnText: {
    color: COLORS.text,
    fontSize: 12,
    fontWeight: '600',
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.5)',
    justifyContent: 'center',
    padding: 18,
  },
  modalCard: {
    backgroundColor: COLORS.surface,
    borderRadius: 16,
    padding: 18,
    gap: 10,
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: COLORS.text,
  },
  modalDesc: {
    fontSize: 14,
    color: COLORS.textSecondary,
    lineHeight: 20,
  },
  fieldLabel: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.text,
    marginTop: 4,
  },
  toggleRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  modeBtn: {
    flexGrow: 1,
    minHeight: 44,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    backgroundColor: COLORS.surfaceMuted,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modeBtnActive: {
    backgroundColor: COLORS.primarySoft,
    borderColor: COLORS.primary,
  },
  modeBtnDanger: {
    backgroundColor: COLORS.dangerBg,
    borderColor: COLORS.dangerText,
  },
  modeBtnText: {
    fontSize: 14,
    fontWeight: '600',
    color: COLORS.textSecondary,
    textAlign: 'center',
  },
  modeBtnTextActive: {
    color: COLORS.primaryText,
  },
  modeBtnDangerText: {
    color: COLORS.dangerText,
  },
  input: {
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    color: COLORS.text,
    backgroundColor: '#FFFFFF',
  },
  modalFooter: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    gap: 8,
    marginTop: 8,
  },
  rightBtns: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  secondaryBtn: {
    minHeight: 44,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 10,
    backgroundColor: COLORS.surfaceMuted,
    justifyContent: 'center',
  },
  secondaryBtnText: {
    fontSize: 14,
    fontWeight: '600',
    color: COLORS.text,
  },
  primaryBtn: {
    minHeight: 44,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 10,
    backgroundColor: COLORS.primary,
    justifyContent: 'center',
  },
  primaryBtnText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#FFFFFF',
  },
});
