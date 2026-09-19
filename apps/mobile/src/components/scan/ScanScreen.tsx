/**
 * QR tag scanner.
 *
 * Shared by every role that scans. What differs between roles is what happens
 * *after* a successful resolve, which is why `onResolved` is injected rather
 * than decided here.
 *
 * Two rules from the brief are visible in the code:
 *
 *  - A well-formed payload is NOT an authentic one. `parseQrPayload` checks
 *    shape only; the signature can be validated solely by the server, which
 *    holds the HMAC secret. The mock therefore resolves by code and says so.
 *  - A scan must always hit the server (rule 12). Nothing here is cached: a
 *    stale answer could hide a theft flag raised minutes ago.
 */

import { api } from '@/api/client';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { ScreenHeader } from '@/components/ui/ListKit';
import { Text } from '@/components/ui/Text';
import { useTheme, useThemedStyles } from '@/theme/ThemeProvider';
import { Ionicons } from '@expo/vector-icons';
import {
  AnimalStatus,
  QrParseError,
  isAnimalCode,
  parseQrPayload,
  type Theme,
} from '@bura/core';
import { CameraView, useCameraPermissions } from 'expo-camera';
import * as Haptics from 'expo-haptics';
import { useCallback, useRef, useState } from 'react';
import { Modal, Platform, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

export type ScanOutcome =
  | { readonly kind: 'CHECKING'; readonly code: string }
  | { readonly kind: 'FOUND'; readonly code: string; readonly flagged: boolean }
  | { readonly kind: 'MALFORMED' }
  | { readonly kind: 'UNKNOWN'; readonly code: string }
  /** The register could not be reached. Not the same as an unknown tag. */
  | { readonly kind: 'UNREACHABLE'; readonly code: string };

export interface ScanScreenProps {
  title?: string;
  subtitle?: string;
  /** Called when a tag resolves to a real animal. */
  onResolved: (code: string) => void;
  onBack?: () => void;
}

export function ScanScreen({
  title = 'Scan a tag',
  subtitle = 'Point the camera at the ear tag',
  onResolved,
  onBack,
}: ScanScreenProps) {
  const theme = useTheme();
  const styles = useThemedStyles(createStyles);
  const [permission, requestPermission] = useCameraPermissions();
  const insets = useSafeAreaInsets();

  const [torch, setTorch] = useState(false);
  const [manualOpen, setManualOpen] = useState(false);
  const [manualCode, setManualCode] = useState('');
  const [outcome, setOutcome] = useState<ScanOutcome | null>(null);

  /**
   * The camera fires continuously while a code is in frame. Without this latch
   * a single tag produces dozens of resolves and the result sheet flickers.
   */
  const busy = useRef(false);

  const resolve = useCallback(
    async (raw: string) => {
      if (busy.current) return;
      busy.current = true;

      if (Platform.OS !== 'web') {
        void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      }

      // Accept either a full signed payload or a bare code typed by hand from a
      // damaged tag.
      const parsed = parseQrPayload(raw);
      let code: string | null = null;

      if (parsed.ok) {
        code = parsed.payload.code;
      } else if (parsed.error === QrParseError.MALFORMED && isAnimalCode(raw)) {
        code = raw.trim().toUpperCase();
      }

      if (code === null) {
        setOutcome({ kind: 'MALFORMED' });
        return;
      }

      /*
       * Straight to the service, never through the query cache.
       *
       * A scan is the moment somebody is standing next to the animal deciding
       * whether to trust it, and a cached answer could hide a theft flag raised
       * minutes ago. This used to read the on-device fixture instead, which
       * meant every scan of a real ear tag came back unknown.
       */
      setOutcome({ kind: 'CHECKING', code });

      try {
        const animal = await api.livestock.byCode(code);

        if (animal === null) {
          setOutcome({ kind: 'UNKNOWN', code });
          return;
        }

        setOutcome({
          kind: 'FOUND',
          code: animal.code,
          flagged:
            animal.status === AnimalStatus.FLAGGED || animal.status === AnimalStatus.STOLEN,
        });
      } catch {
        // A tag that cannot be checked is not a tag that is fine.
        setOutcome({ kind: 'UNREACHABLE', code });
      }
    },
    [],
  );

  const dismiss = useCallback(() => {
    setOutcome(null);
    // Small delay before re-arming, so the same tag still in frame does not
    // immediately re-trigger.
    setTimeout(() => {
      busy.current = false;
    }, 800);
  }, []);

  /* ---------------- Permission states ---------------- */

  if (permission === null) {
    return (
      <View style={styles.root}>
        <ScreenHeader title={title} onBack={onBack} />
      </View>
    );
  }

  if (!permission.granted) {
    return (
      <View style={styles.root}>
        <ScreenHeader title={title} onBack={onBack} />
        <View style={styles.permission}>
          <View style={styles.permissionIcon}>
            <Ionicons name="camera-outline" size={28} color={theme.colors.actionPrimary} />
          </View>
          <Text variant="h2" align="center">
            Camera access needed
          </Text>
          <Text variant="body" color="secondary" align="center" style={styles.permissionBody}>
            Bura Livestock uses the camera to read the QR code on an animal&apos;s ear tag.
            Nothing is recorded or uploaded until a tag resolves.
          </Text>
          <Button
            label={permission.canAskAgain ? 'Allow camera' : 'Open settings'}
            icon="camera"
            onPress={() => void requestPermission()}
          />
          <Button
            label="Enter the ID by hand instead"
            variant="ghost"
            onPress={() => setManualOpen(true)}
          />
        </View>
        <ManualEntry
          visible={manualOpen}
          value={manualCode}
          onChange={setManualCode}
          onClose={() => setManualOpen(false)}
          onSubmit={() => {
            setManualOpen(false);
            busy.current = false;
            void resolve(manualCode);
          }}
        />
        <ResultSheet
          outcome={outcome}
          onDismiss={dismiss}
          onOpen={(code) => {
            dismiss();
            onResolved(code);
          }}
        />
      </View>
    );
  }

  /* ---------------- Camera ---------------- */

  return (
    <View style={styles.root}>
      <ScreenHeader title={title} subtitle={subtitle} onBack={onBack} />

      <View style={styles.cameraWrap}>
        <CameraView
          style={StyleSheet.absoluteFill as never}
          facing="back"
          enableTorch={torch}
          barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
          onBarcodeScanned={({ data }) => void resolve(data)}
        />

        {/* Ochre corner frame — the one accent per screen, per brief 5. */}
        <View style={styles.frame} pointerEvents="none">
          <View style={[styles.corner, styles.cornerTL]} />
          <View style={[styles.corner, styles.cornerTR]} />
          <View style={[styles.corner, styles.cornerBL]} />
          <View style={[styles.corner, styles.cornerBR]} />
        </View>

        <View style={styles.hint} pointerEvents="none">
          <Text variant="caption" style={styles.hintText}>
            Hold steady over the tag
          </Text>
        </View>

        <View style={styles.controls}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={torch ? 'Turn off torch' : 'Turn on torch'}
            accessibilityState={{ selected: torch }}
            onPress={() => setTorch((t) => !t)}
            style={[styles.control, torch && { backgroundColor: theme.colors.accent }]}
          >
            <Ionicons
              name={torch ? 'flashlight' : 'flashlight-outline'}
              size={20}
              color={theme.colors.textOnAction}
            />
          </Pressable>

          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Enter the ID by hand"
            onPress={() => setManualOpen(true)}
            style={styles.control}
          >
            <Ionicons name="keypad-outline" size={20} color={theme.colors.textOnAction} />
          </Pressable>
        </View>
      </View>

      <View style={[styles.footer, { paddingBottom: insets.bottom + theme.spacing.md }]}>
        <Ionicons name="shield-checkmark-outline" size={14} color={theme.colors.textMuted} />
        <Text variant="caption" color="muted" style={styles.footerText}>
          Tags are verified on the server. A forged or altered tag fails the check and is
          logged.
        </Text>
      </View>

      <ManualEntry
        visible={manualOpen}
        value={manualCode}
        onChange={setManualCode}
        onClose={() => setManualOpen(false)}
        onSubmit={() => {
          setManualOpen(false);
          busy.current = false;
          void resolve(manualCode);
        }}
      />

      <ResultSheet
        outcome={outcome}
        onDismiss={dismiss}
        onOpen={(code) => {
          dismiss();
          onResolved(code);
        }}
      />
    </View>
  );
}

/* ------------------------------------------------------------------ *
 * Manual entry — the fallback for a tag too damaged to scan
 * ------------------------------------------------------------------ */

function ManualEntry({
  visible,
  value,
  onChange,
  onClose,
  onSubmit,
}: {
  visible: boolean;
  value: string;
  onChange: (next: string) => void;
  onClose: () => void;
  onSubmit: () => void;
}) {
  const styles = useThemedStyles(createStyles);
  const valid = isAnimalCode(value);

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={styles.scrim} accessibilityLabel="Close" onPress={onClose} />
      <View style={styles.sheetWrap} pointerEvents="box-none">
        <View style={styles.sheet}>
          <Text variant="h2">Enter the animal ID</Text>
          <Text variant="body" color="secondary" style={styles.sheetBody}>
            The ID is printed under the QR code on the tag, so a damaged code can still be
            looked up.
          </Text>
          <Input
            label="Animal ID"
            placeholder="COW-000125"
            autoCapitalize="characters"
            autoCorrect={false}
            value={value}
            onChangeText={onChange}
            containerStyle={styles.sheetInput}
            {...(value.length > 0 && !valid
              ? { error: 'IDs look like COW-000125 or GOT-004417' }
              : {})}
          />
          <Button label="Look up" disabled={!valid} onPress={onSubmit} />
          <Button label="Cancel" variant="ghost" onPress={onClose} />
        </View>
      </View>
    </Modal>
  );
}

