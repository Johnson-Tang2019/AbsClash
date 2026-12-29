import 'package:fl_clash/common/common.dart';
import 'package:fl_clash/core/interface.dart';
import 'package:fl_clash/core/method.dart' show coreFailureLogLevel;
import 'package:fl_clash/enum/enum.dart';
import 'package:fl_clash/providers/providers.dart';
import 'package:fl_clash/ui/icons/icons.dart';
import 'package:fl_clash/views/dashboard/style.dart';
import 'package:fl_clash/widgets/widgets.dart';
import 'package:flutter/foundation.dart' show listEquals;
import 'package:flutter/widgets.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:path/path.dart' as path;

import 'card.dart';
import 'traffic.dart';

class ApplicationTrafficCard extends ConsumerStatefulWidget {
  const ApplicationTrafficCard({super.key}) : _full = false;

  const ApplicationTrafficCard.full({super.key}) : _full = true;

  final bool _full;

  @override
  ConsumerState<ApplicationTrafficCard> createState() =>
      _ApplicationTrafficCardState();
}

class _ApplicationTrafficCardState extends ConsumerState<ApplicationTrafficCard>
    with WidgetsBindingObserver, ActivePollingMixin<ApplicationTrafficCard> {
  static const _previewLimit = 5;
  List<ApplicationTrafficRow>? _rows;
  bool _failed = false;

  @override
  Duration get pollInterval => const Duration(seconds: 3);

  @override
  Future<void> poll(PollGuard isCurrent) async {
    if (ref.read(coreStatusProvider) != CoreStatus.connected) {
      if (_rows != null || _failed) {
        setState(() {
          _rows = null;
          _failed = false;
        });
      }
      return;
    }
    try {
      final rows = await ref.read(coreHandlerProvider).getApplicationTraffic();
      if (!isCurrent() ||
          ref.read(coreStatusProvider) != CoreStatus.connected ||
          (!_failed && listEquals(rows, _rows))) {
        return;
      }
      setState(() {
        _rows = rows;
        _failed = false;
      });
    } catch (error) {
      if (!isCurrent() || _failed) return;
      commonPrint.log(
        'Application traffic read failed: $error',
        logLevel: coreFailureLogLevel(error),
      );
      setState(() => _failed = true);
    }
  }

  @override
  Widget build(BuildContext context) {
    final l10n = context.appLocalizations;
    final status = ref.watch(coreStatusProvider);
    final packages = {
      for (final package in ref.watch(packagesProvider))
        package.packageName: package.label,
    };
    final rows = _rows ?? const [];
    final message = switch (status) {
      _ when status != CoreStatus.connected =>
        l10n.applicationTrafficUnavailable,
      _ when _failed => l10n.applicationTrafficFailed,
      _ when _rows == null => l10n.loading,
      _ when rows.isEmpty => l10n.applicationTrafficEmpty,
      _ => null,
    };
    final note = Text(
      l10n.applicationTrafficSession,
      style: DashboardText.label(context),
    );
    String nameOf(ApplicationTrafficRow item) => item.packageName.isEmpty
        ? l10n.applicationTrafficUnknown
        : packages[item.packageName] ??
              (system.isWindows
                  ? path.windows.basename(item.packageName)
                  : item.packageName);

    if (widget._full) {
      return Scaffold(
        title: l10n.applicationProxyTraffic,
        body: Builder(
          builder: (context) => FadeThroughBox(
            alignment: Alignment.topCenter,
            child: message == null
                ? _TrafficList(rows: rows, nameOf: nameOf, note: note)
                : Padding(
                    key: ValueKey(message),
                    padding: context.listInsets.page(
                      top: context.sectionsTopPadding,
                    ),
                    child: DashboardCard(
                      child: Center(
                        heightFactor: 3,
                        child: message == l10n.loading
                            ? ActivityIndicator(semanticLabel: message)
                            : Text(
                                message,
                                style: DashboardText.rowTitle(context),
                              ),
                      ),
                    ),
                  ),
          ),
        ),
      );
    }

    final named = rows.where((row) => row.packageName.isNotEmpty);
    final unknown = rows.where((row) => row.packageName.isEmpty).firstOrNull;
    final preview = [...named.take(_previewLimit), ?unknown];
    return DashboardCard(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        spacing: 12,
        children: [
          Text(
            l10n.applicationProxyTraffic,
            style: DashboardText.mobileCardTitle(context),
          ),
          note,
          if (message != null)
            Text(message, style: DashboardText.label(context))
          else ...[
            for (final item in preview)
              _TrafficRow(
                key: ValueKey(item.packageName),
                row: item,
                name: nameOf(item),
              ),
            if (named.length > _previewLimit)
              ListItem.open(
                title: Text(l10n.viewAll),
                forceFull: true,
                widget: const ApplicationTrafficCard.full(),
              ),
          ],
        ],
      ),
    );
  }
}

