/**
 * Build and share a role report as a PDF.
 *
 * The sections are assembled from the same in-app data the screens render, so
 * the document always agrees with what the user was just looking at.
 *
 * Sharing rather than silently saving: on Android a file written to app
 * storage is invisible to the user, and the share sheet is how someone
 * actually gets a document into WhatsApp, Drive or email — which is what
 * "download the report" means in practice here.
 */

import {
  ANIMAL_COLUMNS,
  animalRow,
  buildReport,
  formatMoney,
  type ReportSection,
} from './buildReport';
import {
  ALL_ANIMALS,
  MARKET_ANIMALS,
  adminStats,
  animalsOf,
  farmerStats,
  processorStats,
  traderStats,
  vetStats,
} from '@/api/mock/db';
import {
  BATCHES,
  INSPECTIONS,
  InspectionState,
  OFFERS,
  PROCESSING,
  ProcessingStage,
  SALES,
  USERS,
  offersFor,
  salesOf,
} from '@/api/mock/records';
import { demoOwnerId } from '@/api/mock/identity';
import { useProfile } from '@/stores/session';
import { UserRole, type Profile } from '@bura/core';
import { useMutation } from '@tanstack/react-query';
// The legacy entry point: the modern File API is still settling in SDK 57, and
// copying one file is not worth tracking it.
import { cacheDirectory, copyAsync, deleteAsync } from 'expo-file-system/legacy';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import { useCallback } from 'react';
import { Platform } from 'react-native';

function farmerSections(profile: Profile): ReportSection[] {
  // The seeded herd is keyed by fixture id, not the Supabase account id.
  const ownerId = demoOwnerId(profile);
  const herd = animalsOf(ownerId);
  const stats = farmerStats(ownerId);
  const offers = offersFor(ownerId);
  const sales = salesOf(ownerId);

  return [
    {
      heading: 'Herd summary',
      figures: [
        { label: 'Animals', value: String(stats.total) },
        { label: 'Verified', value: String(stats.verified) },
        { label: 'For sale', value: String(stats.forSale) },
        { label: 'Sold', value: String(stats.sold) },
        { label: 'Awaiting vet', value: String(stats.pendingVetChecks) },
      ],
    },
    {
      heading: 'Livestock inventory',
      columns: [...ANIMAL_COLUMNS],
      rows: herd.map(animalRow),
      emptyNote: 'No animals registered yet.',
    },
    {
      heading: 'Open offers',
      columns: ['Tag', 'Buyer', 'Offer', 'Asking', 'Status'],
      rows: offers.map((o) => [
        o.animal.code,
        o.buyerName,
        formatMoney(o.amount),
        formatMoney(o.askingPrice),
        o.status.replace(/_/g, ' ').toLowerCase(),
      ]),
      emptyNote: 'No offers are open.',
    },
    {
      heading: 'Sales',
      columns: ['Tag', 'Buyer', 'Amount', 'Status', 'When'],
      rows: sales.map((s) => [
        s.animal.code,
        s.counterpartyName,
        formatMoney(s.amount),
        s.status.replace(/_/g, ' ').toLowerCase(),
        s.whenLabel,
      ]),
      emptyNote: 'No completed sales.',
    },
  ];
}

function traderSections(profile: Profile): ReportSection[] {
  const stats = traderStats();
  const purchases = SALES;

  return [
    {
      heading: 'Trading summary',
      figures: [
        { label: 'On market', value: String(stats.availableAnimals) },
        { label: 'Open offers', value: String(stats.activeOffers) },
        { label: 'Purchased', value: String(stats.purchased) },
        { label: 'Spend', value: formatMoney(stats.spendThisMonth) },
      ],
    },
    {
      heading: 'Animals owned',
      columns: [...ANIMAL_COLUMNS],
      rows: animalsOf(demoOwnerId(profile)).map(animalRow),
      emptyNote: 'No animals currently held.',
    },
    {
      heading: 'Offers placed',
      columns: ['Tag', 'Seller', 'Offer', 'Asking', 'Status'],
      rows: OFFERS.map((o) => [
        o.animal.code,
        o.sellerName,
        formatMoney(o.amount),
        formatMoney(o.askingPrice),
        o.status.replace(/_/g, ' ').toLowerCase(),
      ]),
      emptyNote: 'No offers placed.',
    },
    {
      heading: 'Purchases',
      columns: ['Tag', 'Counterparty', 'Amount', 'Status', 'When'],
      rows: purchases.map((s) => [
        s.animal.code,
        s.counterpartyName,
        formatMoney(s.amount),
        s.status.replace(/_/g, ' ').toLowerCase(),
        s.whenLabel,
      ]),
      emptyNote: 'No purchases recorded.',
    },
    {
      heading: 'Marketplace at time of export',
      columns: ['Tag', 'Breed', 'Ward', 'Asking'],
      rows: MARKET_ANIMALS.map((a) => [
        a.code,
        a.breedName ?? a.speciesKey,
        a.wardName ?? '—',
        a.askingPrice === null ? '—' : formatMoney(a.askingPrice),
      ]),
      emptyNote: 'Nothing on the marketplace.',
    },
  ];
}

