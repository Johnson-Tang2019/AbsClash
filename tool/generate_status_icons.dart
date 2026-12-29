import 'dart:io';
import 'dart:typed_data';
import 'dart:ui';

import 'package:flutter_test/flutter_test.dart';

import 'src/icons/ico.dart';

void main() {
  test('encode all desktop icons from the About logo', () async {
    final bytes = await File('assets/images/icon.png').readAsBytes();
    final codec = await instantiateImageCodec(bytes);
    final source = (await codec.getNextFrame()).image;
    codec.dispose();
    addTearDown(source.dispose);
    final app = await _encode(source, icoSizes);
    await File('windows/runner/resources/app_icon.ico').writeAsBytes(app);
    await File('assets/images/icon.ico').writeAsBytes(app);

    for (final size in [16, 32, 64, 128, 256, 512, 1024]) {
      final output = File(
        'macos/Runner/Assets.xcassets/AppIcon.appiconset/app_icon_$size.png',
      );
      await output.writeAsBytes(await _raster(source, size));
    }

    const states = <int, Color?>{
      1: Color(0xFF9099A8),
      2: null,
      3: Color(0xFF22B8B1),
      4: Color(0xFFF49A38),
    };
    final tray = await Directory(
      'assets/images/tray/windows',
    ).create(recursive: true);
    for (final entry in states.entries) {
      for (var scale = 1; scale <= 4; scale++) {
        final variant = scale == 1 ? '' : '$scale.0x/';
        final name = '${variant}status_${entry.key}.png';
        final size = 18 * scale;
        await File(
          'assets/images/tray/unix/$name',
        ).writeAsBytes(await _raster(source, size, tint: entry.value));
        if (entry.key == 1 || entry.key == 4) {
          await File('assets/images/tray/macos/$name').writeAsBytes(
            await _raster(source, size, tint: const Color(0xFF000000)),
          );
        }
      }
      final icon = await _encode(source, trayIcoSizes, tint: entry.value);
      await File('${tray.path}/status_${entry.key}.ico').writeAsBytes(icon);
    }
  });
}

Future<Uint8List> _encode(Image source, List<int> sizes, {Color? tint}) async {
  final entries = <IcoEntry>[];
  for (final size in sizes) {
    entries.add(
      IcoEntry(
        size: size,
        png: await _raster(source, size, tint: tint),
      ),
    );
  }
  return buildIco(entries);
}

Future<Uint8List> _raster(Image source, int size, {Color? tint}) async {
  final recorder = PictureRecorder();
  final paint = Paint()..filterQuality = FilterQuality.medium;
  if (tint != null) {
    paint.colorFilter = ColorFilter.mode(tint, BlendMode.srcIn);
  }
  Canvas(recorder).drawImageRect(
    source,
    Rect.fromLTWH(0, 0, source.width.toDouble(), source.height.toDouble()),
    Offset.zero & Size.square(size.toDouble()),
    paint,
  );
  final picture = recorder.endRecording();
  final raster = await picture.toImage(size, size);
  final png = await raster.toByteData(format: ImageByteFormat.png);
  raster.dispose();
  picture.dispose();
  return png!.buffer.asUint8List();
}
