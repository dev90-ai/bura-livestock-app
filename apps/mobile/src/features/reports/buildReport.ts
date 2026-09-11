/**
 * Role reports, rendered as print-ready HTML.
 *
 * HTML rather than a PDF library: `expo-print` already turns HTML into a PDF
 * using the platform's own renderer, so a drawing library would add a
 * dependency and a second layout engine to maintain for no gain.
 *
 * Every figure comes from the same source the screens read. A report that
 * disagrees with the app it was exported from is worse than no report — so
 * these functions take the data in rather than inventing their own.
 *
 * The styling is deliberately plain. This is a document a county officer may
 * print, sign and file; it is not a marketing page.
 */

import {
  UserRole,
  type AnimalSummary,
  type Profile,
} from '@bura/core';

export interface ReportSection {
  readonly heading: string;
  /** Rendered as a summary strip of figures. */
  readonly figures?: readonly { readonly label: string; readonly value: string }[];
  readonly columns?: readonly string[];
  readonly rows?: readonly (readonly string[])[];
  /** Shown in place of a table when there is nothing to list. */
  readonly emptyNote?: string;
}

export interface ReportInput {
  readonly profile: Profile;
  readonly sections: readonly ReportSection[];
}

export interface BuiltReport {
  readonly title: string;
  /** Safe for a filesystem, and identifies the role and day at a glance. */
  readonly fileName: string;
  readonly html: string;
}

const ROLE_REPORT_TITLE: Record<string, string> = {
  [UserRole.FARMER]: 'Herd Report',
  [UserRole.TRADER]: 'Trading Report',
  [UserRole.VET_OFFICER]: 'Veterinary Report',
  [UserRole.PROCESSOR]: 'Processing Report',
  [UserRole.ADMIN]: 'County Livestock Report',
};

/** Escape everything interpolated: names and notes are user-controlled text. */
function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function formatDate(date: Date): string {
  return date.toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
}

function formatTime(date: Date): string {
  return date.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
}

function renderSection(section: ReportSection): string {
  const figures =
    section.figures === undefined || section.figures.length === 0
      ? ''
      : `<div class="figures">${section.figures
          .map(
            (f) =>
              `<div class="figure"><span class="figure-value">${escapeHtml(
                f.value,
              )}</span><span class="figure-label">${escapeHtml(f.label)}</span></div>`,
          )
          .join('')}</div>`;

  let table = '';
  if (section.columns !== undefined && (section.rows?.length ?? 0) > 0) {
    const head = section.columns.map((c) => `<th>${escapeHtml(c)}</th>`).join('');
    const body = (section.rows ?? [])
      .map(
        (row) =>
          `<tr>${row.map((cell) => `<td>${escapeHtml(cell)}</td>`).join('')}</tr>`,
      )
      .join('');
    table = `<table><thead><tr>${head}</tr></thead><tbody>${body}</tbody></table>`;
  } else if (section.columns !== undefined) {
    table = `<p class="empty">${escapeHtml(section.emptyNote ?? 'Nothing to report.')}</p>`;
  }

  return `<section><h2>${escapeHtml(section.heading)}</h2>${figures}${table}</section>`;
}

