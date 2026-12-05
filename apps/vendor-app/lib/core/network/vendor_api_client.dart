import 'dart:async';
import 'dart:convert';
import 'package:dio/dio.dart';
import 'package:fillcart_shared/fillcart_shared.dart';
import 'package:flutter/foundation.dart';
import 'token_storage.dart';
import 'vendor_api_config.dart';

/// Parsed Server-Sent Event pushed from `/api/v1/vendor/orders/stream`.
class VendorSseEvent {
  const VendorSseEvent({
    required this.event,
    required this.data,
    this.id,
  });

  final String event;
  final Map<String, dynamic> data;
  final String? id;
}

/// Configured [FCNetworkClient] singleton with automatic single-flight JWT refresh
/// and SSE stream support for the Vendor App.
class VendorApiClient {
  VendorApiClient._() {
    _client = FCNetworkClient(
      baseUrl: VendorApiConfig.baseUrl,
      logPrinter: kDebugMode ? (msg) => debugPrint(msg) : null,
      logBody: kDebugMode,
    );

    _client.dio.interceptors.add(
      FillcartAuthInterceptor(
        dio: _client.dio,
        getAccessToken: VendorTokenStorage.instance.getAccessToken,
        getRefreshToken: VendorTokenStorage.instance.getRefreshToken,
        saveTokens: VendorTokenStorage.instance.saveTokens,
        clearAuthTokens: VendorTokenStorage.instance.clear,
        refreshPath: '/api/v1/auth/refresh',
      ),
    );
  }

  static final VendorApiClient instance = VendorApiClient._();

  late final FCNetworkClient _client;

  FCNetworkClient get client => _client;
  Dio get dio => _client.dio;

  /// Connects to the real-time SSE stream for live order alerts and updates.
  Stream<VendorSseEvent> streamOrderEvents({CancelToken? cancelToken}) async* {
    final token = await VendorTokenStorage.instance.getAccessToken();
    if (token == null || token.isEmpty) return;

    final response = await _client.dio.get<ResponseBody>(
      '/api/v1/vendor/orders/stream',
      queryParameters: {'token': token},
      cancelToken: cancelToken,
      options: Options(
        responseType: ResponseType.stream,
        headers: {'Accept': 'text/event-stream'},
        receiveTimeout: const Duration(minutes: 30),
        extra: {'skipAuthRefresh': true},
      ),
    );

    final stream = response.data?.stream;
    if (stream == null) return;

    final lines = stream
        .map((chunk) => utf8.decode(chunk, allowMalformed: true))
        .transform(const LineSplitter());

    String currentEvent = 'message';
    String? currentId;
    final dataBuffer = StringBuffer();

    await for (final line in lines) {
      if (line.isEmpty) {
        if (dataBuffer.isNotEmpty) {
          final raw = dataBuffer.toString().trim();
          dataBuffer.clear();
          try {
            final decoded = jsonDecode(raw);
            if (decoded is Map<String, dynamic>) {
              yield VendorSseEvent(
                event: currentEvent,
                data: decoded,
                id: currentId,
              );
            }
          } catch (_) {
            // Ignore malformed keepalive/comment frames
          }
        }
        currentEvent = 'message';
        currentId = null;
        continue;
      }

      if (line.startsWith('event:')) {
        currentEvent = line.substring(6).trim();
      } else if (line.startsWith('id:')) {
        currentId = line.substring(3).trim();
      } else if (line.startsWith('data:')) {
        dataBuffer.writeln(line.substring(5).trim());
      }
    }
  }
}
