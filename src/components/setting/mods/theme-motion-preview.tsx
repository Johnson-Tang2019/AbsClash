import {
  ExpandMoreRounded,
  NotificationsOutlined,
  RouterOutlined,
  SpeedOutlined,
} from '@mui/icons-material'
import {
  Accordion,
  AccordionDetails,
  AccordionSummary,
  Box,
  Button,
  Chip,
  LinearProgress,
  Paper,
  Stack,
  Switch,
  Tab,
  Tabs,
  Typography,
  useTheme,
} from '@mui/material'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'

import { MotionPagePanel } from '@/components/base/motion-page-panel'
import { defaultDarkTheme, defaultTheme } from '@/pages/_theme'
import type { PageMotion } from '@/utils/motion'

export function ThemeMotionPreview({
  primary,
  secondary,
  motion,
  onMotionChange,
}: {
  primary?: string
  secondary?: string
  motion: PageMotion
  onMotionChange: (value: PageMotion) => void
}) {
  const { t } = useTranslation()
  const { palette } = useTheme()
  const [dark, setDark] = useState(palette.mode === 'dark')
  const [page, setPage] = useState({ index: 0, direction: 1 })
  const { index, direction } = page
  const [enabled, setEnabled] = useState(true)
  const [expanded, setExpanded] = useState(false)
  const sample = dark ? defaultDarkTheme : defaultTheme
  const color = (value: string | undefined, fallback: string) =>
    value && CSS.supports('color', value) ? value : fallback
  const labels = ['overview', 'proxy', 'activity'] as const
  const icons = [SpeedOutlined, RouterOutlined, NotificationsOutlined]
  const Icon = icons[index]

  const choose = (next: number) => {
    if (next < 0 || next >= labels.length || next === index) return false
    setPage({ index: next, direction: next - index })
    return true
  }

  return (
    <Accordion
      disableGutters
      elevation={0}
      sx={{ mb: 1, '&::before': { display: 'none' } }}
      expanded={expanded}
      onChange={(_, value) => setExpanded(value)}
    >
      <AccordionSummary
        id="theme-preview-heading"
        aria-controls="theme-preview-details"
        expandIcon={<ExpandMoreRounded />}
      >
        {t('settings.motion.preview')}
      </AccordionSummary>
      <AccordionDetails id="theme-preview-details" sx={{ pt: 0, px: 0.75 }}>
        {expanded && (
          <Paper
            variant="outlined"
            className="motion-theme-preview"
            sx={{
              p: 1,
              overflow: 'hidden',
              bgcolor: dark ? '#23202b' : '#fff7fa',
              color: dark ? '#f7f1f5' : '#392a35',
            }}
          >
            <Stack
              direction="row"
              spacing={0.5}
              sx={{ alignItems: 'center', mb: 0.75 }}
            >
              <Button
                aria-pressed={!dark}
                size="small"
                variant={!dark ? 'contained' : 'text'}
                onClick={() => setDark(false)}
              >
                {t('settings.motion.light')}
              </Button>
              <Button
                aria-pressed={dark}
                size="small"
                variant={dark ? 'contained' : 'text'}
                onClick={() => setDark(true)}
              >
                {t('settings.motion.dark')}
              </Button>
            </Stack>
            <Stack
              direction="row"
              spacing={0.5}
              role="group"
              aria-label={t('settings.motion.animation')}
              sx={{ mb: 0.5 }}
            >
              <Button
                size="small"
                aria-pressed={motion === 'fade'}
                onClick={() => onMotionChange('fade')}
              >
                {t('settings.motion.fade')}
              </Button>
              <Button
                size="small"
                aria-pressed={motion === 'slide'}
                onClick={() => onMotionChange('slide')}
              >
                {t('settings.motion.slide')}
              </Button>
            </Stack>
            <Tabs
              variant="fullWidth"
              sx={{
                minHeight: 36,
                '& .MuiTab-root': { minHeight: 36, minWidth: 0, px: 0.5 },
                '& .MuiTabs-indicator': {
                  backgroundColor: color(primary, sample.primary_color),
                },
              }}
              value={index}
              onChange={(_, next: number) => choose(next)}
              aria-label={t('settings.motion.preview')}
            >
              {labels.map((key, position) => (
                <Tab
                  key={key}
                  id={'theme-preview-tab-' + position}
                  aria-controls="theme-preview-panel"
                  label={t(`settings.motion.${key}`)}
                  sx={{
                    color: 'inherit',
                    '&.Mui-selected': { color: 'inherit', fontWeight: 700 },
                  }}
                />
              ))}
            </Tabs>
            <Box sx={{ overflow: 'hidden', pt: 1 }}>
              <MotionPagePanel
                key={index}
                motion={motion}
                id="theme-preview-panel"
                labelledBy={'theme-preview-tab-' + index}
                direction={direction}
                onStep={(step) => choose(index + step)}
              >
                <Stack
                  direction="row"
                  spacing={1}
                  sx={{ minHeight: 72, alignItems: 'center', px: 1 }}
                >
                  <Box
                    className="motion-status-glyph"
                    sx={{
                      display: 'grid',
                      placeItems: 'center',
                      color: color(primary, sample.primary_color),
                      width: 42,
                      height: 42,
                      borderRadius: 2,
                      bgcolor: dark ? '#38313e' : '#fbe8f1',
                    }}
                  >
                    <Icon />
                  </Box>
                  <Box sx={{ minWidth: 0, flex: 1 }}>
                    <Typography variant="subtitle2">
                      {t(`settings.motion.${labels[index]}`)}
                    </Typography>
                    {index === 0 && (
                      <LinearProgress
                        variant="determinate"
                        value={65}
                        sx={{
                          mt: 0.75,
                          '& .MuiLinearProgress-bar': {
                            backgroundColor: color(
                              secondary,
                              sample.secondary_color,
                            ),
                          },
                        }}
                      />
                    )}
                    {index === 1 && (
                      <Chip
                        key={String(enabled)}
                        className="motion-state-entry"
                        size="small"
                        label={t(
                          enabled
                            ? 'settings.motion.enabled'
                            : 'settings.motion.disabled',
                        )}
                        sx={{ color: 'inherit' }}
                      />
                    )}
                    {index === 2 && (
                      <Typography
                        className="motion-state-entry"
                        variant="body2"
                      >
                        {t('settings.motion.exampleNotice')}
                      </Typography>
                    )}
                  </Box>
                  {index === 1 && (
                    <Switch
                      checked={enabled}
                      slotProps={{
                        input: {
                          role: 'switch',
                          'aria-label': t('settings.motion.proxy'),
                        },
                      }}
                      onChange={(_, checked) => setEnabled(checked)}
                    />
                  )}
                </Stack>
              </MotionPagePanel>
            </Box>
          </Paper>
        )}
      </AccordionDetails>
    </Accordion>
  )
}
