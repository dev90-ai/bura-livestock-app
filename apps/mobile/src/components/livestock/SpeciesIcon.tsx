/**
 * Species glyph.
 *
 * Icon sets are inconsistent about livestock: MaterialCommunityIcons has cow,
 * sheep and donkey; MaterialIcons has goat; nothing ships a camel. Rather than
 * substitute a horse for a camel — which would look careless to a Tana River
 * pastoralist who keeps them — a species with no accurate glyph falls back to
 * its three-letter code.
 *
 * The previous mapping used Ionicons and rendered cattle as an apple and sheep
 * as a cloud, which is exactly the kind of thing that only shows up when you
 * actually look at the screen.
 */

import { useTheme } from '@/theme/ThemeProvider';
import { Text } from '@/components/ui/Text';
import { MaterialCommunityIcons, MaterialIcons } from '@expo/vector-icons';
import { SPECIES_PREFIX } from '@bura/core';

export interface SpeciesIconProps {
  speciesKey: string;
  size?: number;
  color?: string;
}

export function SpeciesIcon({ speciesKey, size = 22, color }: SpeciesIconProps) {
  const theme = useTheme();
  const tint = color ?? theme.colors.textMuted;

  switch (speciesKey) {
    case 'CATTLE':
      return <MaterialCommunityIcons name="cow" size={size} color={tint} />;
    case 'SHEEP':
      return <MaterialCommunityIcons name="sheep" size={size} color={tint} />;
    case 'DONKEY':
      return <MaterialCommunityIcons name="donkey" size={size} color={tint} />;
    case 'GOAT':
      return <MaterialIcons name="goat" size={size} color={tint} />;
    default: {
      // Camel, and any species added later before an icon exists for it.
      const code =
        SPECIES_PREFIX[speciesKey as keyof typeof SPECIES_PREFIX] ??
        speciesKey.slice(0, 3).toUpperCase();
      return (
        <Text variant="micro" style={{ color: tint }}>
          {code}
        </Text>
      );
    }
  }
}
