import 'dart:io' show Platform;
import 'package:flutter/foundation.dart' show kIsWeb;

/// Returns `true` only when running inside `flutter test` on a non-web VM.
///
/// Always returns `false` on Flutter Web (`kIsWeb`) without touching `dart:io`
/// [Platform], which throws `UnsupportedError` in browsers.
bool get isFlutterTest =>
    !kIsWeb && Platform.environment.containsKey('FLUTTER_TEST');
