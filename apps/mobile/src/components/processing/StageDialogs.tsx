/**
 * The two forms the abattoir floor needs: recording a slaughter, and making a
 * batch out of the carcass.
 *
 * Both are modals rather than screens because each is a short, single-purpose
 * entry made standing next to the animal, and neither is worth losing the list
 * behind it.
 *
 * The choices are chips rather than a picker: there are three to six options in
 * each case, they all fit, and a chip tells you what the alternatives are
 * without a tap. Halal is first in the slaughter list because it is what most
 * of this county buys.
 */

import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { FilterChips } from '@/components/ui/ListKit';
import { Text } from '@/components/ui/Text';
import { useThemedStyles } from '@/theme/ThemeProvider';
import type {
  CarcassGrade,
  DestinationType,
  InspectionResult,
  MeatProductType,
  SlaughterMethod,
  StorageCondition,
} from '@/api/processing';
import type { Theme } from '@bura/core';
import { useEffect, useState } from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';

/** Shared chrome, so the two dialogs cannot drift apart visually. */
function Sheet({
  visible,
  title,
  description,
  busy,
  onCancel,
  children,
  footer,
}: {
  visible: boolean;
  title: string;
  description?: string;
  busy: boolean;
  onCancel: () => void;
  children: React.ReactNode;
  footer: React.ReactNode;
}) {
  const styles = useThemedStyles(createStyles);

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onCancel}>
      <KeyboardAvoidingView
        style={styles.fill}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <Pressable style={styles.scrim} onPress={busy ? undefined : onCancel} />
        <View style={styles.sheet}>
          <ScrollView keyboardShouldPersistTaps="handled" bounces={false}>
            <Text variant="h3">{title}</Text>
            {description !== undefined ? (
              <Text variant="body" color="muted" style={styles.description}>
                {description}
              </Text>
            ) : null}
            {children}
            <View style={styles.actions}>{footer}</View>
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

export interface SlaughterDialogProps {
  readonly visible: boolean;
  readonly animalCode: string;
  readonly busy: boolean;
  readonly onCancel: () => void;
  readonly onConfirm: (
    method: SlaughterMethod,
    carcassWeightKg: number,
    grade: CarcassGrade | null,
  ) => void;
}

export function SlaughterDialog({
  visible,
  animalCode,
  busy,
  onCancel,
  onConfirm,
}: SlaughterDialogProps) {
  const styles = useThemedStyles(createStyles);

  const [method, setMethod] = useState<SlaughterMethod>('HALAL');
  const [grade, setGrade] = useState<CarcassGrade>('CHOICE');
  const [weight, setWeight] = useState('');
  const [touched, setTouched] = useState(false);

  useEffect(() => {
    if (!visible) return;
    setMethod('HALAL');
    setGrade('CHOICE');
    setWeight('');
    setTouched(false);
  }, [visible]);

  const parsed = Number.parseFloat(weight.replace(/[^0-9.]/g, ''));
  const valid = Number.isFinite(parsed) && parsed > 0;

  return (
    <Sheet
      visible={visible}
      title="Record slaughter"
      description={`${animalCode} has passed ante-mortem inspection. Record how it was slaughtered and the carcass it produced.`}
      busy={busy}
      onCancel={onCancel}
      footer={
        <>
          <Button
            label="Cancel"
            variant="ghost"
            onPress={onCancel}
            disabled={busy}
            style={styles.action}
          />
          <Button
            label="Record"
            onPress={() => {
              setTouched(true);
              if (!valid) return;
              onConfirm(method, parsed, grade);
            }}
            loading={busy}
            disabled={busy}
            style={styles.action}
          />
        </>
      }
    >
      <Text variant="label" color="muted" style={styles.groupLabel}>
        Method
      </Text>
      <FilterChips
        selected={method}
        onSelect={setMethod}
        options={[
          { value: 'HALAL', label: 'Halal' },
          { value: 'CAPTIVE_BOLT', label: 'Captive bolt' },
          { value: 'ELECTRICAL_STUNNING', label: 'Electrical' },
        ]}
      />

      <Input
        label="Carcass weight (kg)"
        value={weight}
        onChangeText={(next) => {
          setWeight(next);
          setTouched(true);
        }}
        keyboardType="numeric"
        placeholder="e.g. 152.5"
        error={touched && !valid ? 'Enter a weight greater than zero.' : undefined}
      />

      <Text variant="label" color="muted" style={styles.groupLabel}>
        Grade
      </Text>
      <FilterChips
        selected={grade}
        onSelect={setGrade}
        options={[
          { value: 'PRIME', label: 'Prime' },
          { value: 'CHOICE', label: 'Choice' },
          { value: 'STANDARD', label: 'Standard' },
          { value: 'COMMERCIAL', label: 'Commercial' },
          { value: 'MANUFACTURING', label: 'Manufacturing' },
        ]}
      />
    </Sheet>
  );
}

