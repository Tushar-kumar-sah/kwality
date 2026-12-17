import { useWindowDimensions } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

export function useResponsive() {
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();

  const isCompact = width < 380;
  const isTablet = width >= 768;
  const isLandscape = width > height;

  const horizontalPadding = isTablet ? 24 : isCompact ? 12 : 16;
  const maxContainerWidth = 920;
  const contentWidth = Math.min(width, maxContainerWidth) - horizontalPadding * 2;
  const kpiColumns = isTablet ? 4 : 2;
  const kpiGap = 10;
  const kpiCardWidth = (contentWidth - kpiGap * (kpiColumns - 1)) / kpiColumns;

  return {
    width,
    height,
    insets,
    isCompact,
    isTablet,
    isLandscape,
    horizontalPadding,
    maxContainerWidth,
    contentWidth,
    kpiColumns,
    kpiGap,
    kpiCardWidth,
  };
}