function vetSections(): ReportSection[] {
  const stats = vetStats();

  return [
    {
      heading: 'Inspection summary',
      figures: [
        { label: 'Pending', value: String(stats.pendingInspections) },
        { label: 'Verified', value: String(stats.verifiedAnimals) },
        { label: 'Alerts', value: String(stats.healthAlerts) },
        { label: 'Vaccinations', value: String(stats.vaccinationsThisMonth) },
      ],
    },
    {
      heading: 'Inspection queue',
      columns: ['Tag', 'Owner', 'State', 'When', 'Note'],
      rows: INSPECTIONS.filter(
        (i) =>
          i.state === InspectionState.REQUESTED ||
          i.state === InspectionState.SCHEDULED ||
          i.state === InspectionState.REJECTED,
      ).map((i) => [
        i.animal.code,
        i.farmerName,
        i.state.toLowerCase(),
        i.whenLabel,
        i.note ?? '—',
      ]),
      emptyNote: 'The queue is clear.',
    },
    {
      heading: 'Completed inspections',
      columns: ['Tag', 'Owner', 'Breed', 'Ward', 'When'],
      rows: INSPECTIONS.filter((i) => i.state === InspectionState.COMPLETED).map((i) => [
        i.animal.code,
        i.farmerName,
        i.animal.breedName ?? i.animal.speciesKey,
        i.animal.wardName ?? '—',
        i.whenLabel,
      ]),
      emptyNote: 'No completed inspections.',
    },
    {
      heading: 'All livestock in the county',
      columns: [...ANIMAL_COLUMNS],
      rows: ALL_ANIMALS.map(animalRow),
    },
  ];
}

function processorSections(): ReportSection[] {
  const stats = processorStats();

  return [
    {
      heading: 'Facility summary',
      figures: [
        { label: 'Received', value: String(stats.receivedToday) },
        { label: 'In transit', value: String(stats.awaitingProcessing) },
        { label: 'Processed', value: String(stats.processedToday) },
        { label: 'Batches', value: String(BATCHES.length) },
      ],
    },
    {
      heading: 'On the processing floor',
      columns: ['Tag', 'Stage', 'Live weight', 'Carcass', 'When'],
      rows: PROCESSING.map((p) => [
        p.animal.code,
        p.stage.toLowerCase(),
        `${p.liveWeightKg} kg`,
        p.carcassWeightKg === null ? '—' : `${p.carcassWeightKg} kg`,
        p.whenLabel,
      ]),
      emptyNote: 'Nothing in the facility.',
    },
    {
      heading: 'Meat batches',
      columns: ['Batch', 'From', 'Processed', 'Yield', 'Destination', 'Ready'],
      rows: BATCHES.map((b) => [
        b.code,
        b.animal.code,
        `${b.processedKg} kg`,
        `${b.yieldPercent}%`,
        b.destination,
        b.ready ? 'yes' : 'dispatched',
      ]),
      emptyNote: 'No batches produced.',
    },
    {
      heading: 'Incoming',
      columns: ['Tag', 'Breed', 'Live weight', 'Ward'],
      rows: PROCESSING.filter((p) => p.stage === ProcessingStage.AWAITING).map((p) => [
        p.animal.code,
        p.animal.breedName ?? p.animal.speciesKey,
        `${p.liveWeightKg} kg`,
        p.animal.wardName ?? '—',
      ]),
      emptyNote: 'Nothing incoming.',
    },
  ];
}

function adminSections(): ReportSection[] {
  const stats = adminStats();

  return [
    {
      heading: 'County overview',
      figures: [
        { label: 'Users', value: String(stats.totalUsers) },
        { label: 'Livestock', value: String(stats.totalLivestock) },
        { label: 'Verified', value: String(stats.verifiedLivestock) },
        { label: 'For sale', value: String(stats.forSale) },
        { label: 'Transactions', value: String(stats.completedTransactions) },
        { label: 'Flagged', value: String(stats.flagged) },
      ],
    },
    {
      heading: 'Registered accounts',
      columns: ['Name', 'Role', 'Phone', 'Ward', 'Status', 'Animals'],
      rows: USERS.map((u) => [
        u.name,
        u.role.replace(/_/g, ' ').toLowerCase(),
        u.phone,
        u.ward ?? '—',
        u.verification.toLowerCase(),
        String(u.animalCount),
      ]),
    },
    {
      heading: 'Livestock register',
      columns: [...ANIMAL_COLUMNS],
      rows: ALL_ANIMALS.map(animalRow),
    },
    {
      heading: 'Meat batches',
      columns: ['Batch', 'From', 'Processed', 'Yield', 'Destination'],
      rows: BATCHES.map((b) => [
        b.code,
        b.animal.code,
        `${b.processedKg} kg`,
        `${b.yieldPercent}%`,
        b.destination,
      ]),
      emptyNote: 'No batches produced.',
    },
  ];
}

