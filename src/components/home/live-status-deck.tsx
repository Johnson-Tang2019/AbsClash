import {
  CloudDownloadOutlined,
  DnsOutlined,
  MemoryOutlined,
  PublishedWithChangesRounded,
  SyncRounded,
} from '@mui/icons-material'
import {
  Box,
  Button,
  Chip,
  LinearProgress,
  Paper,
  Stack,
  Tab,
  Tabs,
  Typography,
} from '@mui/material'
import { useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'

import { type DialogRef } from '@/components/base'
import { MotionPagePanel } from '@/components/base/motion-page-panel'
import { UpdateViewer } from '@/components/setting/mods/update-viewer'
import { useSystemState } from '@/hooks/use-system-state'
import { useUpdate } from '@/hooks/use-update'
import { useUpdateState } from '@/services/states'

export function LiveStatusDeck() {
  const { t } = useTranslation()
  const { runState, isLoading } = useSystemState()
  const { updateInfo, loading: checking } = useUpdate()
  const transfer = useUpdateState()
  const viewerRef = useRef<DialogRef>(null)
  const [page, setPage] = useState({ index: 0, direction: 1 })
  const { index, direction } = page

  const choose = (next: number) => {
    if (next < 0 || next > 1 || next === index) return false
    setPage({ index: next, direction: next - index })
    return true
  }

  const core = isLoading
    ? 'loading'
    : runState.opInFlight
      ? 'starting'
      : runState.mode === 'NotRunning'
        ? 'offline'
        : 'online'
  const update = transfer
    ? transfer.phase
    : checking
      ? 'checking'
      : updateInfo?.available
        ? 'available'
        : updateInfo
          ? 'current'
          : 'unchecked'
  const active = index === 0 ? core : update
  const busy =
    active === 'starting' ||
    active === 'loading' ||
    active === 'downloading' ||
    active === 'installing' ||
    active === 'checking'
  const Icon = busy
    ? SyncRounded
    : index === 0
      ? MemoryOutlined
      : update === 'available'
        ? CloudDownloadOutlined
        : PublishedWithChangesRounded
  const progress =
    index === 1 && transfer?.phase === 'downloading' && transfer.total > 0
      ? Math.min(100, (transfer.downloaded / transfer.total) * 100)
      : undefined
  const activeColor = active === 'offline' ? 'warning.main' : 'primary.main'

  return (
    <Paper
      variant="outlined"
      sx={{ overflow: 'hidden', borderRadius: 3, maxWidth: '100%' }}
    >
      <Stack
        direction="row"
        sx={{
          p: 1,
          pl: 1.5,
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: 1,
          flexWrap: 'wrap',
        }}
      >
        <Typography component="h2" variant="subtitle1" sx={{ fontWeight: 650 }}>
          {t('home.motion.statusDeck')}
        </Typography>
        <Tabs
          value={index}
          onChange={(_, next: number) => choose(next)}
          aria-label={t('home.motion.statusDeck')}
          sx={{
            minHeight: 32,
            '& .MuiTab-root': { minHeight: 32, py: 0, px: 1, minWidth: 68 },
          }}
        >
          <Tab
            id="live-status-tab-0"
            aria-controls="live-status-panel"
            label={t('home.motion.core')}
          />
          <Tab
            id="live-status-tab-1"
            aria-controls="live-status-panel"
            label={t('home.motion.updates')}
          />
        </Tabs>
      </Stack>
      <Box className="motion-deck" sx={{ mx: 1.5, mb: 1.75, mt: 0.5 }}>
        <MotionPagePanel
          key={index}
          id="live-status-panel"
          labelledBy={'live-status-tab-' + index}
          direction={direction}
          onStep={(step) => choose(index + step)}
        >
          <Paper
            variant="outlined"
            sx={{
              p: 1.75,
              minHeight: 96,
              borderRadius: 2,
              position: 'relative',
              overflow: 'hidden',
              bgcolor: 'background.default',
            }}
          >
            <Stack direction="row" sx={{ alignItems: 'center', gap: 1.5 }}>
              <Box
                key={active}
                className={
                  'motion-status-glyph' + (busy ? ' motion-status-busy' : '')
                }
                sx={{
                  display: 'grid',
                  placeItems: 'center',
                  bgcolor: 'action.hover',
                  color: activeColor,
                  borderRadius: 2,
                  width: 44,
                  height: 44,
                  flexShrink: 0,
                }}
              >
                <Icon aria-hidden />
              </Box>
              <Box sx={{ flex: 1, minWidth: 0 }}>
                <Typography
                  key={active}
                  className="motion-state-entry"
                  component="p"
                  role="status"
                  variant="subtitle2"
                >
                  {t(`home.motion.states.${active}`)}
                </Typography>
                {index === 0 && core === 'online' && (
                  <Chip
                    size="small"
                    icon={<DnsOutlined />}
                    label={runState.mode}
                  />
                )}
                {index === 1 && update === 'available' && (
                  <Typography variant="body2" color="text.secondary">
                    {updateInfo?.version}
                  </Typography>
                )}
              </Box>
              {index === 1 && update === 'available' && (
                <Button
                  size="small"
                  variant="contained"
                  onClick={() => viewerRef.current?.open()}
                >
                  {t('home.motion.viewUpdate')}
                </Button>
              )}
            </Stack>
            {busy && (
              <LinearProgress
                variant={progress == null ? 'indeterminate' : 'determinate'}
                value={progress}
                aria-label={t(`home.motion.states.${active}`)}
                sx={{ position: 'absolute', insetInline: 0, bottom: 0 }}
              />
            )}
          </Paper>
        </MotionPagePanel>
      </Box>
      {updateInfo?.available && <UpdateViewer ref={viewerRef} />}
    </Paper>
  )
}