class _TrafficList extends StatelessWidget {
  const _TrafficList({
    required this.rows,
    required this.nameOf,
    required this.note,
  });

  final List<ApplicationTrafficRow> rows;
  final String Function(ApplicationTrafficRow) nameOf;
  final Widget note;

  @override
  Widget build(BuildContext context) {
    var upload = 0;
    var download = 0;
    final indices = <String, int>{};
    for (final (index, row) in rows.indexed) {
      upload += row.upload;
      download += row.download;
      indices[row.packageName] = index + 1;
    }
    final total = upload + download;
    return PrismListView(
      padding: context.listInsets.page(
        top: context.sectionsTopPadding,
        bottom: 20 + context.bottomInset,
      ),
      itemCount: rows.length + 1,
      findChildIndexCallback: (key) =>
          key is ValueKey<String> ? indices[key.value] : null,
      itemBuilder: (context, index) {
        if (index == 0) {
          return Padding(
            padding: const EdgeInsets.only(top: 8, bottom: 16),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              spacing: 14,
              children: [
                note,
                FadeScaleEnterBox(
                  child: _TrafficSummary(upload: upload, download: download),
                ),
              ],
            ),
          );
        }
        final row = rows[index - 1];
        return ItemPositionProvider(
          key: ValueKey(row.packageName),
          position: ItemPosition.get(index - 1, rows.length),
          child: _ApplicationUsage(
            row: row,
            name: nameOf(row),
            share: total == 0 ? 0 : (row.upload + row.download) / total,
          ),
        );
      },
    );
  }
}

class _TrafficSummary extends StatelessWidget {
  const _TrafficSummary({required this.upload, required this.download});

  final int upload;
  final int download;

  @override
  Widget build(BuildContext context) {
    Widget metric(Glyph icon, String title, int bytes) {
      final value = dashboardTraffic(bytes);
      return DashboardCard(
        padding: const EdgeInsets.symmetric(horizontal: 18, vertical: 14),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          spacing: 6,
          children: [
            DashboardCardHeader(glyph: icon, title: title),
            FadeBox(
              alignment: AlignmentDirectional.centerStart,
              child: FittedBox(
                key: ValueKey(value),
                fit: BoxFit.scaleDown,
                child: Text(
                  value,
                  style: DashboardText.figure(context, AppTextStyle.title2),
                ),
              ),
            ),
          ],
        ),
      );
    }

    final l10n = context.appLocalizations;
    final total = metric(
      AppGlyphs.dataUsage,
      l10n.totalTraffic,
      upload + download,
    );
    final directions = [
      Expanded(child: metric(AppGlyphs.arrowUp, l10n.upload, upload)),
      Expanded(child: metric(AppGlyphs.arrowDown, l10n.download, download)),
    ];
    return LayoutBuilder(
      builder: (context, constraints) {
        if (constraints.maxWidth <
            MediaQuery.textScalerOf(context).scale(510)) {
          return Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            spacing: 10,
            children: [
              total,
              Row(spacing: 10, children: directions),
            ],
          );
        }
        return Row(
          spacing: 14,
          children: [
            Expanded(child: total),
            ...directions,
          ],
        );
      },
    );
  }
}

class _ApplicationUsage extends StatelessWidget {
  const _ApplicationUsage({
    required this.row,
    required this.name,
    required this.share,
  });

  final ApplicationTrafficRow row;
  final String name;
  final double share;

