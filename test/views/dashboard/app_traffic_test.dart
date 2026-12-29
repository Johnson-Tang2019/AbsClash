import 'package:fl_clash/core/controller.dart';
import 'package:fl_clash/core/interface.dart';
import 'package:fl_clash/enum/enum.dart';
import 'package:fl_clash/models/models.dart';
import 'package:fl_clash/providers/providers.dart';
import 'package:fl_clash/views/dashboard/widgets/app_traffic.dart';
import 'package:fl_clash/views/navigation.dart';
import 'package:flutter/widgets.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:mocktail/mocktail.dart';
import 'package:prism_ui/prism_ui.dart' show LinearProgressIndicator;

import '../../helpers/test_app.dart';

class _MockCore extends Mock implements CoreHandlerInterface {}

void main() {
  testWidgets('desktop traffic entry opens the full list without a profile', (
    tester,
  ) async {
    final item = navigation.getItems().singleWhere(
      (item) => item.label == PageLabel.traffic,
    );
    expect(item.modes, [NavigationItemMode.desktop]);
    final core = _MockCore();
    when(core.getApplicationTraffic).thenAnswer(
      (_) async => [
        for (var i = 0; i < 6; i++)
          (packageName: 'client$i.exe', upload: i, download: 80),
      ],
    );
    await tester.pumpWidget(
      TestApp(
        overrides: [
          coreStatusProvider.overrideWithValue(CoreStatus.connected),
          coreHandlerProvider.overrideWithValue(CoreController.scoped(core)),
          packageIconSourceProvider.overrideWithValue(null),
          packagesProvider.overrideWithValue(const []),
        ],
        child: Builder(builder: item.builder),
      ),
    );
    await tester.pump();
    expect(find.text('client5.exe'), findsWidgets);
    expect(tester.takeException(), isNull);
  });

  testWidgets('traffic shares animate by app when the ranking changes', (
    tester,
  ) async {
    final core = _MockCore();
    var rows = [
      (packageName: 'first.exe', upload: 1024, download: 2048),
      (packageName: '', upload: 0, download: 1024),
    ];
    when(core.getApplicationTraffic).thenAnswer((_) async => rows);
    await tester.pumpWidget(
      TestApp(
        overrides: [
          coreStatusProvider.overrideWithValue(CoreStatus.connected),
          coreHandlerProvider.overrideWithValue(CoreController.scoped(core)),
          packageIconSourceProvider.overrideWithValue(null),
          packagesProvider.overrideWithValue(const []),
        ],
        child: const ApplicationTrafficCard.full(),
      ),
    );
    await tester.pump();
    await tester.pump(const Duration(milliseconds: 500));
    double share() => tester
        .widget<LinearProgressIndicator>(
          find.descendant(
            of: find.byKey(const ValueKey('first.exe')),
            matching: find.byType(LinearProgressIndicator),
          ),
        )
        .value!;
    expect(find.text('4 KB'), findsOneWidget);
    expect(share(), 0.75);
    rows = [(packageName: '', upload: 0, download: 9216), rows.first];
    await tester.pump(const Duration(seconds: 3));
    await tester.pump(const Duration(milliseconds: 80));
    expect(share(), inExclusiveRange(0.25, 0.75));
    await tester.pump(const Duration(milliseconds: 500));
    expect(share(), 0.25);
    expect(find.text('12 KB'), findsOneWidget);
    tester.view.physicalSize = const Size(360, 780);
    tester.view.devicePixelRatio = 1;
    addTearDown(tester.view.resetPhysicalSize);
    addTearDown(tester.view.resetDevicePixelRatio);
    await tester.pumpAndSettle();
    expect(find.text('25.0%'), findsOneWidget);
    expect(tester.takeException(), isNull);
  });

  testWidgets('shows Android app labels, directions, and unidentified bytes', (
    tester,
  ) async {
    final core = _MockCore();
    when(core.getApplicationTraffic).thenAnswer(
      (_) async => const [
        (packageName: 'example.app', upload: 2048, download: 4096),
        (packageName: '', upload: 25, download: 0),
      ],
    );

    await tester.pumpWidget(
      TestApp(
        overrides: [
          coreStatusProvider.overrideWithValue(CoreStatus.connected),
          coreHandlerProvider.overrideWithValue(CoreController.scoped(core)),
          packageIconSourceProvider.overrideWithValue(null),
          packagesProvider.overrideWithValue(const [
            Package(
              packageName: 'example.app',
              label: 'Example app',
              system: false,
              internet: true,
              lastUpdateTime: 0,
            ),
          ]),
        ],
        child: const Center(child: ApplicationTrafficCard()),
      ),
    );
    await tester.pump();

    expect(find.text('App proxy traffic'), findsOneWidget);
    expect(find.text('Example app'), findsOneWidget);
    expect(find.text('example.app'), findsOneWidget);
    expect(find.text('Unidentified apps'), findsOneWidget);
    expect(find.text('Upload 2 KB'), findsOneWidget);
    expect(find.text('Download 4 KB'), findsOneWidget);
    expect(tester.takeException(), isNull);
  });

  testWidgets('shows a fetch failure and recovers on the next poll', (
    tester,
  ) async {
    final core = _MockCore();
    when(core.getApplicationTraffic).thenThrow(StateError('test failure'));

    await tester.pumpWidget(
      TestApp(
        overrides: [
          coreStatusProvider.overrideWithValue(CoreStatus.connected),
          coreHandlerProvider.overrideWithValue(CoreController.scoped(core)),
          packagesProvider.overrideWithValue(const []),
        ],
        child: const Center(child: ApplicationTrafficCard()),
      ),
    );
    await tester.pump();
    expect(find.text('Could not read application traffic'), findsOneWidget);

    when(core.getApplicationTraffic).thenAnswer((_) async => const []);
    await tester.pump(const Duration(seconds: 3));
    await tester.pump();
    expect(find.text('No proxy traffic recorded yet'), findsOneWidget);
    expect(tester.takeException(), isNull);
  });
}
