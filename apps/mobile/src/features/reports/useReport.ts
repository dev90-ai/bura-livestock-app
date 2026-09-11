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
import { useProfile } from '@/stores/session';
import { UserRole, type Profile, type Uuid } from '@bura/core';
import { useMutation } from '@tanstack/react-query';
// The legacy entry point: the modern File API is still settling in SDK 57, and
// a one-line rename is not worth tracking it.
import { moveAsync } from 'expo-file-system/legacy';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import { useCallback } from 'react';
import { Platform } from 'react-native';

function farmerSections(profile: Profile): ReportSection[] {
  const ownerId = profile.id as Uuid;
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
      rows: animalsOf(profile.id as Uuid).map(animalRow),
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

function sectionsFor(profile: Profile): ReportSection[] {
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
  readonly shared: boolean;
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

      const { uri } = await Print.printToFileAsync({ html, base64: false });

      // printToFileAsync names the file with a random uuid. Sharing that would
      // land "a1b2c3-4d5e.pdf" in a supervisor's inbox, so rename it first.
      let target = uri;
      try {
        const directory = uri.slice(0, uri.lastIndexOf('/') + 1);
        const renamed = `${directory}${fileName}`;
        if (renamed !== uri) {
          await moveAsync({ from: uri, to: renamed });
          target = renamed;
        }
      } catch {
        // Renaming is cosmetic. A working share of an ugly filename beats a
        // failed export, so fall back to whatever printToFileAsync produced.
        target = uri;
      }

      const canShare = Platform.OS !== 'web' && (await Sharing.isAvailableAsync());
      if (canShare) {
        await Sharing.shareAsync(target, {
          mimeType: 'application/pdf',
          UTI: 'com.adobe.pdf',
          dialogTitle: 'Share report',
        });
      }

      return { uri: target, fileName, shared: canShare };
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