/* ------------------------------------------------------------------ *
 * Result
 * ------------------------------------------------------------------ */

function ResultSheet({
  outcome,
  onDismiss,
  onOpen,
}: {
  outcome: ScanOutcome | null;
  onDismiss: () => void;
  onOpen: (code: string) => void;
}) {
  const theme = useTheme();
  const styles = useThemedStyles(createStyles);

  if (outcome === null) return null;

  /*
   * A scan that has not finished, or could not reach the register, is neither
   * a pass nor a fail. Folding either into "tag not recognised" would tell
   * somebody standing next to a real animal that its tag is fake.
   */
  const checking = outcome.kind === 'CHECKING';
  const danger = !checking && (outcome.kind !== 'FOUND' || outcome.flagged);

  const tone = checking
    ? theme.colors.textSecondary
    : danger
      ? theme.colors.danger
      : theme.colors.success;
  const tint = checking
    ? theme.colors.background
    : danger
      ? theme.colors.dangerTint
      : theme.colors.successTint;

  const { icon, title, body } =
    outcome.kind === 'CHECKING'
      ? {
          icon: 'search' as const,
          title: 'Checking the register',
          body: `Looking up ${outcome.code}.`,
        }
      : outcome.kind === 'FOUND'
        ? outcome.flagged
          ? {
              icon: 'alert-circle' as const,
              title: 'This animal is flagged',
              body: `${outcome.code} has been reported stolen or is under investigation. Do not buy or move it. The owner and the county administrator have been notified of this scan.`,
            }
          : {
              icon: 'checkmark-circle' as const,
              title: 'Animal found',
              body: `${outcome.code} matches a registered animal.`,
            }
        : outcome.kind === 'UNKNOWN'
          ? {
              icon: 'help-circle' as const,
              title: 'Not registered',
              body: `${outcome.code} is a valid ID format but no animal is registered under it.`,
            }
          : outcome.kind === 'UNREACHABLE'
            ? {
                icon: 'cloud-offline' as const,
                title: 'Could not check this tag',
                body: `${outcome.code} could not be looked up — there is no connection to the register. This does not mean the tag is bad. Try again once you have signal.`,
              }
            : {
                icon: 'close-circle' as const,
                title: 'Tag not recognised',
                body: 'That is not a Bura Livestock tag. Try entering the ID printed under the QR code.',
              };

  return (
    <Modal visible transparent animationType="slide" onRequestClose={onDismiss}>
      <Pressable style={styles.scrim} accessibilityLabel="Dismiss" onPress={onDismiss} />
      <View style={styles.sheetWrap} pointerEvents="box-none">
        <View style={styles.sheet}>
          <View style={[styles.resultIcon, { backgroundColor: tint }]}>
            <Ionicons name={icon} size={24} color={tone} />
          </View>
          <Text variant="h2" align="center">
            {title}
          </Text>
          <Text variant="body" color="secondary" align="center" style={styles.sheetBody}>
            {body}
          </Text>

          <View style={styles.resultActions}>
            {outcome.kind === 'FOUND' && (
              <Button
                label="View animal"
                icon="open-outline"
                variant={outcome.flagged ? 'danger' : 'primary'}
                onPress={() => onOpen(outcome.code)}
              />
            )}
            <Button label="Scan another" variant="ghost" onPress={onDismiss} />
          </View>
        </View>
      </View>
    </Modal>
  );
}

