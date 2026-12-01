import { DragDropProvider } from '@dnd-kit/react'
import { isSortable } from '@dnd-kit/react/sortable'
import {
  ArrowDownwardRounded,
  ArrowUpwardRounded,
  DragIndicatorRounded,
} from '@mui/icons-material'
import {
  Button,
  Checkbox,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  FormControlLabel,
  IconButton,
  Paper,
  Stack,
} from '@mui/material'
import { useLockFn } from 'ahooks'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'

import { SortableItem } from '@/components/base/sortable-item'
import { useVerge } from '@/hooks/use-verge'
import { showNotice } from '@/services/notice-service'

import {
  DEFAULT_CARD_ORDER,
  getHomeCardOrder,
  HOME_CARDS,
  type HomeCardsSettings,
} from './home-card-order'

export function HomeSettingsDialog({
  onClose,
  homeCards,
}: {
  onClose: () => void
  homeCards: HomeCardsSettings
}) {
  const { t } = useTranslation()
  const [cards, setCards] = useState(homeCards)
  const [order, setOrder] = useState(() => getHomeCardOrder(homeCards.order))
  const [saving, setSaving] = useState(false)
  const { patchVerge } = useVerge()

  const move = (from: number, to: number) => {
    if (
      from === to ||
      from < 0 ||
      from >= order.length ||
      to < 0 ||
      to >= order.length
    )
      return
    setOrder((previous) => {
      const next = [...previous]
      const [item] = next.splice(from, 1)
      next.splice(to, 0, item)
      return next
    })
  }

  const save = useLockFn(async () => {
    setSaving(true)
    try {
      await patchVerge({ home_cards: { ...cards, order } })
      onClose()
    } catch (error) {
      showNotice.error(error)
      setSaving(false)
    }
  })

  return (
    <Dialog
      open
      onClose={saving ? undefined : onClose}
      maxWidth="xs"
      fullWidth
      aria-labelledby="dashboard-edit-title"
    >
      <DialogTitle id="dashboard-edit-title">
        {t('home.motion.dashboard')}
      </DialogTitle>
      <DialogContent>
        <DragDropProvider
          onDragEnd={(event) => {
            const { source, target } = event.operation
            if (!event.canceled && target && isSortable(source)) {
              move(source.sortable.initialIndex, source.sortable.index)
            }
          }}
        >
          <Stack spacing={0.75} sx={{ py: 1 }}>
            {order.map((key, index) => {
              const label = t(`home.page.settings.cards.${HOME_CARDS[key]}`)
              return (
                <SortableItem
                  key={key}
                  id={key}
                  index={index}
                  disabled={saving}
                >
                  <Paper
                    className="motion-edit-card"
                    elevation={0}
                    sx={{
                      display: 'flex',
                      alignItems: 'center',
                      px: 0.5,
                      gap: 0.25,
                      '--motion-card-outline': (theme) => theme.palette.divider,
                    }}
                  >
                    <IconButton
                      data-sortable-handle
                      aria-label={t('home.motion.reorder', { name: label })}
                      size="small"
                      disabled={saving}
                      sx={{ cursor: 'grab', touchAction: 'none' }}
                    >
                      <DragIndicatorRounded fontSize="small" />
                    </IconButton>
                    <FormControlLabel
                      sx={{ flex: 1, m: 0 }}
                      control={
                        <Checkbox
                          size="small"
                          disabled={saving}
                          checked={cards[key]}
                          onChange={(_, checked) =>
                            setCards((previous) => ({
                              ...previous,
                              [key]: checked,
                            }))
                          }
                        />
                      }
                      label={label}
                    />
                    <IconButton
                      size="small"
                      disabled={saving || index === 0}
                      onClick={() => move(index, index - 1)}
                      aria-label={t('home.motion.moveUp', { name: label })}
                    >
                      <ArrowUpwardRounded fontSize="inherit" />
                    </IconButton>
                    <IconButton
                      size="small"
                      disabled={saving || index === order.length - 1}
                      onClick={() => move(index, index + 1)}
                      aria-label={t('home.motion.moveDown', { name: label })}
                    >
                      <ArrowDownwardRounded fontSize="inherit" />
                    </IconButton>
                  </Paper>
                </SortableItem>
              )
            })}
          </Stack>
        </DragDropProvider>
      </DialogContent>
      <DialogActions>
        <Button disabled={saving} onClick={() => setOrder(DEFAULT_CARD_ORDER)}>
          {t('home.motion.resetOrder')}
        </Button>
        <Button disabled={saving} onClick={onClose}>
          {t('shared.actions.cancel')}
        </Button>
        <Button loading={saving} variant="contained" onClick={save}>
          {t('shared.actions.save')}
        </Button>
      </DialogActions>
    </Dialog>
  )
}
