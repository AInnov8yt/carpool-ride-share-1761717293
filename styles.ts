import { StyleSheet, Platform } from 'react-native';

const baseFontSize = 16;
const scaleFont = (size: number) => size * (Platform.OS === 'ios' ? 1 : 1.1);

export const colors = {
  primary: '#007AFF', // iOS blue
  secondary: '#5856D6',
  background: '#FFFFFF',
  surface: '#F2F2F7',
  textPrimary: '#1C1C1E',
  textSecondary: '#3A3A3C',
  error: '#FF3B30',
  success: '#34C759',
  warning: '#FF9500',
  disabled: '#C7C7CC',
  border: '#D1D1D6',
};

export const spacing = {
  xs: 4,
  sm: 8,
  md: 16,
  lg: 24,
  xl: 32,
};

export const typography = {
  fontSizeBase: baseFontSize,
  fontSizeSmall: scaleFont(12),
  fontSizeMedium: scaleFont(16),
  fontSizeLarge: scaleFont(20),
  fontSizeXLarge: scaleFont(24),
  fontWeightRegular: '400' as const,
  fontWeightMedium: '500' as const,
  fontWeightBold: '700' as const,
  lineHeightSmall: 18,
  lineHeightMedium: 22,
  lineHeightLarge: 28,
};

export const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
  flexRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  flexColumn: {
    flexDirection: 'column',
  },
  centered: {
    justifyContent: 'center',
    alignItems: 'center',
  },
  textPrimary: {
    color: colors.textPrimary,
    fontSize: typography.fontSizeMedium,
    fontWeight: typography.fontWeightRegular,
    lineHeight: typography.lineHeightMedium,
  },
  textSecondary: {
    color: colors.textSecondary,
    fontSize: typography.fontSizeSmall,
    fontWeight: typography.fontWeightRegular,
    lineHeight: typography.lineHeightSmall,
  },
  textBold: {
    fontWeight: typography.fontWeightBold,
  },
  buttonPrimary: {
    backgroundColor: colors.primary,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.lg,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  buttonPrimaryText: {
    color: colors.background,
    fontSize: typography.fontSizeMedium,
    fontWeight: typography.fontWeightMedium,
  },
  input: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 8,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    fontSize: typography.fontSizeMedium,
    color: colors.textPrimary,
    backgroundColor: colors.surface,
  },
  errorText: {
    color: colors.error,
    fontSize: typography.fontSizeSmall,
    marginTop: spacing.xs,
  },
  shadow: {
    ...Platform.select({
      ios: {
        shadowColor: colors.textPrimary,
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.1,
        shadowRadius: 4,
      },
      android: {
        elevation: 3,
      },
    }),
  },
  accessibleTouchable: {
    // Minimum touch target size 48x48 per accessibility guidelines
    minHeight: 48,
    minWidth: 48,
    justifyContent: 'center',
    alignItems: 'center',
  },
});