export interface BatchDialogProps {
  readonly visible: boolean;
  readonly animalCode: string;
  readonly busy: boolean;
  readonly onCancel: () => void;
  readonly onConfirm: (input: {
    productType: MeatProductType;
    weightKg: number;
    storage: StorageCondition;
    destinationType: DestinationType | null;
    destinationName: string | null;
  }) => void;
}

export function BatchDialog({
  visible,
  animalCode,
  busy,
  onCancel,
  onConfirm,
}: BatchDialogProps) {
  const styles = useThemedStyles(createStyles);

  const [productType, setProductType] = useState<MeatProductType>('HALF_CARCASS');
  const [storage, setStorage] = useState<StorageCondition>('CHILLED');
  const [destination, setDestination] = useState<DestinationType>('BUTCHERY');
  const [weight, setWeight] = useState('');
  const [name, setName] = useState('');
  const [touched, setTouched] = useState(false);

  useEffect(() => {
    if (!visible) return;
    setProductType('HALF_CARCASS');
    setStorage('CHILLED');
    setDestination('BUTCHERY');
    setWeight('');
    setName('');
    setTouched(false);
  }, [visible]);

  const parsed = Number.parseFloat(weight.replace(/[^0-9.]/g, ''));
  const valid = Number.isFinite(parsed) && parsed > 0;

  return (
    <Sheet
      visible={visible}
      title="Create a batch"
      description={`The batch gets its own code, and that code traces back to ${animalCode}.`}
      busy={busy}
      onCancel={onCancel}
      footer={
        <>
          <Button
            label="Cancel"
            variant="ghost"
            onPress={onCancel}
            disabled={busy}
            style={styles.action}
          />
          <Button
            label="Create batch"
            onPress={() => {
              setTouched(true);
              if (!valid) return;
              onConfirm({
                productType,
                weightKg: parsed,
                storage,
                destinationType: destination,
                destinationName: name.trim() === '' ? null : name.trim(),
              });
            }}
            loading={busy}
            disabled={busy}
            style={styles.action}
          />
        </>
      }
    >
      <Text variant="label" color="muted" style={styles.groupLabel}>
        Product
      </Text>
      <FilterChips
        selected={productType}
        onSelect={setProductType}
        options={[
          { value: 'WHOLE_CARCASS', label: 'Whole carcass' },
          { value: 'HALF_CARCASS', label: 'Half carcass' },
          { value: 'PRIMAL_CUT', label: 'Primal cut' },
          { value: 'MINCE', label: 'Mince' },
          { value: 'OFFAL', label: 'Offal' },
          { value: 'HIDE', label: 'Hide' },
        ]}
      />

      <Input
        label="Weight (kg)"
        value={weight}
        onChangeText={(next) => {
          setWeight(next);
          setTouched(true);
        }}
        keyboardType="numeric"
        placeholder="e.g. 74.25"
        error={touched && !valid ? 'Enter a weight greater than zero.' : undefined}
      />

      <Text variant="label" color="muted" style={styles.groupLabel}>
        Storage
      </Text>
      <FilterChips
        selected={storage}
        onSelect={setStorage}
        options={[
          { value: 'CHILLED', label: 'Chilled' },
          { value: 'FROZEN', label: 'Frozen' },
          { value: 'AMBIENT', label: 'Ambient' },
        ]}
      />

      <Text variant="label" color="muted" style={styles.groupLabel}>
        Destination
      </Text>
      <FilterChips
        selected={destination}
        onSelect={setDestination}
        options={[
          { value: 'BUTCHERY', label: 'Butchery' },
          { value: 'WHOLESALER', label: 'Wholesaler' },
          { value: 'MARKET', label: 'Market' },
          { value: 'INSTITUTIONAL', label: 'Institutional' },
          { value: 'EXPORT', label: 'Export' },
        ]}
      />

      <Input
        label="Destination name (optional)"
        value={name}
        onChangeText={setName}
        placeholder="e.g. Bura Meat Centre"
      />
    </Sheet>
  );
}

