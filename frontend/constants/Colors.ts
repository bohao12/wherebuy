/**
 * Design tokens for the Coupon Hunter app.
 * Premium dark theme with Chinese e-commerce brand accent colors.
 */

const Colors = {
  // Primary palette
  primary: '#FF6B35',       // Warm orange (coupon/deal energy)
  primaryLight: '#FF8F65',
  primaryDark: '#E55020',
  
  // Accent colors per platform
  jd: '#E2231A',            // JD Red
  taobao: '#FF6A00',        // Taobao Orange
  pdd: '#F23030',           // PDD Red
  
  // Status colors
  success: '#00C853',
  warning: '#FFB300',
  error: '#FF1744',
  info: '#448AFF',
  
  // Neutral palette (dark theme)
  dark: {
    text: '#F5F5F7',
    textSecondary: '#A1A1AA',
    textMuted: '#71717A',
    background: '#09090B',
    surface: '#18181B',
    surfaceElevated: '#27272A',
    surfaceHover: '#3F3F46',
    border: '#27272A',
    borderLight: '#3F3F46',
    tint: '#FF6B35',
    tabIconDefault: '#71717A',
    tabIconSelected: '#FF6B35',
    card: '#18181B',
    cardBorder: '#27272A',
    overlay: 'rgba(0, 0, 0, 0.7)',
  },
  
  // Light theme (for future use)
  light: {
    text: '#09090B',
    textSecondary: '#52525B',
    textMuted: '#A1A1AA',
    background: '#FAFAFA',
    surface: '#FFFFFF',
    surfaceElevated: '#F4F4F5',
    surfaceHover: '#E4E4E7',
    border: '#E4E4E7',
    borderLight: '#F4F4F5',
    tint: '#FF6B35',
    tabIconDefault: '#A1A1AA',
    tabIconSelected: '#FF6B35',
    card: '#FFFFFF',
    cardBorder: '#E4E4E7',
    overlay: 'rgba(0, 0, 0, 0.4)',
  },

  // Gradient definitions (for use in LinearGradient)
  gradients: {
    primary: ['#FF6B35', '#FF8F65'],
    hero: ['#FF6B35', '#E55020', '#C23616'],
    card: ['#18181B', '#27272A'],
    coupon: ['#FF6B35', '#FF3D00'],
    success: ['#00C853', '#00E676'],
  },
} as const;

export default Colors;
