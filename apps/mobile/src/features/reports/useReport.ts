/**
 * Build and share a role report as a PDF.
 *
 * The sections are assembled from the same rows the screens are showing, so the
 * document always agrees with what the user was just looking at — including
 * when that is nothing. A county on its first day has no livestock, and the
 * report says so rather than printing headings with silence underneath.
 *
 * Sharing rather than silently saving: on Android a file written to app
 * storage is invisible to the user, and the share sheet is how someone
 * actually gets a document into WhatsApp, Drive or email — which is what
 * "download the report" means in practice here.
 */

import { buildReport } from './buildReport';
import { sectionsFor } from './reportSections';
import {
  useCountyAnimals,
  useMarketplace,
  useMyAnimals,
} from '@/features/livestock/useLivestock';
import { roleCountsOf, useCountyUsers } from '@/features/users/useUsers';
import { useProfile } from '@/stores/session';
import { useMutation } from '@tanstack/react-query';
// The legacy entry point: the modern File API is still settling in SDK 57, and
// copying one file is not worth tracking it.
import { cacheDirectory, copyAsync, deleteAsync } from 'expo-file-system/legacy';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import { useCallback } from 'react';
import { Platform } from 'react-native';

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

  // Already cached by the screens, so exporting costs no extra round trip in
  // the common case — and the document matches exactly what was on screen.
  const { data: mine = [] } = useMyAnimals();
  const { data: county = [] } = useCountyAnimals();
  const { data: market = [] } = useMarketplace();
  const { data: users = [] } = useCountyUsers();

  const mutation = useMutation<ReportResult, Error, void>({
    mutationFn: async () => {
      if (profile === null) throw new Error('You must be signed in to export a report.');

      const { html, fileName } = buildReport({
        profile,
        sections: sectionsFor(profile, { mine, county, market }, roleCountsOf(users)),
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