/**
 * The sections a given role's report contains.
 *
 * Exported so tests can assert the document has rows in it. That is not
 * academic: the first version produced headings with nothing underneath,
 * because the herd lookup was keyed by an id that no longer matched.
 */
export function sectionsFor(profile: Profile): ReportSection[] {
  switch (profile.role) {
    case UserRole.FARMER:
      return farmerSections(profile);
    case UserRole.TRADER:
      return traderSections(profile);
    case UserRole.VET_OFFICER:
      return vetSections();
    case UserRole.PROCESSOR:
      return processorSections();
    case UserRole.ADMIN:
      return adminSections();
    default:
      return [];
  }
}

export interface ReportResult {
  readonly uri: string;
  readonly fileName: string;
  /** True when the share sheet opened; false when we fell back to printing. */
  readonly shared: boolean;
  /** True when the document reached the user by the system print dialog. */
  readonly printed: boolean;
  /** What was attempted, in order. Surfaced only when everything failed. */
  readonly trail: readonly string[];
}

/** Trim a platform error down to something that fits on a phone screen. */
function brief(error: unknown): string {
  const message = error instanceof Error ? error.message : String(error);
  return message.replace(/\s+/g, ' ').slice(0, 120);
}

/**
 * Generate the caller's report and open the share sheet.
 *
 * Returns the file location either way, so a caller can tell the user where it
 * went when sharing is unavailable.
 */
export function useReportExport() {
  const profile = useProfile();

  const mutation = useMutation<ReportResult, Error, void>({
    mutationFn: async () => {
      if (profile === null) throw new Error('You must be signed in to export a report.');

      const { html, fileName } = buildReport({
        profile,
        sections: sectionsFor(profile),
      });

      /*
       * Getting the document to the user is the hard half, not making it.
       *
       * `Sharing.shareAsync` hands a file to another app through Android's
       * FileProvider, which only exposes directories the host app declares.
       * Under Expo Go the host is Expo Go, and its declarations do not cover
       * everywhere a file can legitimately be written — which is why sharing
       * can fail with "Not allowed to read file under given URL" even though
       * the PDF exists and is perfectly readable by us.
       *
       * So: try the share sheet from the nicely named copy, then from wherever
       * print originally put it, and if the provider refuses both, hand the
       * document to the system print dialog instead. That route does not go
       * through a FileProvider at all, and "Save as PDF" there puts the file in
       * the user's own Downloads. One of the three always works.
       */
      const trail: string[] = [];

      const { uri } = await Print.printToFileAsync({ html, base64: false });
      trail.push(`printed to ${uri}`);

      let target = uri;
      if (cacheDirectory != null) {
        try {
          const destination = `${cacheDirectory}${fileName}`;
          // A second export the same day would otherwise hit an existing file.
          await deleteAsync(destination, { idempotent: true });
          await copyAsync({ from: uri, to: destination });
          target = destination;
          trail.push('copied to cache root');
        } catch (copyError) {
          target = uri;
          trail.push(`copy failed: ${brief(copyError)}`);
        }
      }

      const options = {
        mimeType: 'application/pdf',
        UTI: 'com.adobe.pdf',
        dialogTitle: 'Share report',
      };

      const canShare = Platform.OS !== 'web' && (await Sharing.isAvailableAsync());

      if (canShare) {
        try {
          await Sharing.shareAsync(target, options);
          return { uri: target, fileName, shared: true, printed: false, trail };
        } catch (first) {
          trail.push(`share failed: ${brief(first)}`);
        }

        if (target !== uri) {
          try {
            await Sharing.shareAsync(uri, options);
            return { uri, fileName, shared: true, printed: false, trail };
          } catch (second) {
            trail.push(`share from original failed: ${brief(second)}`);
          }
        }
      } else {
        trail.push('sharing unavailable on this device');
      }

      // Last resort, and the one that does not depend on a FileProvider.
      try {
        await Print.printAsync({ html });
        trail.push('opened the system print dialog');
        return { uri: target, fileName, shared: false, printed: true, trail };
      } catch (printError) {
        trail.push(`print dialog failed: ${brief(printError)}`);
      }

      throw new Error(`Could not open the report.\n${trail.join('\n')}`);
    },
  });

  const exportReport = useCallback(() => mutation.mutate(), [mutation]);

  return {
    exportReport,
    isExporting: mutation.isPending,
    error: mutation.error,
    result: mutation.data,
    reset: mutation.reset,
  };
}