  @override
  Widget build(BuildContext context) {
    final label = DashboardText.label(context);
    final percent = share > 0 && share < 0.001
        ? '<0.1%'
        : '${(share * 100).toStringAsFixed(1)}%';
    Widget amount(TrafficDirection direction) {
      final bytes = direction == TrafficDirection.upload
          ? row.upload
          : row.download;
      final value = dashboardTraffic(bytes);
      return Row(
        mainAxisSize: MainAxisSize.min,
        spacing: 4,
        children: [
          GlyphIcon(
            direction.glyph,
            size: 16,
            color: direction.glyphColorOf(context),
          ),
          Flexible(
            child: FadeBox(
              alignment: AlignmentDirectional.centerStart,
              child: Text(
                value,
                key: ValueKey(value),
                semanticsLabel: '${direction.labelOf(context)} $value',
                maxLines: 1,
                overflow: TextOverflow.ellipsis,
                style: DashboardText.figure(context, AppTextStyle.footnote),
              ),
            ),
          ),
        ],
      );
    }

    final meter = Row(
      spacing: 10,
      children: [
        Expanded(
          child: TweenAnimationBuilder<double>(
            duration: context.motionDuration(commonDuration),
            curve: Curves.easeOutCubic,
            tween: Tween(begin: 0.0, end: share),
            builder: (_, value, _) => LinearProgressIndicator(
              value: value,
              backgroundColor: DashboardColors.of(context).track,
              minHeight: 6,
            ),
          ),
        ),
        SizedBox(
          width: MediaQuery.textScalerOf(context).scale(52),
          child: Text(percent, textAlign: TextAlign.end, style: label),
        ),
      ],
    );
    return LayoutBuilder(
      builder: (context, constraints) {
        final wide =
            constraints.maxWidth >= MediaQuery.textScalerOf(context).scale(660);
        return DecorationListItem(
          minVerticalPadding: 14,
          leading: row.packageName.isEmpty
              ? const GlyphIcon(AppGlyphs.devices, size: 32)
              : PackageIcon(packageName: row.packageName, size: 32),
          title: Text(
            name,
            maxLines: 1,
            overflow: TextOverflow.ellipsis,
            style: DashboardText.rowTitle(context),
          ),
          subtitle: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            spacing: 6,
            children: [
              if (row.packageName.isNotEmpty && row.packageName != name)
                TooltipText(
                  text: Text(
                    row.packageName,
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    style: label,
                  ),
                ),
              if (!wide) ...[
                Row(
                  spacing: 8,
                  children: [
                    for (final direction in TrafficDirection.values)
                      Expanded(child: amount(direction)),
                  ],
                ),
                meter,
              ],
            ],
          ),
          trailing: wide
              ? SizedBox(
                  width: constraints.maxWidth * 0.49,
                  child: Row(
                    spacing: 12,
                    children: [
                      for (final direction in TrafficDirection.values)
                        Expanded(child: amount(direction)),
                      Expanded(flex: 2, child: meter),
                    ],
                  ),
                )
              : null,
        );
      },
    );
  }
}

class _TrafficRow extends StatelessWidget {
  const _TrafficRow({super.key, required this.row, required this.name});

  final ApplicationTrafficRow row;
  final String name;

  @override
  Widget build(BuildContext context) {
    final l10n = context.appLocalizations;
    final label = DashboardText.label(context);
    return Row(
      spacing: 12,
      children: [
        if (row.packageName.isEmpty)
          const GlyphIcon(AppGlyphs.devices, size: 32)
        else
          PackageIcon(packageName: row.packageName, size: 32),
        Expanded(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            spacing: 4,
            children: [
              Text(name, maxLines: 1, overflow: TextOverflow.ellipsis),
              if (row.packageName.isNotEmpty && name != row.packageName)
                Text(
                  row.packageName,
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: label,
                ),
              Wrap(
                spacing: 16,
                runSpacing: 4,
                children: [
                  Text(
                    '${l10n.upload} ${dashboardTraffic(row.upload)}',
                    style: label,
                  ),
                  Text(
                    '${l10n.download} ${dashboardTraffic(row.download)}',
                    style: label,
                  ),
                ],
              ),
            ],
          ),
        ),
      ],
    );
  }
}