export function buildReport({ profile, sections }: ReportInput): BuiltReport {
  const now = new Date();
  const title = ROLE_REPORT_TITLE[profile.role] ?? 'Livestock Report';

  const ward = profile.locationPath?.ward ?? profile.locationPath?.subCounty ?? 'Tana River';
  const stamp = `${formatDate(now)} at ${formatTime(now)}`;

  const fileName = `bura-${profile.role.toLowerCase().replace(/_/g, '-')}-report-${
    now.toISOString().slice(0, 10)
  }.pdf`;

  const html = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>${escapeHtml(title)}</title>
<style>
  @page { size: A4; margin: 16mm 14mm; }
  * { box-sizing: border-box; }
  body {
    font-family: -apple-system, "Helvetica Neue", Roboto, Arial, sans-serif;
    color: #1B2A24;
    font-size: 11px;
    line-height: 1.45;
    margin: 0;
  }
  header {
    border-bottom: 3px solid #14663F;
    padding-bottom: 10px;
    margin-bottom: 16px;
  }
  .county { font-size: 10px; letter-spacing: 0.08em; text-transform: uppercase; color: #5A6B63; }
  h1 { font-size: 19px; margin: 4px 0 2px; color: #14663F; }
  .stamp { font-size: 10px; color: #5A6B63; }
  .meta {
    display: flex; flex-wrap: wrap; gap: 0 28px;
    background: #F4F7F5; border: 1px solid #DCE5E0;
    padding: 9px 12px; margin-bottom: 18px;
  }
  .meta div { font-size: 10px; }
  .meta span { display: block; color: #5A6B63; font-size: 9px; text-transform: uppercase; letter-spacing: 0.05em; }
  section { margin-bottom: 18px; page-break-inside: avoid; }
  h2 { font-size: 12px; margin: 0 0 8px; color: #14663F; border-bottom: 1px solid #DCE5E0; padding-bottom: 4px; }
  .figures { display: flex; flex-wrap: wrap; gap: 8px; margin-bottom: 10px; }
  .figure { border: 1px solid #DCE5E0; padding: 7px 11px; min-width: 78px; }
  .figure-value { display: block; font-size: 15px; font-weight: 700; color: #14663F; }
  .figure-label { display: block; font-size: 9px; color: #5A6B63; text-transform: uppercase; letter-spacing: 0.04em; }
  table { width: 100%; border-collapse: collapse; }
  th {
    text-align: left; font-size: 9px; text-transform: uppercase; letter-spacing: 0.04em;
    color: #5A6B63; border-bottom: 1px solid #B9C7C0; padding: 5px 6px;
  }
  td { padding: 5px 6px; border-bottom: 1px solid #ECF1EE; font-size: 10.5px; }
  tr:nth-child(even) td { background: #FAFCFB; }
  .empty { color: #5A6B63; font-style: italic; font-size: 10px; }
  footer {
    margin-top: 22px; padding-top: 9px; border-top: 1px solid #DCE5E0;
    font-size: 9px; color: #5A6B63;
  }
</style>
</head>
<body>
  <header>
    <div class="county">Tana River County &middot; Bura Livestock</div>
    <h1>${escapeHtml(title)}</h1>
    <div class="stamp">Generated ${escapeHtml(stamp)}</div>
  </header>

  <div class="meta">
    <div><span>Prepared for</span>${escapeHtml(profile.fullName)}</div>
    <div><span>Role</span>${escapeHtml(profile.role.replace(/_/g, ' '))}</div>
    <div><span>Phone</span>${escapeHtml(profile.phone)}</div>
    <div><span>Location</span>${escapeHtml(ward)}</div>
    <div><span>Status</span>${escapeHtml(profile.verificationStatus)}</div>
  </div>

  ${sections.map(renderSection).join('\n')}

  <footer>
    Generated by Bura Livestock for ${escapeHtml(profile.fullName)} on ${escapeHtml(stamp)}.
    Figures reflect the records held in the system at that moment.
    This document is a record of livestock data and is not a certificate of health or ownership.
  </footer>
</body>
</html>`;

  return { title, fileName, html };
}

/* ------------------------------------------------------------------ *
 * Shared formatting
 * ------------------------------------------------------------------ */

export function formatMoney(value: number): string {
  return `KSh ${Math.round(value).toLocaleString('en-KE')}`;
}

export function formatAge(months: number | null): string {
  if (months === null) return '—';
  const years = Math.floor(months / 12);
  const rest = months % 12;
  if (years === 0) return `${rest}m`;
  return rest === 0 ? `${years}y` : `${years}y ${rest}m`;
}

export function animalRow(animal: AnimalSummary): readonly string[] {
  return [
    animal.code,
    animal.breedName ?? animal.speciesKey,
    animal.sex.replace(/_/g, ' ').toLowerCase(),
    formatAge(animal.estimatedAgeMonths),
    animal.weightKg === null ? '—' : `${animal.weightKg} kg`,
    animal.status.replace(/_/g, ' ').toLowerCase(),
    animal.wardName ?? '—',
  ];
}

export const ANIMAL_COLUMNS = [
  'Tag',
  'Breed',
  'Sex',
  'Age',
  'Weight',
  'Status',
  'Ward',
] as const;
