import 'dart:io' show Platform;
import 'package:flutter/foundation.dart' show kIsWeb;

/// Central API endpoint configuration for the Fillcart Vendor App.
///
/// Override at build/run time using `--dart-define=API_BASE_URL=https://api.fillcart.in`.
class VendorApiConfig {
  VendorApiConfig._();

  static const String _envBaseUrl = String.fromEnvironment('API_BASE_URL');

  static String get baseUrl {
    if (_envBaseUrl.isNotEmpty) {
      return _envBaseUrl.endsWith('/')
          ? _envBaseUrl.substring(0, _envBaseUrl.length - 1)
          : _envBaseUrl;
    }
    if (kIsWeb) {
      final host = Uri.base.host;
      if (host.isNotEmpty) {
        return 'http://$host:4001';
      }
      return 'http://127.0.0.1:4001';
    }
    if (Platform.isAndroid) {
      return 'http://10.0.2.2:4001';
    }
    return 'http://127.0.0.1:4001';
  }
}