export interface InspectionDialogProps {
  readonly visible: boolean;
  readonly animalCode: string;
  readonly stage: 'ANTE_MORTEM' | 'POST_MORTEM';
  readonly busy: boolean;
  readonly onCancel: () => void;
  readonly onConfirm: (result: InspectionResult, notes: string | null) => void;
}

/**
 * The veterinary officer's judgement on a carcass or a live animal.
 *
 * Notes are optional on a pass and expected on a refusal: "why was this
 * condemned" is the question the record exists to answer, and an empty field
 * there makes the whole inspection worthless as evidence.
 */
export function InspectionDialog({
  visible,
  animalCode,
  stage,
  busy,
  onCancel,
  onConfirm,
}: InspectionDialogProps) {
  const styles = useThemedStyles(createStyles);

  const [result, setResult] = useState<InspectionResult>('PASS');
  const [notes, setNotes] = useState('');
  const [touched, setTouched] = useState(false);

  useEffect(() => {
    if (!visible) return;
    setResult('PASS');
    setNotes('');
    setTouched(false);
  }, [visible]);

  const ante = stage === 'ANTE_MORTEM';
  const needsReason = result === 'REJECT' && notes.trim() === '';

  return (
    <Sheet
      visible={visible}
      title={ante ? 'Ante-mortem inspection' : 'Post-mortem inspection'}
      description={
        ante
          ? `Is ${animalCode} fit for slaughter? A refusal takes it out of the food chain.`
          : `Is the carcass from ${animalCode} fit for human consumption? A refusal condemns it.`
      }
      busy={busy}
      onCancel={onCancel}
      footer={
        <>
          <Button
            label="Cancel"
            variant="ghost"
            onPress={onCancel}
            disabled={busy}
            style={styles.action}
          />
          <Button
            label="Record"
            variant={result === 'REJECT' ? 'danger' : 'primary'}
            onPress={() => {
              setTouched(true);
              if (needsReason) return;
              onConfirm(result, notes.trim() === '' ? null : notes.trim());
            }}
            loading={busy}
            disabled={busy}
            style={styles.action}
          />
        </>
      }
    >
      <Text variant="label" color="muted" style={styles.groupLabel}>
        Result
      </Text>
      <FilterChips
        selected={result}
        onSelect={setResult}
        options={[
          { value: 'PASS', label: 'Pass' },
          { value: 'CONDITIONAL', label: 'Conditional' },
          { value: 'REJECT', label: ante ? 'Reject' : 'Condemn' },
        ]}
      />

      <Input
        label={result === 'PASS' ? 'Notes (optional)' : 'Reason'}
        value={notes}
        onChangeText={(next) => {
          setNotes(next);
          setTouched(true);
        }}
        placeholder={
          result === 'REJECT'
            ? ante
              ? 'e.g. Lame, signs of fever'
              : 'e.g. Lesions on the liver'
            : 'e.g. Fit, no findings'
        }
        multiline
        error={touched && needsReason ? 'Say why it was refused.' : undefined}
      />
    </Sheet>
  );
}

const createStyles = (theme: Theme) =>
  StyleSheet.create({
    fill: { flex: 1, justifyContent: 'flex-end' },
    scrim: { ...(StyleSheet.absoluteFill as object), backgroundColor: 'rgba(0,0,0,0.45)' },
    sheet: {
      backgroundColor: theme.colors.surface,
      borderTopLeftRadius: theme.radius.lg,
      borderTopRightRadius: theme.radius.lg,
      padding: theme.screenPadding,
      paddingBottom: theme.spacing.xl,
      maxHeight: '88%',
    },
    description: { marginTop: theme.spacing.xs, marginBottom: theme.spacing.md },
    groupLabel: { marginTop: theme.spacing.md, marginBottom: theme.spacing.xs },
    actions: { flexDirection: 'row', gap: theme.spacing.sm, marginTop: theme.spacing.lg },
    action: { flex: 1 },
  });
