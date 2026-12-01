import {
  AddPhotoAlternateOutlined,
  PhotoCameraOutlined,
  QrCodeScannerRounded,
  StopCircleOutlined,
} from '@mui/icons-material'
import {
  Alert,
  Box,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Stack,
  Typography,
} from '@mui/material'
import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'

import { isValidUrl } from '@/utils/network'

type Phase = 'ready' | 'requesting' | 'camera' | 'image' | 'found'
type ScanError = 'cameraError' | 'imageError' | 'noCode' | 'invalidLink'

export function SubscriptionQrDialog({
  onClose,
  onAccept,
}: {
  onClose: () => void
  onAccept: (url: string) => void
}) {
  const { t } = useTranslation()
  const [phase, setPhase] = useState<Phase>('ready')
  const [error, setError] = useState<ScanError>()
  const [result, setResult] = useState('')
  const videoRef = useRef<HTMLVideoElement>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)
  const mediaRef = useRef<MediaStream | null>(null)
  const timerRef = useRef<number | undefined>(undefined)
  const attemptRef = useRef(0)

  const stop = () => {
    attemptRef.current++
    clearTimeout(timerRef.current)
    mediaRef.current?.getTracks().forEach((track) => track.stop())
    mediaRef.current = null
    if (videoRef.current) videoRef.current.srcObject = null
  }

  useEffect(() => stop, [])

  const acceptResult = (data: string) => {
    const url = data.trim()
    stop()
    if (isValidUrl(url)) {
      setResult(url)
      setPhase('found')
    } else {
      setPhase('ready')
      setError('invalidLink')
    }
  }

  const scanImage = async (file: File) => {
    stop()
    const request = attemptRef.current
    setError(undefined)
    setPhase('image')
    try {
      const { default: decode } = await import('jsqr')
      if (request !== attemptRef.current) return
      const bitmap = await createImageBitmap(file)
      let code
      try {
        if (request !== attemptRef.current) return
        const canvas = document.createElement('canvas')
        const ratio = Math.min(1, 1600 / Math.max(bitmap.width, bitmap.height))
        canvas.width = Math.max(1, Math.round(bitmap.width * ratio))
        canvas.height = Math.max(1, Math.round(bitmap.height * ratio))
        const context = canvas.getContext('2d', { willReadFrequently: true })
        if (!context) throw new Error('Canvas unavailable')
        context.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
        const { data, width, height } = context.getImageData(
          0,
          0,
          canvas.width,
          canvas.height,
        )
        code = decode(data, width, height)
      } finally {
        bitmap.close()
      }
      if (code) acceptResult(code.data)
      else {
        setPhase('ready')
        setError('noCode')
      }
    } catch {
      if (request !== attemptRef.current) return
      setPhase('ready')
      setError('imageError')
    }
  }

  const startCamera = async () => {
    stop()
    const request = attemptRef.current
    setError(undefined)
    setPhase('requesting')
    try {
      const { default: decode } = await import('jsqr')
      if (request !== attemptRef.current) return
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: false,
        video: {
          width: { ideal: 640 },
          height: { ideal: 480 },
          facingMode: { ideal: 'environment' },
        },
      })
      if (request !== attemptRef.current) {
        stream.getTracks().forEach((track) => track.stop())
        return
      }
      mediaRef.current = stream
      const element = videoRef.current
      const canvas = document.createElement('canvas')
      const context = canvas.getContext('2d', { willReadFrequently: true })
      if (!element || !context) throw new Error('Camera preview unavailable')
      element.srcObject = stream
      await element.play()
      if (request !== attemptRef.current) return
      setPhase('camera')
      const scan = () => {
        if (request !== attemptRef.current) return
        if (
          !stream.active ||
          stream.getVideoTracks().every((track) => track.readyState === 'ended')
        ) {
          stop()
          setPhase('ready')
          setError('cameraError')
          return
        }
        if (
          element.readyState >= 2 &&
          element.videoWidth &&
          element.videoHeight
        ) {
          canvas.width = Math.min(640, element.videoWidth)
          canvas.height = Math.round(
            (element.videoHeight * canvas.width) / element.videoWidth,
          )
          context.drawImage(element, 0, 0, canvas.width, canvas.height)
          const { data, width, height } = context.getImageData(
            0,
            0,
            canvas.width,
            canvas.height,
          )
          const code = decode(data, width, height)
          if (code) {
            acceptResult(code.data)
            return
          }
        }
        timerRef.current = window.setTimeout(scan, 150)
      }
      scan()
    } catch {
      if (request !== attemptRef.current) return
      stop()
      setPhase('ready')
      setError('cameraError')
    }
  }

  const busy = phase === 'requesting' || phase === 'image'
  const scanning = phase === 'camera' || busy
  const close = () => {
    stop()
    onClose()
  }

  return (
    <Dialog
      open
      onClose={close}
      maxWidth="xs"
      fullWidth
      aria-labelledby="subscription-qr-title"
    >
      <DialogTitle id="subscription-qr-title">
        {t('profiles.motion.scan')}
      </DialogTitle>
      <DialogContent>
        <Box
          sx={{
            bgcolor: 'action.hover',
            color: 'primary.main',
            borderRadius: 2,
            position: 'relative',
            overflow: 'hidden',
            display: 'grid',
            placeItems: 'center',
            height: { xs: 168, sm: 214 },
            mb: 1.5,
          }}
        >
          <Box
            component="video"
            ref={videoRef}
            muted
            playsInline
            sx={{
              width: '100%',
              height: '100%',
              position: 'absolute',
              inset: 0,
              objectFit: 'contain',
              visibility: phase === 'camera' ? 'visible' : 'hidden',
            }}
          />
          <Box className="motion-scan-frame" aria-hidden>
            {!scanning && <QrCodeScannerRounded sx={{ fontSize: 36 }} />}
            {scanning && <span className="motion-scan-line" />}
          </Box>
        </Box>
        <Typography
          component="p"
          role="status"
          className="motion-state-entry"
          key={phase}
          variant="body2"
          sx={{ mb: 1.5 }}
        >
          {t(`profiles.motion.phases.${phase}`)}
        </Typography>
        {error && (
          <Alert
            severity="warning"
            className="motion-state-entry"
            sx={{ mb: 1.5 }}
          >
            {t(`profiles.motion.errors.${error}`)}
          </Alert>
        )}
        <Stack direction="row" sx={{ gap: 1, flexWrap: 'wrap' }}>
          {phase === 'camera' || phase === 'requesting' ? (
            <Button
              startIcon={<StopCircleOutlined />}
              onClick={() => {
                stop()
                setPhase('ready')
              }}
            >
              {t('profiles.motion.stop')}
            </Button>
          ) : (
            <Button
              startIcon={<PhotoCameraOutlined />}
              disabled={busy}
              onClick={() => void startCamera()}
            >
              {t('profiles.motion.camera')}
            </Button>
          )}
          <Button
            startIcon={<AddPhotoAlternateOutlined />}
            disabled={phase === 'image'}
            onClick={() => fileInputRef.current?.click()}
          >
            {t('profiles.motion.image')}
          </Button>
          <input
            type="file"
            accept="image/*"
            hidden
            ref={fileInputRef}
            onChange={(event) => {
              const file = event.currentTarget.files?.[0]
              event.currentTarget.value = ''
              if (file) void scanImage(file)
            }}
          />
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button onClick={close}>{t('shared.actions.cancel')}</Button>
        <Button
          variant="contained"
          disabled={phase !== 'found'}
          onClick={() => {
            onAccept(result)
            stop()
          }}
        >
          {t('profiles.motion.useLink')}
        </Button>
      </DialogActions>
    </Dialog>
  )
}