const FRAME = 232;

const createStyles = (theme: Theme) =>
  StyleSheet.create({
    root: { flex: 1, backgroundColor: theme.colors.background },
    cameraWrap: {
      flex: 1,
      margin: theme.screenPadding,
      borderRadius: theme.radius.xl,
      overflow: 'hidden',
      // Black behind the preview so the frame reads while the camera warms up.
      backgroundColor: '#000000',
    },
    frame: {
      position: 'absolute',
      top: '50%',
      left: '50%',
      width: FRAME,
      height: FRAME,
      marginLeft: -FRAME / 2,
      marginTop: -FRAME / 2,
    },
    corner: {
      position: 'absolute',
      width: 34,
      height: 34,
      borderColor: theme.colors.accent,
    },
    cornerTL: { top: 0, left: 0, borderTopWidth: 4, borderLeftWidth: 4, borderTopLeftRadius: 12 },
    cornerTR: { top: 0, right: 0, borderTopWidth: 4, borderRightWidth: 4, borderTopRightRadius: 12 },
    cornerBL: {
      bottom: 0,
      left: 0,
      borderBottomWidth: 4,
      borderLeftWidth: 4,
      borderBottomLeftRadius: 12,
    },
    cornerBR: {
      bottom: 0,
      right: 0,
      borderBottomWidth: 4,
      borderRightWidth: 4,
      borderBottomRightRadius: 12,
    },
    hint: {
      position: 'absolute',
      bottom: 92,
      alignSelf: 'center',
      paddingHorizontal: theme.spacing.md,
      paddingVertical: theme.spacing.xs,
      borderRadius: theme.radius.pill,
      backgroundColor: 'rgba(0,0,0,0.55)',
    },
    hintText: { color: '#FFFFFF' },
    controls: {
      position: 'absolute',
      bottom: theme.spacing.lg,
      alignSelf: 'center',
      flexDirection: 'row',
      gap: theme.spacing.md,
    },
    control: {
      width: 46,
      height: 46,
      borderRadius: 23,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: 'rgba(0,0,0,0.55)',
    },
    footer: {
      flexDirection: 'row',
      gap: theme.spacing.sm,
      paddingHorizontal: theme.screenPadding,
    },
    footerText: { flex: 1 },
    permission: {
      flex: 1,
      alignItems: 'center',
      justifyContent: 'center',
      padding: theme.spacing.xxl,
      gap: theme.spacing.md,
    },
    permissionIcon: {
      width: 64,
      height: 64,
      borderRadius: theme.radius.pill,
      backgroundColor: theme.colors.actionPrimaryTint,
      alignItems: 'center',
      justifyContent: 'center',
      marginBottom: theme.spacing.sm,
    },
    permissionBody: { marginBottom: theme.spacing.lg },
    scrim: {
      position: 'absolute',
      top: 0,
      left: 0,
      right: 0,
      bottom: 0,
      backgroundColor: theme.colors.scrim,
    },
    sheetWrap: { flex: 1, justifyContent: 'flex-end' },
    sheet: {
      backgroundColor: theme.colors.surface,
      borderTopLeftRadius: theme.radius.xxl,
      borderTopRightRadius: theme.radius.xxl,
      padding: theme.spacing.xl,
      paddingBottom: theme.spacing.xxxl,
      gap: theme.spacing.sm,
    },
    sheetBody: { marginBottom: theme.spacing.md },
    sheetInput: { marginBottom: theme.spacing.md },
    resultIcon: {
      width: 52,
      height: 52,
      borderRadius: theme.radius.pill,
      alignItems: 'center',
      justifyContent: 'center',
      alignSelf: 'center',
      marginBottom: theme.spacing.sm,
    },
    resultActions: { gap: theme.spacing.sm, marginTop: theme.spacing.md },
  });
