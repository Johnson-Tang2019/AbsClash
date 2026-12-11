import 'package:fl_clash/core/controller.dart';
import 'package:fl_clash/core/interface.dart';
import 'package:fl_clash/enum/enum.dart';
import 'package:fl_clash/models/models.dart';
import 'package:fl_clash/providers/providers.dart';
import 'package:fl_clash/views/dashboard/widgets/app_traffic.dart';
import 'package:flutter/widgets.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:mocktail/mocktail.dart';

import '../../helpers/test_app.dart';

class _MockCore extends Mock implements CoreHandlerInterface {}

void main() {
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
