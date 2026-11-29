import getSystem from '@/utils/get-system'
const OS = getSystem()

// default theme setting
export const defaultTheme = {
  primary_color: '#785673',
  secondary_color: '#74658D',
  primary_text: '#27222A',
  secondary_text: '#6C626E',
  info_color: '#5B6B91',
  error_color: '#FF3B30',
  warning_color: '#FF9500',
  success_color: '#06943D',
  background_color: '#F6F2F6',
  surface_color: '#FFFBFF',
  font_family: `-apple-system, BlinkMacSystemFont,"Microsoft YaHei UI", "Microsoft YaHei", Roboto, "Helvetica Neue", Arial, sans-serif, "Apple Color Emoji"${
    OS === 'windows' ? ', twemoji mozilla' : ''
  }`,
}

// dark mode
export const defaultDarkTheme = {
  ...defaultTheme,
  primary_color: '#D3B4CF',
  secondary_color: '#BFB0DD',
  primary_text: '#F3EDF2',
  background_color: '#171517',
  surface_color: '#262326',
  secondary_text: '#C2B8C1',
  info_color: '#B7C4E9',
  error_color: '#FF453A',
  warning_color: '#FF9F0A',
  success_color: '#30D158',
}
