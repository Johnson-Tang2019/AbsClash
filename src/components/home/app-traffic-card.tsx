import {
  AppsRounded,
  DownloadRounded,
  InfoOutlined,
  RefreshRounded,
} from '@mui/icons-material'
import {
  Alert,
  Box,
  Button,
  Chip,
  IconButton,
  LinearProgress,
  MenuItem,
  Select,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TablePagination,
  TableRow,
  TextField,
  ToggleButton,
  ToggleButtonGroup,
  Tooltip,
  Typography,
  alpha,
  useTheme,
} from '@mui/material'
import { useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'

import { exportAppTraffic } from '@/services/app-traffic-export'
import { getAppTraffic, patchClashConfig } from '@/services/cmds'
import { mutate } from '@/services/mutate'
import { useQuery } from '@/services/query-client'
import { aggregateAppTraffic, formatAppBytes } from '@/utils/app-traffic'
import type { AppTrafficFilter } from '@/utils/app-traffic'

import { EnhancedCard } from './enhanced-card'

const COPY = {
  zh: {
    title: '应用流量分析',
    export: '导出 CSV',
    refresh: '刷新应用统计',
    today: '今天',
    days7: '近 7 天',
    days30: '近 30 天',
    days90: '近 90 天',
    proxy: '代理',
    direct: '直连',
    all: '全部',
    total: '累计流量',
    upload: '上传',
    download: '下载',
    apps: '已观测应用',
    share: '占比',
    app: '应用 / 可执行文件',
    rate: '当前速率',
    live: '连接',
    search: '搜索应用或完整路径',
    totalSort: '按总流量',
    downloadSort: '按下载量',
    uploadSort: '按上传量',
    rateSort: '按当前速率',
    collecting: '后台采集中',
    waiting: '等待内核连接',
    empty: '这个范围内还没有观测到应用流量。统计会从安装此版本后开始累计。',
    noResults: '没有匹配的应用。',
    sampling: '每秒采样 · 本地保留 90 天',
    scope:
      '只统计经过 Clash 的连接。短连接可能漏计；这里的流量与订阅计费量可能不同。',
    process:
      '开启进程识别可显示更多应用；重新建立的连接生效。若仍未生效，请检查订阅的全局扩展配置或脚本是否覆盖了 find-process-mode。',
    enableProcess: '开启应用识别',
    applying: '正在应用…',
    unknown: '未识别应用',
    noPath: '内核未返回可执行路径',
    partial: '连接采样暂时中断，正在显示最后一次记录。',
    storage: '历史记录暂时无法写入磁盘：',
    error: '暂时无法读取应用统计，请确认运行的是包含后台统计功能的定制版本。',
    trend: '每日流量',
    trendEmpty: '累计后显示每日趋势',
    unobserved: '无采样记录',
    trendToday: '今天的累计流量',
    coverage:
      '内核累计量与应用采样量的差额，可能包含短连接、采集间隙及统计口径差异，无法可靠分配给具体应用。',
    unallocated: '未分配差额（全部路由）',
    note: '全部包含代理、直连及无法确定路由的已观测连接。占比以当前路由筛选的全部应用为分母，搜索不会改变占比。',
    perPage: '每页应用',
    updated: '最近采样',
    started: '开始记录',
  },
  en: {
    title: 'App traffic',
    export: 'Export CSV',
    refresh: 'Refresh app traffic',
    today: 'Today',
    days7: 'Last 7 days',
    days30: 'Last 30 days',
    days90: 'Last 90 days',
    proxy: 'Proxy',
    direct: 'Direct',
    all: 'All',
    total: 'Total traffic',
    upload: 'Upload',
    download: 'Download',
    apps: 'Observed apps',
    share: 'Share',
    app: 'Application / executable',
    rate: 'Current rate',
    live: 'Connections',
    search: 'Search app or full path',
    totalSort: 'Total traffic',
    downloadSort: 'Download',
    uploadSort: 'Upload',
    rateSort: 'Current rate',
    collecting: 'Collecting in background',
    waiting: 'Waiting for core',
    empty:
      'No app traffic observed in this range yet. Collection starts after installing this build.',
    noResults: 'No matching applications.',
    sampling: '1-second samples · 90 days on device',
    scope:
      'Only connections passing through Clash are counted. Short connections may be missed; these figures may differ from provider billing.',
    process:
      'Enable process lookup to identify more apps on new connections. If it remains disabled, check whether profile overrides or scripts replace find-process-mode.',
    enableProcess: 'Enable app identification',
    applying: 'Applying…',
    unknown: 'Unidentified application',
    noPath: 'The core did not return an executable path',
    partial: 'Sampling is interrupted. Showing the last recorded values.',
    storage: 'History could not be saved to disk: ',
    error:
      'App traffic is unavailable. This feature requires the matching custom backend.',
    trend: 'Daily traffic',
    trendEmpty: 'The daily trend appears after collection starts',
    unobserved: 'No recorded samples',
    trendToday: 'Total for today',
    coverage:
      'Difference between core totals and attributed samples. Short connections, gaps, and accounting differences cannot be reliably assigned to an application.',
    unallocated: 'Unassigned difference (all routes)',
    note: 'All includes proxy, direct and unclassified routes. Shares use all apps in the selected route; searching does not change the denominator.',
    perPage: 'Apps per page',
    updated: 'Last sample',
    started: 'Recording since',
  },
}

export const AppTrafficCard = () => {
  const { i18n } = useTranslation()
  const labels = COPY[i18n.language.startsWith('zh') ? 'zh' : 'en']
  const theme = useTheme()
  const [days, setDays] = useState(7)
  const [route, setRoute] = useState<AppTrafficFilter>('proxy')
  const [search, setSearch] = useState('')
  const [sort, setSort] = useState('total')
  const [page, setPage] = useState(0)
  const [exporting, setExporting] = useState(false)
  const [applying, setApplying] = useState(false)
  const { data, error, isLoading, refetch } = useQuery({
    queryKey: ['getAppTraffic', days],
    queryFn: () => getAppTraffic(days),
    refetchInterval: 2000,
    retry: 1,
  })
  const collecting = !!data?.collecting && !error

  const apps = useMemo(
    () => aggregateAppTraffic(data?.rows ?? [], route),
    [data?.rows, route],
  )
  const totals = useMemo(
    () =>
      apps.reduce(
        (result, app) => ({
          upload: result.upload + app.upload,
          download: result.download + app.download,
        }),
        { upload: 0, download: 0 },
      ),
    [apps],
  )
  const allBytes = totals.upload + totals.download
  const filteredApps = useMemo(() => {
    const query = search.toLocaleLowerCase().trim()
    return apps
      .filter(
        (app) =>
          !query ||
          `${app.name} ${app.path ?? ''}`.toLocaleLowerCase().includes(query),
      )
      .sort((a, b) => {
        if (sort === 'upload') return b.upload - a.upload
        if (sort === 'download') return b.download - a.download
        if (sort === 'rate')
          return b.uploadRate + b.downloadRate - a.uploadRate - a.downloadRate
        return b.upload + b.download - a.upload - a.download
      })
  }, [apps, search, sort])
  const pageCount = 8
  const visiblePage = Math.min(
    page,
    Math.max(0, Math.ceil(filteredApps.length / pageCount) - 1),
  )
  const visibleApps = filteredApps.slice(
    visiblePage * pageCount,
    (visiblePage + 1) * pageCount,
  )
  const daily = useMemo(() => {
    const measured = (data?.daily ?? []).map((day) => ({
      date: day.date,
      bytes:
        route === 'proxy'
          ? day.proxyUpload + day.proxyDownload
          : route === 'direct'
            ? day.directUpload + day.directDownload
            : day.upload + day.download,
    }))
    if (!measured.length) return []
    const values = new Map(measured.map((day) => [day.date, day.bytes]))
    const start = Date.parse(`${measured[0].date}T00:00:00Z`)
    const end = Date.parse(`${measured[measured.length - 1].date}T00:00:00Z`)
    const result: { date: string; bytes: number | null }[] = []
    for (
      let date = start;
      date <= end && result.length < 90;
      date += 86_400_000
    ) {
      const key = new Date(date).toISOString().slice(0, 10)
      result.push({ date: key, bytes: values.get(key) ?? null })
    }
    return result
  }, [data?.daily, route])
  const peak = Math.max(...daily.map((day) => day.bytes ?? 0), 0)
  const maximum = Math.max(peak, 1)
  const unallocated =
    (data?.unattributedUpload ?? 0) + (data?.unattributedDownload ?? 0)

  const handleExport = async () => {
    setExporting(true)
    try {
      const exportedRows = collecting
        ? filteredApps
        : filteredApps.map((app) => ({
            ...app,
            uploadRate: 0,
            downloadRate: 0,
            activeConnections: 0,
          }))
      await mutate(() => exportAppTraffic(exportedRows, route, days), {
        id: 'export-app-traffic',
      })
    } catch {
      // The mutation boundary reports native save failures.
    } finally {
      setExporting(false)
    }
  }

  const enableProcessLookup = async () => {
    setApplying(true)
    try {
      await mutate(() => patchClashConfig({ 'find-process-mode': 'always' }), {
        id: 'app-traffic-process-lookup',
        revalidate: [['getRuntimeConfig'], ['getAppTraffic', days]],
      })
    } catch {
      // The shared mutation boundary owns error notices.
    } finally {
      setApplying(false)
    }
  }

  return (
    <EnhancedCard
      title={labels.title}
      icon={<AppsRounded />}
      action={
        <Box sx={{ display: 'flex', gap: 0.5, alignItems: 'center' }}>
          <Button
            size="small"
            startIcon={<DownloadRounded />}
            disabled={!filteredApps.length || exporting}
            onClick={handleExport}
          >
            {labels.export}
          </Button>
          <IconButton
            size="small"
            aria-label={labels.refresh}
            onClick={() => void refetch()}
          >
            <RefreshRounded fontSize="small" />
          </IconButton>
        </Box>
      }
    >
      <Box
        sx={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 1.5,
          flexWrap: 'wrap',
          mb: 2.5,
        }}
      >
        <Box
          sx={{
            display: 'flex',
            gap: 1,
            alignItems: 'center',
            flexWrap: 'wrap',
          }}
        >
          <ToggleButtonGroup
            size="small"
            exclusive
            value={route}
            aria-label={labels.title}
            onChange={(_event, value: AppTrafficFilter | null) => {
              if (value) {
                setRoute(value)
                setPage(0)
              }
            }}
          >
            <ToggleButton value="proxy">{labels.proxy}</ToggleButton>
            <ToggleButton value="direct">{labels.direct}</ToggleButton>
            <ToggleButton value="all">{labels.all}</ToggleButton>
          </ToggleButtonGroup>
          <Select
            size="small"
            value={days}
            inputProps={{ 'aria-label': labels.trend }}
            onChange={(event) => {
              setDays(Number(event.target.value))
              setPage(0)
            }}
          >
            <MenuItem value={1}>{labels.today}</MenuItem>
            <MenuItem value={7}>{labels.days7}</MenuItem>
            <MenuItem value={30}>{labels.days30}</MenuItem>
            <MenuItem value={90}>{labels.days90}</MenuItem>
          </Select>
        </Box>
        <Chip
          size="small"
          variant="outlined"
          color={collecting ? 'success' : 'default'}
          label={collecting ? labels.collecting : labels.waiting}
        />
      </Box>

      {error && (
        <Alert severity="warning" sx={{ mb: 2 }}>
          {labels.error}
        </Alert>
      )}
      {data?.storageError && (
        <Alert severity="error" sx={{ mb: 2 }}>
          {labels.storage}
          {data.storageError}
        </Alert>
      )}
      {data?.lastSampleAt && !data.collecting && (
        <Alert severity="info" sx={{ mb: 2 }}>
          {labels.partial}
        </Alert>
      )}
      {isLoading && <LinearProgress aria-label={labels.title} sx={{ mb: 2 }} />}

      <Box
        sx={{
          display: 'grid',
          gridTemplateColumns: { xs: '1fr 1fr', sm: '1.3fr 1fr 1fr' },
          gap: 1.5,
          mb: 2.5,
        }}
      >
        {[
          {
            title: `${labels[route]} · ${labels.total}`,
            value: formatAppBytes(allBytes),
            prominent: true,
          },
          {
            title: labels.upload,
            value: formatAppBytes(totals.upload),
            prominent: false,
          },
          {
            title: labels.download,
            value: formatAppBytes(totals.download),
            prominent: false,
          },
        ].map((metric) => (
          <Box
            key={metric.title}
            sx={{
              p: 2,
              borderRadius: '22px',
              bgcolor: alpha(
                theme.palette.primary.main,
                metric.prominent ? 0.1 : 0.045,
              ),
              gridColumn: {
                xs: metric.prominent ? '1 / -1' : 'auto',
                sm: 'auto',
              },
            }}
          >
            <Typography variant="body2" color="text.secondary">
              {metric.title}
            </Typography>
            <Typography
              sx={{
                mt: 0.7,
                fontSize: metric.prominent ? 28 : 24,
                fontWeight: 650,
                fontVariantNumeric: 'tabular-nums',
                overflowWrap: 'anywhere',
              }}
            >
              {metric.value}
            </Typography>
          </Box>
        ))}
      </Box>

      <Box sx={{ mb: 2.5 }}>
        <Box
          sx={{
            display: 'flex',
            justifyContent: 'space-between',
            gap: 1,
            mb: 1,
          }}
        >
          <Typography variant="body2" color="text.secondary">
            {days === 1 ? labels.trendToday : labels.trend}
          </Typography>
          <Typography variant="caption" color="text.secondary">
            {formatAppBytes(peak)}
          </Typography>
        </Box>
        {daily.length > 0 ? (
          <Box
            role="img"
            aria-label={`${labels.trend}: ${daily.map((day) => `${day.date} ${day.bytes === null ? labels.unobserved : formatAppBytes(day.bytes)}`).join('; ')}`}
          >
            <Box
              sx={{
                height: 78,
                display: 'flex',
                alignItems: 'end',
                gap: days > 30 ? '2px' : '5px',
              }}
            >
              {daily.map((day) => (
                <Tooltip
                  key={day.date}
                  title={`${day.date} · ${day.bytes === null ? labels.unobserved : formatAppBytes(day.bytes)}`}
                  arrow
                >
                  <Box
                    sx={{
                      flex: 1,
                      maxWidth: days === 1 ? '100%' : undefined,
                      height: Math.max(2, ((day.bytes ?? 0) / maximum) * 76),
                      borderRadius: '5px 5px 2px 2px',
                      bgcolor: alpha(
                        theme.palette.primary.main,
                        day.bytes === null ? 0.035 : day.bytes ? 0.7 : 0.1,
                      ),
                    }}
                  />
                </Tooltip>
              ))}
            </Box>
            <Box
              sx={{
                display: 'flex',
                justifyContent: 'space-between',
                mt: 0.75,
              }}
            >
              <Typography variant="caption" color="text.secondary">
                {daily[0].date}
              </Typography>
              {daily.length > 1 && (
                <Typography variant="caption" color="text.secondary">
                  {daily[daily.length - 1].date}
                </Typography>
              )}
            </Box>
          </Box>
        ) : (
          <Typography variant="body2" color="text.secondary" sx={{ py: 2 }}>
            {labels.trendEmpty}
          </Typography>
        )}
      </Box>

      <Box
        sx={{
          display: 'flex',
          gap: 1,
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          mb: 1,
        }}
      >
        <TextField
          size="small"
          placeholder={labels.search}
          value={search}
          slotProps={{ htmlInput: { 'aria-label': labels.search } }}
          onChange={(event) => {
            setSearch(event.target.value)
            setPage(0)
          }}
          sx={{ flex: '1 1 220px' }}
        />
        <Select
          size="small"
          value={sort}
          inputProps={{ 'aria-label': labels.totalSort }}
          onChange={(event) => {
            setSort(event.target.value)
            setPage(0)
          }}
        >
          <MenuItem value="total">{labels.totalSort}</MenuItem>
          <MenuItem value="download">{labels.downloadSort}</MenuItem>
          <MenuItem value="upload">{labels.uploadSort}</MenuItem>
          <MenuItem value="rate">{labels.rateSort}</MenuItem>
        </Select>
      </Box>

      <TableContainer>
        <Table
          size="small"
          aria-label={labels.title}
          sx={{
            minWidth: 590,
            '& td, & th': {
              borderColor: alpha(theme.palette.text.primary, 0.07),
              py: 1.5,
              px: 1,
            },
            '& th': {
              color: 'text.secondary',
              whiteSpace: 'nowrap',
              fontWeight: 500,
            },
          }}
        >
          <TableHead>
            <TableRow>
              <TableCell>{labels.app}</TableCell>
              <TableCell align="right">{labels.download}</TableCell>
              <TableCell align="right">{labels.upload}</TableCell>
              <TableCell align="right">{labels.share}</TableCell>
              <TableCell align="right">{labels.rate}</TableCell>
              <TableCell align="right">{labels.live}</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {visibleApps.map((app) => {
              const share = allBytes
                ? ((app.upload + app.download) / allBytes) * 100
                : 0
              return (
                <TableRow key={app.appId} hover>
                  <TableCell sx={{ maxWidth: 245 }}>
                    <Typography
                      variant="body2"
                      sx={{ fontWeight: 600, overflowWrap: 'anywhere' }}
                    >
                      {app.appId === 'unknown'
                        ? labels.unknown
                        : app.name || labels.unknown}
                    </Typography>
                    <Tooltip title={app.path || labels.noPath} arrow>
                      <Typography
                        variant="caption"
                        color="text.secondary"
                        sx={{
                          display: 'block',
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                          whiteSpace: 'nowrap',
                          maxWidth: 230,
                        }}
                      >
                        {app.path || labels.noPath}
                      </Typography>
                    </Tooltip>
                  </TableCell>
                  <TableCell
                    align="right"
                    sx={{
                      whiteSpace: 'nowrap',
                      fontVariantNumeric: 'tabular-nums',
                    }}
                  >
                    {formatAppBytes(app.download)}
                  </TableCell>
                  <TableCell
                    align="right"
                    sx={{
                      whiteSpace: 'nowrap',
                      fontVariantNumeric: 'tabular-nums',
                    }}
                  >
                    {formatAppBytes(app.upload)}
                  </TableCell>
                  <TableCell
                    align="right"
                    sx={{ minWidth: 65, fontVariantNumeric: 'tabular-nums' }}
                  >
                    {share.toFixed(1)}%
                    <LinearProgress
                      variant="determinate"
                      value={share}
                      sx={{ mt: 0.5, height: 3, borderRadius: 2 }}
                    />
                  </TableCell>
                  <TableCell
                    align="right"
                    sx={{
                      whiteSpace: 'nowrap',
                      fontVariantNumeric: 'tabular-nums',
                    }}
                  >
                    {formatAppBytes(
                      collecting ? app.uploadRate + app.downloadRate : 0,
                    )}
                    /s
                  </TableCell>
                  <TableCell align="right">
                    {collecting ? app.activeConnections : '—'}
                  </TableCell>
                </TableRow>
              )
            })}
            {!visibleApps.length && !isLoading && (
              <TableRow>
                <TableCell colSpan={6}>
                  <Typography
                    color="text.secondary"
                    variant="body2"
                    sx={{ textAlign: 'center', py: 3 }}
                  >
                    {search ? labels.noResults : labels.empty}
                  </Typography>
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </TableContainer>
      {filteredApps.length > pageCount && (
        <TablePagination
          component="div"
          count={filteredApps.length}
          page={visiblePage}
          rowsPerPage={pageCount}
          rowsPerPageOptions={[]}
          labelRowsPerPage={labels.perPage}
          onPageChange={(_event, nextPage) => setPage(nextPage)}
        />
      )}

      <Box sx={{ mt: 2, display: 'flex', flexDirection: 'column', gap: 0.7 }}>
        <Box
          sx={{
            display: 'flex',
            gap: 1.5,
            justifyContent: 'space-between',
            flexWrap: 'wrap',
          }}
        >
          <Typography variant="caption" color="text.secondary">
            {labels.apps}: {apps.length} · {labels.sampling}
          </Typography>
          {data?.firstAt && (
            <Typography variant="caption" color="text.secondary">
              {labels.started}: {new Date(data.firstAt).toLocaleDateString()}
            </Typography>
          )}
          {data?.lastSampleAt && (
            <Typography variant="caption" color="text.secondary">
              {labels.updated}:{' '}
              {new Date(data.lastSampleAt).toLocaleTimeString()}
            </Typography>
          )}
        </Box>
        <Typography variant="caption" color="text.secondary">
          {labels.scope}
        </Typography>
        {unallocated > 0 && (
          <Tooltip title={labels.coverage} arrow>
            <Typography
              variant="caption"
              color="text.secondary"
              sx={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 0.5,
                alignSelf: 'flex-start',
              }}
            >
              <InfoOutlined sx={{ fontSize: 14 }} />
              {labels.unallocated}: {formatAppBytes(unallocated)}
            </Typography>
          </Tooltip>
        )}
        {route === 'all' && (
          <Typography variant="caption" color="text.secondary">
            {labels.note}
          </Typography>
        )}
        {data && data.processMode !== 'always' && (
          <Alert
            severity="info"
            sx={{ mt: 1, borderRadius: '16px' }}
            action={
              <Button
                color="inherit"
                size="small"
                disabled={applying}
                onClick={enableProcessLookup}
              >
                {applying ? labels.applying : labels.enableProcess}
              </Button>
            }
          >
            {labels.process}
          </Alert>
        )}
      </Box>
    </EnhancedCard>
  )
}
