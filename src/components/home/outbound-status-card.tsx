import {
  AccessTimeRounded,
  DnsRounded,
  PauseRounded,
  PlayArrowRounded,
  RefreshRounded,
  ShieldOutlined,
  VisibilityOffRounded,
  VisibilityRounded,
} from '@mui/icons-material'
import {
  Box,
  Button,
  ButtonBase,
  Chip,
  CircularProgress,
  IconButton,
  Switch,
  Tooltip,
  Typography,
  alpha,
  useMediaQuery,
  useTheme,
} from '@mui/material'
import { keyframes } from '@mui/material/styles'
import { useLocalStorage } from 'foxact/use-local-storage'
import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'

import { useIpReputation } from '@/hooks/use-ip-reputation'
import { useSystemProxyState } from '@/hooks/use-system-proxy-state'
import { useAppUptime, useSystemState } from '@/hooks/use-system-state'
import { useVerge } from '@/hooks/use-verge'
import { getIpInfo } from '@/services/api'
import { showNotice } from '@/services/notice-service'
import { useQuery } from '@/services/query-client'
import { reducedMotionQuery } from '@/utils/motion'

const labels = {
  zh: {
    title: '连接状态',
    syncing: '同步状态中',
    changing: '正在切换',
    active: '接管已启用',
    ready: '内核就绪',
    stopped: '内核已停止',
    outbound: '检测请求出口',
    lastExit: '上次检测出口',
    notChecked: '尚未获取',
    showIp: '显示 IP',
    hideIp: '隐藏 IP',
    refresh: '重新检测出口',
    refreshing: '正在刷新出口…',
    autoRefresh: '自动刷新（5 分钟）',
    systemProxy: '系统代理',
    enableSystem: '开启系统代理',
    disableSystem: '关闭系统代理',
    systemHint: '只控制系统代理；TUN 由下方开关控制。',
    tun: 'TUN 接管',
    tunUnavailable: 'TUN 需要可用的服务模式或管理员权限。',
    on: '已开启',
    off: '已关闭',
    uptime: '客户端已运行',
    organization: 'ASN / 组织',
    unknown: '未知',
    routeHint: '按当前规则检测；不同应用可能使用不同出口。切换节点后可刷新。',
    ipFailed: '出口检测失败，请重试。',
    staleIp: '刷新失败，当前显示上次检测结果。',
    ipSource: '出口来源',
    typeUnchecked: 'IP 类型未检测',
    reputationUnchecked: '信誉未检测',
    reputationUnknown: '信誉未知',
    reputationNone: '未匹配 VPN / 代理 / Tor 标记',
    score: '来源评分',
    scoreHint: 'IPQuery 的 0–100 策略评分，不是风险概率，也不代表网络速度。',
    check: '检测 IP 信誉',
    recheck: '重新检测信誉',
    checking: '检测中',
    consent: '点击将此出口 IP 提交至 IPQuery 查询，结果在本机缓存 3 天。',
    reputationHint: '类型和信誉由数据来源提供，不代表网速或服务可用性。',
    reputationFailed: '查询失败，信誉未知；可稍后重试。',
    checkedAt: '检测于',
    networkTypes: {
      hosting: '机房',
      mobile: '移动网络',
      unclassified: '其他 / 未分类网络',
      unknown: 'IP 类型未知',
    },
  },
  en: {
    title: 'Connection status',
    syncing: 'Syncing status',
    changing: 'Applying changes',
    active: 'Network capture enabled',
    ready: 'Core ready',
    stopped: 'Core stopped',
    outbound: 'Observed exit for the check',
    lastExit: 'Last observed exit',
    notChecked: 'Not checked',
    showIp: 'Show IP',
    hideIp: 'Hide IP',
    refresh: 'Check the exit again',
    refreshing: 'Refreshing exit…',
    autoRefresh: 'Refresh every 5 min',
    systemProxy: 'System proxy',
    enableSystem: 'Enable system proxy',
    disableSystem: 'Disable system proxy',
    systemHint: 'Controls the system proxy only. TUN has its own switch below.',
    tun: 'TUN capture',
    tunUnavailable:
      'TUN needs an available service or administrator privileges.',
    on: 'Enabled',
    off: 'Disabled',
    uptime: 'Client uptime',
    organization: 'ASN / organization',
    unknown: 'Unknown',
    routeHint:
      'Checks follow the current rules. Apps may use other exits; refresh after changing nodes.',
    ipFailed: 'Could not check the exit. Please retry.',
    staleIp: 'Refresh failed. Showing the last successful check.',
    ipSource: 'Exit source',
    typeUnchecked: 'IP type not checked',
    reputationUnchecked: 'Reputation not checked',
    reputationUnknown: 'Reputation unknown',
    reputationNone: 'No VPN / proxy / Tor match',
    score: 'Source score',
    scoreHint:
      'IPQuery policy score from 0 to 100; not a risk probability or a speed measurement.',
    check: 'Check IP reputation',
    recheck: 'Check reputation again',
    checking: 'Checking',
    consent:
      'Clicking submits this exit IP to IPQuery. Results are cached locally for 3 days.',
    reputationHint:
      'Source classifications do not measure speed or service availability.',
    reputationFailed: 'Lookup failed; reputation is unknown. Try again later.',
    checkedAt: 'Checked',
    networkTypes: {
      hosting: 'Data center',
      mobile: 'Mobile network',
      unclassified: 'Other / unclassified network',
      unknown: 'IP type unknown',
    },
  },
}

