/**
 * What goes in a role report.
 *
 * Pure functions, deliberately kept out of the hook that exports them. The
 * hook has to reach the network and the filesystem; these do not, and a test
 * that only wants to check the shape of a document should not have to boot a
 * Supabase client to do it.
 */

import { ANIMAL_COLUMNS, animalRow, formatMoney, type ReportSection } from './buildReport';
import type { LivestockRow } from '@/api/livestock';
import {
  adminFigures,
  farmerFigures,
  processorFigures,
  traderFigures,
  vetFigures,
  type RoleCounts,
} from '@/features/livestock/dashboardStats';
import { UserRole, VerificationStatus, type Profile } from '@bura/core';

/**
 * Everything a report can draw on.
 *
 * Passed in rather than fetched inside the builders, so they stay pure and
 * testable and the document matches the rows on screen at the moment of export.
 */
export interface ReportData {
  readonly mine: readonly LivestockRow[];
  readonly county: readonly LivestockRow[];
  readonly market: readonly LivestockRow[];
}

export const EMPTY_REPORT_DATA: ReportData = { mine: [], county: [], market: [] };

const NO_USERS: RoleCounts = {
  total: 0,
  farmers: 0,
  traders: 0,
  vetOfficers: 0,
  processors: 0,
};

function rowsOf(animals: readonly LivestockRow[]): readonly (readonly string[])[] {
  return animals.map(animalRow);
}

function farmerSections(data: ReportData): ReportSection[] {
  const figures = farmerFigures(data.mine);

  return [
    {
      heading: 'Herd summary',
      figures: [
        { label: 'Animals', value: String(figures.total) },
        { label: 'Verified', value: String(figures.verified) },
        { label: 'For sale', value: String(figures.forSale) },
        { label: 'Sold', value: String(figures.sold) },
        { label: 'Awaiting vet', value: String(figures.pendingVetChecks) },
      ],
    },
    {
      heading: 'Livestock inventory',
      columns: [...ANIMAL_COLUMNS],
      rows: rowsOf(data.mine),
      emptyNote: 'No animals registered yet.',
    },
    {
      heading: 'Listed for sale',
      columns: ['Tag', 'Breed', 'Ward', 'Asking'],
      rows: data.mine
        .filter((a) => a.askingPrice !== null)
        .map((a) => [
          a.code,
          a.breedName ?? a.speciesKey,
          a.wardName ?? '—',
          a.askingPrice === null ? '—' : formatMoney(a.askingPrice),
        ]),
      emptyNote: 'Nothing listed for sale.',
    },
  ];
}

function traderSections(data: ReportData): ReportSection[] {
  const figures = traderFigures(data.market, data.mine);

  return [
    {
      heading: 'Trading summary',
      figures: [
        { label: 'On market', value: String(figures.availableAnimals) },
        { label: 'Held', value: String(figures.purchased) },
      ],
    },
    {
      heading: 'Animals held',
      columns: [...ANIMAL_COLUMNS],
      rows: rowsOf(data.mine),
      emptyNote: 'No animals currently held.',
    },
    {
      heading: 'Marketplace at time of export',
      columns: ['Tag', 'Breed', 'Ward', 'Seller', 'Asking'],
      rows: data.market.map((a) => [
        a.code,
        a.breedName ?? a.speciesKey,
        a.wardName ?? '—',
        a.ownerName ?? '—',
        a.askingPrice === null ? '—' : formatMoney(a.askingPrice),
      ]),
      emptyNote: 'Nothing on the marketplace.',
    },
  ];
}

function vetSections(data: ReportData): ReportSection[] {
  const figures = vetFigures(data.county);

  const awaiting = data.county.filter(
    (a) =>
      a.verificationStatus === VerificationStatus.UNVERIFIED ||
      a.verificationStatus === VerificationStatus.PENDING,
  );

  return [
    {
      heading: 'Inspection summary',
      figures: [
        { label: 'Awaiting', value: String(figures.pendingInspections) },
        { label: 'Verified', value: String(figures.verifiedAnimals) },
        { label: 'Alerts', value: String(figures.healthAlerts) },
      ],
    },
    {
      heading: 'Inspection queue',
      columns: ['Tag', 'Owner', 'Breed', 'Ward', 'Registered'],
      rows: awaiting.map((a) => [
        a.code,
        a.ownerName ?? '—',
        a.breedName ?? a.speciesKey,
        a.wardName ?? '—',
        new Date(a.registeredAt).toLocaleDateString('en-KE'),
      ]),
      emptyNote: 'The queue is clear.',
    },
    {
      heading: 'All livestock in the county',
      columns: [...ANIMAL_COLUMNS],
      rows: rowsOf(data.county),
      emptyNote: 'No animals are registered in the county yet.',
    },
  ];
}

function processorSections(data: ReportData): ReportSection[] {
  const figures = processorFigures(data.county);

  return [
    {
      heading: 'Facility summary',
      figures: [
        { label: 'Received', value: String(figures.receivedToday) },
        { label: 'In transit', value: String(figures.awaitingProcessing) },
        { label: 'Processed', value: String(figures.processedToday) },
      ],
    },
    {
      heading: 'Animals at the facility',
      columns: [...ANIMAL_COLUMNS],
      rows: rowsOf(data.mine),
      emptyNote: 'Nothing in the facility.',
    },
  ];
}

function adminSections(data: ReportData, users: RoleCounts): ReportSection[] {
  const figures = adminFigures(data.county, users);

  return [
    {
      heading: 'County overview',
      figures: [
        { label: 'Users', value: String(figures.totalUsers) },
        { label: 'Livestock', value: String(figures.totalLivestock) },
        { label: 'Verified', value: String(figures.verifiedLivestock) },
        { label: 'For sale', value: String(figures.forSale) },
        { label: 'Flagged', value: String(figures.flagged) },
      ],
    },
    {
      heading: 'Livestock register',
      columns: [...ANIMAL_COLUMNS],
      rows: rowsOf(data.county),
      emptyNote: 'No animals are registered in the county yet.',
    },
  ];
}

/**
 * The sections a role's report contains.
 *
 * Exported so tests can assert the document's shape — including that an empty
 * county still produces a document which says it is empty.
 */
export function sectionsFor(
  profile: Profile,
  data: ReportData = EMPTY_REPORT_DATA,
  users: RoleCounts = NO_USERS,
): ReportSection[] {
  switch (profile.role) {
    case UserRole.FARMER:
      return farmerSections(data);
    case UserRole.TRADER:
      return traderSections(data);
    case UserRole.VET_OFFICER:
      return vetSections(data);
    case UserRole.PROCESSOR:
      return processorSections(data);
    case UserRole.ADMIN:
      return adminSections(data, users);
    default:
      return [];
  }
}
