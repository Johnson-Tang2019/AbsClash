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

class ApplicationTrafficCard extends ConsumerStatefulWidget {
  const ApplicationTrafficCard({super.key}) : _full = false;

  const ApplicationTrafficCard._all() : _full = true;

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
    final named = rows.where((row) => row.packageName.isNotEmpty);
    final unknown = rows.where((row) => row.packageName.isEmpty).firstOrNull;
    final preview = [...named.take(_previewLimit), ?unknown];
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
    Widget row(ApplicationTrafficRow item) => _TrafficRow(
      key: ValueKey(item.packageName),
      row: item,
      name: item.packageName.isEmpty
          ? l10n.applicationTrafficUnknown
          : packages[item.packageName] ??
                (system.isWindows
                    ? path.windows.basename(item.packageName)
                    : item.packageName),
    );

    if (widget._full) {
      return Scaffold(
        title: l10n.applicationProxyTraffic,
        body: Builder(
          builder: (context) => PrismListView(
            padding: context.listInsets.page(
              top: context.sectionsTopPadding,
              bottom: 20 + context.bottomInset,
            ),
            itemCount: 1 + (message == null ? rows.length : 1),
            itemBuilder: (_, index) => Padding(
              padding: const EdgeInsets.symmetric(vertical: 8),
              child: index == 0
                  ? note
                  : message == null
                  ? row(rows[index - 1])
                  : Text(message),
            ),
          ),
        ),
      );
    }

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
            for (final item in preview) row(item),
            if (named.length > _previewLimit)
              ListItem.open(
                title: Text(l10n.viewAll),
                forceFull: true,
                widget: const ApplicationTrafficCard._all(),
              ),
          ],
        ],
      ),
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