const proxyButtonPath = (depth: number) =>
  Array.from({ length: 108 }, (_, index) => {
    const angle = (index / 108) * Math.PI * 2
    const radius = 49 + depth * Math.cos(angle * 9)
    return `${index ? 'L' : 'M'}${(60 + radius * Math.cos(angle)).toFixed(2)},${(60 + radius * Math.sin(angle)).toFixed(2)}`
  }).join(' ') + 'Z'

const rotateRefresh = keyframes`
  to { transform: rotate(360deg); }
`

const idleProxyButtonPath = proxyButtonPath(5)
const activeProxyButtonPath = proxyButtonPath(2)

const formatUptime = (milliseconds: number) => {
  const seconds = Math.max(0, Math.floor(milliseconds / 1000))
  return [
    Math.floor(seconds / 3600),
    Math.floor((seconds % 3600) / 60),
    seconds % 60,
  ]
    .map((part) => String(part).padStart(2, '0'))
    .join(':')
}

export const OutboundStatusCard = () => {
  const theme = useTheme()
  const { i18n } = useTranslation()
  const text = labels[i18n.language.startsWith('zh') ? 'zh' : 'en']
  const { runState, isLoading, isTunModeAvailable } = useSystemState()
  const { indicator: systemProxy, toggleSystemProxy } = useSystemProxyState()
  const { verge, patchVerge } = useVerge()
  const uptime = useAppUptime()
  const [showIp, setShowIp] = useLocalStorage('outbound-status-show-ip', false)
  const [autoRefresh, setAutoRefresh] = useLocalStorage(
    'ip-info-auto-refresh',
    true,
  )
  const [systemPending, setSystemPending] = useState(false)
  const [tunPending, setTunPending] = useState(false)
  const refreshPendingRef = useRef(false)
  const running = !isLoading && runState.mode !== 'NotRunning'
  const tun = Boolean(verge?.enable_tun_mode && isTunModeAvailable)
  const captured = running && (systemProxy || tun)
  const ipQuery = useQuery({
    queryKey: ['cv_ip_info_cache'],
    queryFn: getIpInfo,
    enabled: running,
    staleTime: 300_000,
    refetchInterval: autoRefresh ? 300_000 : false,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
    retry: false,
  })
  const ipInfo = running ? ipQuery.data : undefined
  const refreshingExit = running && ipQuery.isFetching

  const reducedMotion = useMediaQuery(reducedMotionQuery)
  const refreshTileRef = useRef<HTMLSpanElement>(null)
  const refreshMotionRef = useRef<Animation | null>(null)
  useEffect(() => {
    const tile = refreshTileRef.current
    if (!tile) return
    const prior = refreshMotionRef.current
    const time = prior?.effect?.getComputedTiming().progress ?? 0
    prior?.cancel()
    refreshMotionRef.current = null
    if (reducedMotion || (!refreshingExit && time === 0)) return

    const spinPeriod = 1500
    const animation = refreshingExit
      ? tile.animate([{ rotate: '0deg' }, { rotate: '360deg' }], {
          duration: spinPeriod,
          iterations: Infinity,
        })
      : tile.animate([{ rotate: time * 360 + 'deg' }, { rotate: '360deg' }], {
          duration: Math.min(350, spinPeriod * (1 - time)),
          easing: 'ease-out',
        })
    refreshMotionRef.current = animation
  }, [reducedMotion, refreshingExit])

  useEffect(() => () => refreshMotionRef.current?.cancel(), [])

  const { reputation, isChecking, failed, check } = useIpReputation(ipInfo?.ip)

  const status = isLoading
    ? text.syncing
    : runState.opInFlight
      ? text.changing
      : captured
        ? text.active
        : running
          ? text.ready
          : text.stopped
  const systemAction = systemProxy ? text.disableSystem : text.enableSystem
  const proxyShape = systemProxy ? activeProxyButtonPath : idleProxyButtonPath
  const color = captured
    ? theme.palette.success.main
    : theme.palette.text.secondary
  const flags = reputation
    ? [
        reputation.isVpn ? 'VPN' : null,
        reputation.isProxy ? 'Proxy' : null,
        reputation.isTor ? 'Tor' : null,
      ].filter(Boolean)
    : []
  const hasNoFlag =
    reputation &&
    [reputation.isVpn, reputation.isProxy, reputation.isTor].every(
      (flag) => flag === false,
    )
  const reputationLabel = flags.length
    ? flags.join(' / ')
    : hasNoFlag
      ? text.reputationNone
      : reputation || failed
        ? text.reputationUnknown
        : text.reputationUnchecked
  const ipSource = ipInfo?.source ? new URL(ipInfo.source).hostname : null
  const dateText = (value: number) =>
    new Date(value).toLocaleString(i18n.language)

  const refreshExit = async () => {
    if (!running || refreshingExit || refreshPendingRef.current) return
    refreshPendingRef.current = true
    try {
      await ipQuery.refetch()
    } finally {
      refreshPendingRef.current = false
    }
  }

  const toggleSystem = async () => {
    setSystemPending(true)
    try {
      await toggleSystemProxy(!systemProxy)
    } catch (error) {
      showNotice.error(error)
    } finally {
      setSystemPending(false)
    }
  }

  const toggleTun = async (enabled: boolean) => {
    setTunPending(true)
    try {
      await patchVerge({ enable_tun_mode: enabled })
    } catch (error) {
      showNotice.error(error)
    } finally {
      setTunPending(false)
    }
  }

  return (
    <Box
      component="section"
      aria-label={text.title}
      sx={{
        p: 3,
        borderRadius: '28px',
        bgcolor: 'background.paper',
        position: 'relative',
        overflow: 'hidden',
        containerType: 'inline-size',
        backgroundImage: `radial-gradient(ellipse at 98% 0%, ${alpha(theme.palette.primary.main, 0.13)}, transparent 55%)`,
      }}
    >
      <Box
        sx={{
          display: 'flex',
          alignItems: 'center',
          gap: 1.5,
          mb: 2.5,
          flexWrap: 'wrap',
        }}
      >
        <Typography component="h2" sx={{ fontSize: 19, fontWeight: 700 }}>
          {text.title}
        </Typography>
        <Chip
          size="small"
          label={status}
          sx={{
            bgcolor: alpha(color, 0.12),
            color,
            fontWeight: 600,
            '& .MuiChip-label::before': {
              content: '"●"',
              mr: 0.75,
              fontSize: 9,
            },
          }}
        />
        <Box sx={{ flex: 1 }} />
        <Box
          component="label"
          sx={{ display: 'flex', alignItems: 'center', gap: 0.25 }}
        >
          <Typography variant="caption" color="text.secondary">
            {text.autoRefresh}
          </Typography>
          <Switch
            size="small"
            checked={autoRefresh}
            onChange={(_, checked) => setAutoRefresh(checked)}
            slotProps={{ input: { 'aria-label': text.autoRefresh } }}
          />
        </Box>
      </Box>

      <Box
        sx={{
          display: 'grid',
          gridTemplateColumns: 'minmax(0, 1fr) 180px',
          gap: 3,
          '@container (max-width: 560px)': {
            gridTemplateColumns: 'minmax(0, 1fr)',
          },
        }}
      >
        <Box sx={{ minWidth: 0 }}>
          <Box
            sx={{
              display: 'flex',
              alignItems: 'baseline',
              gap: 1.25,
              flexWrap: 'wrap',
            }}
          >
            <Typography variant="caption" color="text.secondary">
              {ipInfo ? text.lastExit : text.outbound}
            </Typography>
            <Typography
              component="span"
              role="status"
              variant="caption"
              color="primary.main"
            >
              {refreshingExit ? text.refreshing : ''}
            </Typography>
          </Box>
          <Box
            sx={{
              display: 'flex',
              alignItems: 'center',
              gap: 1.5,
              my: 1.5,
              minWidth: 0,
            }}
          >
            <Tooltip title={refreshingExit ? text.refreshing : text.refresh}>
              <Box
                component="span"
                sx={{ display: 'inline-flex', flexShrink: 0 }}
              >
                <ButtonBase
                  aria-label={text.refresh}
                  aria-busy={refreshingExit}
                  disabled={!running}
                  onClick={() => void refreshExit()}
                  sx={{
                    width: 62,
                    height: 62,
                    position: 'relative',
                    borderRadius: '22px',
                    isolation: 'isolate',
                    color: 'text.primary',
                    fontWeight: 750,
                    fontSize: 20,
                    transition:
                      'background-color 150ms ease, transform 150ms ease',
                    '&:hover .motion-refresh-tile': {
                      bgcolor: alpha(theme.palette.primary.main, 0.24),
                    },
                    '&:active': { transform: 'scale(0.94)' },
                    '&.Mui-focusVisible': {
                      outline: '2px solid',
                      outlineColor: 'primary.main',
                      outlineOffset: 3,
                    },
                    '@media (prefers-reduced-motion: reduce)': {
                      transition: 'none',
                      '&:active': { transform: 'none' },
                    },
                  }}
                >
                  <Box
                    component="span"
                    ref={refreshTileRef}
                    className="motion-refresh-tile"
                    aria-hidden
                    sx={{
                      position: 'absolute',
                      inset: 0,
                      zIndex: -1,
                      borderRadius: '22px 19px 24px 19px',
                      bgcolor: alpha(theme.palette.primary.main, 0.16),
                      transition: 'background-color var(--motion-quick)',
                    }}
                  />
                  {ipInfo?.country_code?.toUpperCase() || '—'}
                  <Box
                    component="span"
                    aria-hidden="true"
                    sx={{
                      display: 'grid',
                      placeItems: 'center',
                      position: 'absolute',
                      right: -3,
                      bottom: -3,
                      width: 24,
                      height: 24,
                      borderRadius: '50%',
                      border: '2px solid',
                      borderColor: 'background.paper',
                      bgcolor: 'primary.main',
                      color: 'primary.contrastText',
                    }}
                  >
                    <RefreshRounded
                      sx={{
                        fontSize: 15,
                        animation: refreshingExit
                          ? `${rotateRefresh} 800ms linear infinite`
                          : 'none',
                        '@media (prefers-reduced-motion: reduce)': {
                          animation: 'none',
                        },
                      }}
                    />
                  </Box>
                </ButtonBase>
              </Box>
            </Tooltip>
            <Box sx={{ minWidth: 0, flex: 1 }}>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                <Typography
                  key={showIp && ipInfo ? ipInfo.ip : 'masked'}
                  className="motion-value"
                  sx={{
                    fontSize: { xs: 25, md: 31 },
                    fontWeight: 750,
                    letterSpacing: '-0.025em',
                    fontVariantNumeric: 'tabular-nums',
                    overflowWrap: 'anywhere',
                    lineHeight: 1.25,
                  }}
                >
                  {ipInfo ? (showIp ? ipInfo.ip : '•••• •••• ••••') : '—'}
                </Typography>
                <Tooltip title={showIp ? text.hideIp : text.showIp}>
                  <IconButton
                    size="small"
                    aria-label={showIp ? text.hideIp : text.showIp}
                    onClick={() => setShowIp(!showIp)}
                  >
                    {showIp ? (
                      <VisibilityOffRounded fontSize="small" />
                    ) : (
                      <VisibilityRounded fontSize="small" />
                    )}
                  </IconButton>
                </Tooltip>
              </Box>
              <Typography
                key={ipInfo?.lastFetchTs ?? 'pending'}
                className="motion-value"
                variant="body2"
                color="text.secondary"
                sx={{ mt: 0.5 }}
              >
                {ipInfo
                  ? [ipInfo.country, ipInfo.city].filter(Boolean).join(' · ') ||
                    text.unknown
                  : text.notChecked}
              </Typography>
            </Box>
          </Box>

          <Box sx={{ display: 'flex', gap: 3, flexWrap: 'wrap', mt: 2.5 }}>
            <Box>
              <Typography
                variant="caption"
                color="text.secondary"
                sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}
              >
                <AccessTimeRounded sx={{ fontSize: 15 }} />
                {text.uptime}
              </Typography>
              <Typography
                sx={{
                  fontSize: 23,
                  fontWeight: 650,
                  fontVariantNumeric: 'tabular-nums',
                  mt: 0.5,
                }}
              >
                {formatUptime(uptime)}
              </Typography>
            </Box>
            <Box sx={{ minWidth: 0, flex: '1 1 180px' }}>
              <Typography
                variant="caption"
                color="text.secondary"
                sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}
              >
                <DnsRounded sx={{ fontSize: 15 }} />
                {text.organization}
              </Typography>
              <Typography
                title={ipInfo?.asn_organization || ipInfo?.organization}
                sx={{
                  fontSize: 18,
                  fontWeight: 650,
                  mt: 0.75,
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  whiteSpace: 'nowrap',
                }}
              >
                {[
                  ipInfo?.asn ? `AS${ipInfo.asn}` : '',
                  ipInfo?.asn_organization || ipInfo?.organization,
                ]
                  .filter(Boolean)
                  .join(' · ') || '—'}
              </Typography>
            </Box>
          </Box>
        </Box>

        <Box
          sx={{
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            gap: 1,
            '@container (max-width: 560px)': {
              flexDirection: 'row',
              justifyContent: 'space-between',
              flexWrap: 'wrap',
            },
          }}
        >
          <Box
            sx={{
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
            }}
          >
            <Tooltip title={`${systemAction}. ${text.systemHint}`}>
              <span>
                <ButtonBase
                  aria-label={systemAction}
                  onClick={() => void toggleSystem()}
                  disabled={
                    systemPending || isLoading || (!running && !systemProxy)
                  }
                  sx={{
                    width: 112,
                    height: 112,
                    position: 'relative',
                    color: systemProxy
                      ? 'primary.contrastText'
                      : 'text.secondary',
                    transition: 'transform 150ms ease',
                    '&:hover': { transform: 'scale(1.04)' },
                    '&:active': { transform: 'scale(0.96)' },
                    '&.Mui-focusVisible': {
                      outline: `2px solid ${theme.palette.primary.main}`,
                      outlineOffset: 4,
                      borderRadius: '50%',
                    },
                    '&.Mui-disabled': { opacity: 0.5 },
                    '@media (prefers-reduced-motion: reduce)': {
                      transition: 'none',
                    },
                  }}
                >
                  <Box
                    component="svg"
                    viewBox="0 0 120 120"
                    aria-hidden="true"
                    sx={{
                      position: 'absolute',
                      inset: 0,
                      width: '100%',
                      height: '100%',
                      fill: systemProxy
                        ? theme.palette.primary.main
                        : alpha(theme.palette.primary.main, 0.17),
                      transition:
                        'fill var(--motion-standard) var(--motion-ease)',
                      '& path': {
                        transition:
                          'd 380ms cubic-bezier(0.2, 0.75, 0.25, 1.25)',
                      },
                    }}
                  >
                    <path
                      d={proxyShape}
                      style={{ d: `path('${proxyShape}')` }}
                    />
                  </Box>
                  {systemPending ? (
                    <CircularProgress
                      size={28}
                      color="inherit"
                      sx={{ position: 'relative' }}
                    />
                  ) : systemProxy ? (
                    <PauseRounded
                      className="motion-value"
                      sx={{ fontSize: 43, position: 'relative' }}
                    />
                  ) : (
                    <PlayArrowRounded
                      className="motion-value"
                      sx={{ fontSize: 43, position: 'relative' }}
                    />
                  )}
                </ButtonBase>
              </span>
            </Tooltip>
            <Typography sx={{ fontSize: 13, fontWeight: 650, mt: 0.5 }}>
              {text.systemProxy} · {systemProxy ? text.on : text.off}
            </Typography>
          </Box>
          <Tooltip
            title={isTunModeAvailable ? text.systemHint : text.tunUnavailable}
          >
            <Box
              sx={{
                display: 'flex',
                alignItems: 'center',
                gap: 1,
                px: 1.5,
                py: 0.5,
                borderRadius: '20px',
                bgcolor: alpha(theme.palette.text.primary, 0.04),
              }}
            >
              <Typography variant="body2">{text.tun}</Typography>
              <Switch
                size="small"
                checked={tun}
                disabled={tunPending || isLoading || !isTunModeAvailable}
                onChange={(_, checked) => void toggleTun(checked)}
                slotProps={{ input: { 'aria-label': text.tun } }}
              />
            </Box>
          </Tooltip>
        </Box>
      </Box>

      <Box
        sx={{
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          gap: 1,
          mt: 3,
        }}
      >
        <Chip
          size="small"
          label={
            reputation
              ? text.networkTypes[reputation.networkType]
              : text.typeUnchecked
          }
        />
        <Chip size="small" label={reputationLabel} sx={{ maxWidth: '100%' }} />
        {reputation?.riskScore != null && (
          <Tooltip title={text.scoreHint}>
            <Chip
              size="small"
              label={`${text.score} ${reputation.riskScore}/100`}
            />
          </Tooltip>
        )}
        <Box sx={{ flex: 1 }} />
        <Button
          size="small"
          startIcon={
            isChecking ? <CircularProgress size={15} /> : <ShieldOutlined />
          }
          disabled={!ipInfo || isChecking || ipQuery.isFetching}
          onClick={() => void check()}
          sx={{ borderRadius: '18px', textTransform: 'none' }}
        >
          {isChecking
            ? text.checking
            : reputation || failed
              ? text.recheck
              : text.check}
        </Button>
      </Box>
      <Typography
        variant="caption"
        color="text.secondary"
        sx={{ display: 'block', mt: 1, lineHeight: 1.6 }}
      >
        {reputation
          ? `IPQuery · ${text.checkedAt} ${dateText(reputation.checkedAt)}. ${text.reputationHint}`
          : failed
            ? text.reputationFailed
            : text.consent}
      </Typography>
      <Typography
        variant="caption"
        color={ipQuery.error ? 'warning.main' : 'text.secondary'}
        sx={{ display: 'block', mt: 0.75, lineHeight: 1.6 }}
      >
        {ipQuery.error
          ? ipInfo
            ? text.staleIp
            : text.ipFailed
          : text.routeHint}
        {ipSource && ipInfo
          ? ` ${text.ipSource}: ${ipSource} · ${dateText(ipInfo.lastFetchTs)}`
          : ''}
      </Typography>
    </Box>
  )
}
