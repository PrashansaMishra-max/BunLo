import React, { useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { askClassApi } from '../api/client';
import { COLORS } from '../theme';
import { ChatAction, ChatMessage } from '../types';

interface AskClassScreenProps {
  messages: ChatMessage[];
  onAppendMessage: (msg: ChatMessage) => void;
  onExecuteAction: (action: ChatAction) => void;
}

const SUGGESTIONS = [
  'Who missed Quiz 5?',
  'Show me everyone below 60%',
  "Open Maya Patel's grades",
  'Give Ethan Brooks a 95 on the midterm',
];

export function AskClassScreen({
  messages,
  onAppendMessage,
  onExecuteAction,
}: AskClassScreenProps) {
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);

  const sendPrompt = async (textToSend: string) => {
    const trimmed = textToSend.trim();
    if (!trimmed || sending) return;

    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      text: trimmed,
      timestamp: new Date().toISOString(),
    };
    onAppendMessage(userMsg);
    setInput('');
    setSending(true);

    try {
      const history = messages.slice(-8).map((m) => ({
        role: m.role,
        text: m.text,
      }));
      const res = await askClassApi(trimmed, history);

      const botMsg: ChatMessage = {
        id: `m-${Date.now()}`,
        role: 'model',
        text: res.reply,
        actions: res.actions || [],
        timestamp: new Date().toISOString(),
      };
      onAppendMessage(botMsg);

      // Apply the first UI action immediately if Gemini invoked one
      if (res.actions && res.actions.length > 0) {
        onExecuteAction(res.actions[0]);
      }
    } catch (err: any) {
      onAppendMessage({
        id: `err-${Date.now()}`,
        role: 'model',
        text: `Request failed (${err?.message || 'network error'}). Check connection and tap a prompt or try again.`,
        error: true,
        timestamp: new Date().toISOString(),
      });
    } finally {
      setSending(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      keyboardVerticalOffset={90}
    >
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
      >
        <View style={styles.introCard}>
          <Text style={styles.introTitle}>Ask the Class (Gemini + Live Course Data)</Text>
          <Text style={styles.introSub}>
            Ask factual questions, trigger Gradebook filters or open a student. Read-only:
            grade changes and private PII exports are refused.
          </Text>
          <View style={styles.chipWrap}>
            {SUGGESTIONS.map((s) => (
              <Pressable
                key={s}
                onPress={() => sendPrompt(s)}
                style={styles.suggestChip}
                accessibilityRole="button"
              >
                <Text style={styles.suggestText}>{s}</Text>
              </Pressable>
            ))}
          </View>
        </View>

        {messages.map((msg) => {
          const isUser = msg.role === 'user';
          return (
            <View
              key={msg.id}
              style={[
                styles.bubble,
                isUser
                  ? styles.userBubble
                  : msg.error
                    ? styles.errorBubble
                    : styles.botBubble,
              ]}
            >
              <Text
                style={[
                  styles.bubbleText,
                  isUser ? styles.userText : msg.error ? styles.errorText : styles.botText,
                ]}
              >
                {msg.text}
              </Text>

              {msg.actions && msg.actions.length > 0 ? (
                <View style={styles.actionRow}>
                  {msg.actions.map((act, idx) => (
                    <Pressable
                      key={`${msg.id}-act-${idx}`}
                      onPress={() => onExecuteAction(act)}
                      style={styles.actionPill}
                      accessibilityRole="button"
                    >
                      <Text style={styles.actionPillText}>✓ {act.label} · Open →</Text>
                    </Pressable>
                  ))}
                </View>
              ) : null}
            </View>
          );
        })}

        {sending ? (
          <View style={styles.typingRow}>
            <ActivityIndicator size="small" color={COLORS.primary} />
            <Text style={styles.typingText}>Checking course data...</Text>
          </View>
        ) : null}
      </ScrollView>

      <View style={styles.inputBar}>
        <TextInput
          value={input}
          onChangeText={setInput}
          placeholder="Ask about students, scores, or filters..."
          placeholderTextColor={COLORS.textMuted}
          style={styles.textInput}
          multiline
          onSubmitEditing={() => sendPrompt(input)}
        />
        <Pressable
          onPress={() => sendPrompt(input)}
          disabled={sending || !input.trim()}
          style={[
            styles.sendBtn,
            (sending || !input.trim()) && styles.sendBtnDisabled,
          ]}
          accessibilityRole="button"
          accessibilityLabel="Send message"
        >
          <Text style={styles.sendBtnText}>Send</Text>
        </Pressable>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.bg },
  scroll: { flex: 1 },
  scrollContent: { padding: 14, gap: 10, paddingBottom: 20 },
  introCard: {
    backgroundColor: COLORS.surface,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 14,
    gap: 8,
  },
  introTitle: { fontSize: 16, fontWeight: '800', color: COLORS.text },
  introSub: { fontSize: 13, color: COLORS.textSecondary, lineHeight: 19 },
  chipWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 4 },
  suggestChip: {
    backgroundColor: COLORS.primarySoft,
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderWidth: 1,
    borderColor: '#93C5FD',
  },
  suggestText: { fontSize: 13, fontWeight: '700', color: COLORS.primaryText },
  bubble: {
    borderRadius: 14,
    padding: 12,
    maxWidth: '92%',
    gap: 8,
  },
  userBubble: {
    alignSelf: 'flex-end',
    backgroundColor: COLORS.primary,
  },
  botBubble: {
    alignSelf: 'flex-start',
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  errorBubble: {
    alignSelf: 'flex-start',
    backgroundColor: COLORS.dangerBg,
    borderWidth: 1,
    borderColor: COLORS.dangerBorder,
  },
  bubbleText: { fontSize: 15, lineHeight: 21 },
  userText: { color: '#FFFFFF', fontWeight: '500' },
  botText: { color: COLORS.text },
  errorText: { color: COLORS.dangerText, fontWeight: '600' },
  actionRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  actionPill: {
    backgroundColor: COLORS.successBg,
    borderColor: COLORS.successBorder,
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  actionPillText: { fontSize: 13, fontWeight: '700', color: COLORS.successText },
  typingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 6,
  },
  typingText: { fontSize: 13, color: COLORS.textSecondary },
  inputBar: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 8,
    padding: 10,
    backgroundColor: COLORS.surface,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
  },
  textInput: {
    flex: 1,
    minHeight: 44,
    maxHeight: 110,
    backgroundColor: COLORS.bg,
    borderWidth: 1,
    borderColor: COLORS.borderStrong,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 15,
    color: COLORS.text,
  },
  sendBtn: {
    minHeight: 44,
    paddingHorizontal: 16,
    borderRadius: 12,
    backgroundColor: COLORS.primary,
    justifyContent: 'center',
    alignItems: 'center',
  },
  sendBtnDisabled: { opacity: 0.45 },
  sendBtnText: { color: '#FFFFFF', fontSize: 15, fontWeight: '700' },
});
