import 'package:dio/dio.dart';
import 'package:fillcart_shared/fillcart_shared.dart';
import 'package:fillcart_vendor/core/utils/runtime_env.dart';
import 'token_storage.dart';
import 'vendor_api_client.dart';

/// Complete typed API service connecting `apps/vendor-app` to `@fillcart/backend`.
class VendorApiService {
  VendorApiService._({FCNetworkClient? client})
      : _client = client ?? VendorApiClient.instance.client,
        _hasCustomClient = client != null;

  static final VendorApiService instance = VendorApiService._();

  final FCNetworkClient _client;
  final bool _hasCustomClient;

  bool get _isWidgetTest => !_hasCustomClient && isFlutterTest;

  Map<String, dynamic> _asMap(dynamic data) {
    if (data is Map<String, dynamic>) return data;
    if (data is Map) return Map<String, dynamic>.from(data);
    return <String, dynamic>{};
  }

  // ---------------------------------------------------------------------------
  // 1. Central Auth
  // ---------------------------------------------------------------------------

  Future<Map<String, dynamic>> sendLoginOtp({
    required String phoneE164,
  }) async {
    if (_isWidgetTest) {
      return {'challengeId': 'test-challenge-id', 'cooldownSeconds': 60};
    }
    final res = await _client.post<dynamic>(
      '/api/v1/auth/otp/send',
      data: {
        'phone': phoneE164,
        'accountType': 'VENDOR_APPLICANT',
        'purpose': 'LOGIN',
        'otpLength': 4,
      },
      options: Options(extra: {'skipAuthToken': true, 'skipAuthRefresh': true}),
    );
    return _asMap(res.data);
  }

  Future<Map<String, dynamic>> verifyLoginOtp({
    required String challengeId,
    required String otp,
    required String phoneE164,
    String? fullName,
  }) async {
    if (_isWidgetTest) {
      return {'userId': 'test-user', 'onboardingStatus': 'NOT_STARTED'};
    }
    final res = await _client.post<dynamic>(
      '/api/v1/auth/otp/login',
      data: {
        'challengeId': challengeId,
        'otp': otp,
        'phone': phoneE164,
        'accountType': 'VENDOR_APPLICANT',
        if (fullName != null && fullName.trim().isNotEmpty)
          'fullName': fullName.trim(),
      },
      options: Options(extra: {'skipAuthToken': true, 'skipAuthRefresh': true}),
    );
    final body = _asMap(res.data);
    final tokens = _asMap(body['tokens']);
    final accessToken =
        (body['accessToken'] ?? tokens['accessToken']) as String?;
    final refreshToken =
        (body['refreshToken'] ?? tokens['refreshToken']) as String?;
    if (accessToken != null && refreshToken != null) {
      await VendorTokenStorage.instance.saveTokens(accessToken, refreshToken);
    }
    await VendorTokenStorage.instance.saveSessionMeta(
      userId: (body['userId'] ?? '').toString(),
      onboardingStatus: body['onboardingStatus'] as String?,
    );
    return body;
  }

  Future<void> logout() async {
    final refreshToken = await VendorTokenStorage.instance.getRefreshToken();
    try {
      await _client.post<dynamic>(
        '/api/v1/auth/logout',
        data: {
          if (refreshToken != null) 'refreshToken': refreshToken,
        },
      );
    } finally {
      await VendorTokenStorage.instance.clear();
    }
  }

  // ---------------------------------------------------------------------------
  // 2. Onboarding, Uploads & KYC
  // ---------------------------------------------------------------------------

  Future<List<Map<String, dynamic>>> getCategories() async {
    final res = await _client.get<dynamic>('/api/v1/vendor/categories');
    final body = _asMap(res.data);
    final list = body['categories'] as List<dynamic>? ?? const [];
    return list.map((e) => _asMap(e)).toList();
  }

  Future<Map<String, dynamic>> uploadAsset({
    required String folder,
    required String fileName,
    required String mimeType,
    required String base64Data,
  }) async {
    if (_isWidgetTest) {
      return {
        'url': 'https://res.cloudinary.com/fillcart/image/upload/v1/$fileName',
        'key': '$folder/$fileName',
        'provider': 'memory',
      };
    }
    final res = await _client.post<dynamic>(
      '/api/v1/vendor/uploads',
      data: {
        'folder': folder,
        'fileName': fileName,
        'mimeType': mimeType,
        'base64Data': base64Data,
      },
    );
    return _asMap(res.data);
  }

  Future<Map<String, dynamic>> getOnboardingStatus() async {
    final res = await _client.get<dynamic>('/api/v1/vendor/onboarding/status');
    final body = _asMap(res.data);
    final status = body['onboardingStatus'] as String?;
    final vendorId = body['vendorId'] as String?;
    if (vendorId != null) {
      await VendorTokenStorage.instance.saveSessionMeta(
        userId: (await VendorTokenStorage.instance.getUserId()) ?? '',
        onboardingStatus: status,
      );
    }
    return body;
  }

  Future<Map<String, dynamic>> updateBusinessInfo({
    required String storeName,
    required String ownerFullName,
    String? contactNumber,
    required List<String> categoryIds,
    required List<String> subCategoryIds,
  }) async {
    if (_isWidgetTest) return {'storeName': storeName};
    final res = await _client.put<dynamic>(
      '/api/v1/vendor/onboarding/business-info',
      data: {
        'storeName': storeName,
        'ownerFullName': ownerFullName,
        if (contactNumber != null && contactNumber.isNotEmpty)
          'contactNumber': contactNumber,
        'categoryIds': categoryIds,
        'subCategoryIds': subCategoryIds,
      },
    );
    return _asMap(res.data);
  }

  Future<Map<String, dynamic>> updateStoreDetails({
    required String shopAddress,
    required String city,
    required String pinCode,
    required String shopPhotoUrl,
    bool isOnline = true,
    double? latitude,
    double? longitude,
  }) async {
    if (_isWidgetTest) return {'shopAddress': shopAddress};
    final res = await _client.put<dynamic>(
      '/api/v1/vendor/onboarding/store-details',
      data: {
        'shopAddress': shopAddress,
        'city': city,
        'pinCode': pinCode,
        'shopPhotoUrl': shopPhotoUrl,
        'isOnline': isOnline,
        if (latitude != null) 'latitude': latitude,
        if (longitude != null) 'longitude': longitude,
      },
    );
    return _asMap(res.data);
  }

  Future<Map<String, dynamic>> submitPan(String panNumber) async {
    if (_isWidgetTest) return {'panVerified': true};
    final res = await _client.post<dynamic>(
      '/api/v1/vendor/kyc/pan',
      data: {'panNumber': panNumber.trim().toUpperCase()},
    );
    return _asMap(res.data);
  }

  Future<Map<String, dynamic>> sendAadhaarOtp({
    required String aadhaarNumber,
    required String frontImageUrl,
    required String backImageUrl,
  }) async {
    if (_isWidgetTest) return {'challengeId': 'test-aadhaar-challenge'};
    final res = await _client.post<dynamic>(
      '/api/v1/vendor/kyc/aadhaar/otp/send',
      data: {
        'aadhaarNumber': aadhaarNumber,
        'frontImageUrl': frontImageUrl,
        'backImageUrl': backImageUrl,
      },
    );
    return _asMap(res.data);
  }

  Future<Map<String, dynamic>> verifyAadhaarOtp({
    required String challengeId,
    required String aadhaarNumber,
    required String otp,
  }) async {
    if (_isWidgetTest) return {'aadhaarVerified': true};
    final res = await _client.post<dynamic>(
      '/api/v1/vendor/kyc/aadhaar/otp/verify',
      data: {
        'challengeId': challengeId,
        'aadhaarNumber': aadhaarNumber,
        'otp': otp,
      },
    );
    return _asMap(res.data);
  }

  Future<Map<String, dynamic>> saveBusinessDocument({
    required String documentType,
    String? ownershipType,
    required String fileUrl,
    String? fileKey,
    String? fileName,
  }) async {
    if (_isWidgetTest) return {'documentType': documentType};
    final res = await _client.put<dynamic>(
      '/api/v1/vendor/onboarding/documents',
      data: {
        'documentType': documentType,
        if (ownershipType != null) 'ownershipType': ownershipType,
        'fileUrl': fileUrl,
        if (fileKey != null) 'fileKey': fileKey,
        if (fileName != null) 'fileName': fileName,
      },
    );
    return _asMap(res.data);
  }

  Future<Map<String, dynamic>> saveOnboardingBankDetails({
    required String bankName,
    required String accountHolderName,
    required String accountNumber,
    required String confirmAccountNumber,
    required String ifscCode,
  }) async {
    if (_isWidgetTest) return {'bankName': bankName};
    final res = await _client.put<dynamic>(
      '/api/v1/vendor/onboarding/bank-details',
      data: {
        'bankName': bankName,
        'accountHolderName': accountHolderName,
        'accountNumber': accountNumber,
        'confirmAccountNumber': confirmAccountNumber,
        'ifscCode': ifscCode.trim().toUpperCase(),
      },
    );
    return _asMap(res.data);
  }

  Future<Map<String, dynamic>> getOnboardingSummary() async {
    final res = await _client.get<dynamic>('/api/v1/vendor/onboarding/summary');
    return _asMap(res.data);
  }

  Future<Map<String, dynamic>> submitOnboarding() async {
    if (_isWidgetTest) return {'onboardingStatus': 'PENDING_REVIEW'};
    final res = await _client.post<dynamic>(
      '/api/v1/vendor/onboarding/submit',
      data: {'agreedToTerms': true},
    );
    return _asMap(res.data);
  }

  Future<Map<String, dynamic>> getVerificationFixes() async {
    final res = await _client.get<dynamic>(
      '/api/v1/vendor/onboarding/verification-fixes',
    );
    return _asMap(res.data);
  }

  // ---------------------------------------------------------------------------
  // 3. Dashboard & Real-Time Alerts
  // ---------------------------------------------------------------------------

  Future<Map<String, dynamic>> getDashboard({String period = 'today'}) async {
    final res = await _client.get<dynamic>(
      '/api/v1/vendor/dashboard',
      queryParameters: {'period': period},
    );
    return _asMap(res.data);
  }

  Future<Map<String, dynamic>> setStoreOnlineStatus(bool isOnline) async {
    final res = await _client.patch<dynamic>(
      '/api/v1/vendor/store/status',
      data: {'isOnline': isOnline},
    );
    return _asMap(res.data);
  }

  Future<List<Map<String, dynamic>>> getPendingOrderAlerts() async {
    final res = await _client.get<dynamic>(
      '/api/v1/vendor/orders/pending-alerts',
    );
    final body = _asMap(res.data);
    final list = body['orders'] as List<dynamic>? ?? const [];
    return list.map((e) => _asMap(e)).toList();
  }

  // ---------------------------------------------------------------------------
  // 4. Orders, Packing, Handover & Support
  // ---------------------------------------------------------------------------

  Future<Map<String, dynamic>> listOrders({
    String status = 'all',
    String? q,
    String sortBy = 'newest',
    List<String>? categories,
    String? payment,
    int page = 1,
    int limit = 20,
  }) async {
    final res = await _client.get<dynamic>(
      '/api/v1/vendor/orders',
      queryParameters: {
        'status': status,
        if (q != null && q.isNotEmpty) 'q': q,
        'sortBy': sortBy,
        if (categories != null && categories.isNotEmpty)
          'categories': categories.join(','),
        if (payment != null) 'payment': payment,
        'page': page,
        'limit': limit,
      },
    );
    return _asMap(res.data);
  }

  Future<Map<String, dynamic>> getOrderDetails(String orderId) async {
    final res = await _client.get<dynamic>('/api/v1/vendor/orders/$orderId');
    return _asMap(res.data);
  }

  Future<Map<String, dynamic>> acceptOrder(
    String orderId, {
    int prepTimeMinutes = 15,
  }) async {
    final res = await _client.post<dynamic>(
      '/api/v1/vendor/orders/$orderId/accept',
      data: {'prepTimeMinutes': prepTimeMinutes},
    );
    return _asMap(res.data);
  }

  Future<Map<String, dynamic>> rejectOrder(
    String orderId, {
    required String reason,
    String? note,
  }) async {
    final res = await _client.post<dynamic>(
      '/api/v1/vendor/orders/$orderId/reject',
      data: {
        'reason': reason,
        if (note != null && note.isNotEmpty) 'note': note,
      },
    );
    return _asMap(res.data);
  }

  Future<Map<String, dynamic>> updateOrderPacking(
    String orderId, {
    String? itemId,
    bool? isPacked,
    bool? selectAll,
  }) async {
    final res = await _client.patch<dynamic>(
      '/api/v1/vendor/orders/$orderId/packing',
      data: {
        if (itemId != null) 'itemId': itemId,
        if (isPacked != null) 'isPacked': isPacked,
        if (selectAll != null) 'selectAll': selectAll,
      },
    );
    return _asMap(res.data);
  }

  Future<Map<String, dynamic>> markOrderReady(String orderId) async {
    final res = await _client.post<dynamic>(
      '/api/v1/vendor/orders/$orderId/ready',
    );
    return _asMap(res.data);
  }

  Future<Map<String, dynamic>> handoverOrder(
    String orderId, {
    required String otp,
  }) async {
    final res = await _client.post<dynamic>(
      '/api/v1/vendor/orders/$orderId/handover',
      data: {'otp': otp},
    );
    return _asMap(res.data);
  }

  Future<Map<String, dynamic>> getOrderInvoice(String orderId) async {
    final res = await _client.get<dynamic>(
      '/api/v1/vendor/orders/$orderId/invoice',
    );
    return _asMap(res.data);
  }

  Future<Map<String, dynamic>> reportSupportIssue({
    String? orderId,
    required String issueType,
    required String description,
  }) async {
    if (_isWidgetTest) return {'issueId': 'test-issue-1', 'status': 'OPEN'};
    final res = await _client.post<dynamic>(
      '/api/v1/vendor/support/issues',
      data: {
        if (orderId != null) 'orderId': orderId,
        'issueType': issueType,
        'description': description,
      },
    );
    return _asMap(res.data);
  }

  // ---------------------------------------------------------------------------
  // 5. Inventory & Products
  // ---------------------------------------------------------------------------

  Future<Map<String, dynamic>> getInventoryMetrics() async {
    final res = await _client.get<dynamic>('/api/v1/vendor/inventory/metrics');
    return _asMap(res.data);
  }

  Future<Map<String, dynamic>> listProducts({
    String filter = 'all',
    String? q,
    int page = 1,
    int limit = 20,
  }) async {
    final res = await _client.get<dynamic>(
      '/api/v1/vendor/products',
      queryParameters: {
        'filter': filter,
        if (q != null && q.isNotEmpty) 'q': q,
        'page': page,
        'limit': limit,
      },
    );
    return _asMap(res.data);
  }

  Future<Map<String, dynamic>> lookupBarcode(String code) async {
    final res = await _client.get<dynamic>(
      '/api/v1/vendor/products/barcode/${Uri.encodeComponent(code)}',
    );
    return _asMap(res.data);
  }

  Future<Map<String, dynamic>> createProduct(Map<String, dynamic> payload) async {
    if (_isWidgetTest) return {'product': payload};
    final res = await _client.post<dynamic>(
      '/api/v1/vendor/products',
      data: payload,
    );
    return _asMap(res.data);
  }

  Future<Map<String, dynamic>> updateProduct(
    String productId,
    Map<String, dynamic> payload,
  ) async {
    final res = await _client.put<dynamic>(
      '/api/v1/vendor/products/$productId',
      data: payload,
    );
    return _asMap(res.data);
  }

  Future<Map<String, dynamic>> setProductStatus(
    String productId,
    bool isAvailable,
  ) async {
    final res = await _client.patch<dynamic>(
      '/api/v1/vendor/products/$productId/status',
      data: {'isAvailable': isAvailable},
    );
    return _asMap(res.data);
  }

  Future<Map<String, dynamic>> deleteProduct(String productId) async {
    final res = await _client.delete<dynamic>(
      '/api/v1/vendor/products/$productId',
    );
    return _asMap(res.data);
  }

  Future<Map<String, dynamic>> adjustStock(
    String productId, {
    required String adjustmentType,
    required int quantity,
    required String reason,
    String? expiryDate,
  }) async {
    final res = await _client.post<dynamic>(
      '/api/v1/vendor/products/$productId/stock',
      data: {
        'adjustmentType': adjustmentType,
        'quantity': quantity,
        'reason': reason,
        if (expiryDate != null) 'expiryDate': expiryDate,
      },
    );
    return _asMap(res.data);
  }

  Future<Map<String, dynamic>> bulkUpdateStock({
    required List<Map<String, dynamic>> items,
    String? note,
  }) async {
    final res = await _client.post<dynamic>(
      '/api/v1/vendor/inventory/bulk-stock',
      data: {
        'items': items,
        if (note != null && note.isNotEmpty) 'note': note,
      },
    );
    return _asMap(res.data);
  }

  Future<Map<String, dynamic>> getStockHistory(
    String productId, {
    String period = '30d',
    int page = 1,
    int limit = 20,
  }) async {
    final res = await _client.get<dynamic>(
      '/api/v1/vendor/products/$productId/stock-history',
      queryParameters: {'period': period, 'page': page, 'limit': limit},
    );
    return _asMap(res.data);
  }

  Future<Map<String, dynamic>> updateAlertSettings(
    Map<String, dynamic> payload,
  ) async {
    final res = await _client.put<dynamic>(
      '/api/v1/vendor/inventory/alert-settings',
      data: payload,
    );
    return _asMap(res.data);
  }

  // ---------------------------------------------------------------------------
  // 6. Earnings, Settlements & Withdrawals
  // ---------------------------------------------------------------------------

  Future<Map<String, dynamic>> getEarningsSummary({
    String? startDate,
    String? endDate,
  }) async {
    final res = await _client.get<dynamic>(
      '/api/v1/vendor/earnings/summary',
      queryParameters: {
        if (startDate != null) 'startDate': startDate,
        if (endDate != null) 'endDate': endDate,
      },
    );
    return _asMap(res.data);
  }

  Future<Map<String, dynamic>> getEarningsBreakdown({
    String? startDate,
    String? endDate,
  }) async {
    final res = await _client.get<dynamic>(
      '/api/v1/vendor/earnings/breakdown',
      queryParameters: {
        if (startDate != null) 'startDate': startDate,
        if (endDate != null) 'endDate': endDate,
      },
    );
    return _asMap(res.data);
  }

  Future<Map<String, dynamic>> listEarningsTransactions({
    String type = 'all',
    String? startDate,
    String? endDate,
    int page = 1,
    int limit = 20,
  }) async {
    final res = await _client.get<dynamic>(
      '/api/v1/vendor/earnings/transactions',
      queryParameters: {
        'type': type,
        if (startDate != null) 'startDate': startDate,
        if (endDate != null) 'endDate': endDate,
        'page': page,
        'limit': limit,
      },
    );
    return _asMap(res.data);
  }

  Future<Map<String, dynamic>> getTransactionDetail(String transactionId) async {
    final res = await _client.get<dynamic>(
      '/api/v1/vendor/earnings/transactions/$transactionId',
    );
    return _asMap(res.data);
  }

  Future<Map<String, dynamic>> downloadEarningsStatement({
    String? startDate,
    String? endDate,
  }) async {
    if (_isWidgetTest) {
      return {
        'period': {'startDate': startDate, 'endDate': endDate},
        'format': 'json',
        'transactionsCount': 4,
        'netEarnings': 896,
      };
    }
    final res = await _client.get<dynamic>(
      '/api/v1/vendor/earnings/statements/download',
      queryParameters: {
        if (startDate != null) 'startDate': startDate,
        if (endDate != null) 'endDate': endDate,
      },
    );
    return _asMap(res.data);
  }

  Future<Map<String, dynamic>> listSettlements({
    String status = 'all',
    int page = 1,
    int limit = 20,
  }) async {
    final res = await _client.get<dynamic>(
      '/api/v1/vendor/settlements',
      queryParameters: {'status': status, 'page': page, 'limit': limit},
    );
    return _asMap(res.data);
  }

  Future<Map<String, dynamic>> getSettlementDetails(String settlementId) async {
    final res = await _client.get<dynamic>(
      '/api/v1/vendor/settlements/$settlementId',
    );
    return _asMap(res.data);
  }

  Future<Map<String, dynamic>> requestWithdrawal({
    required double amount,
    required String bankAccountId,
    String? idempotencyKey,
  }) async {
    if (_isWidgetTest) return {'withdrawalId': 'test-wd-1', 'status': 'REQUEST_SENT'};
    final res = await _client.post<dynamic>(
      '/api/v1/vendor/withdrawals',
      data: {
        'amount': amount,
        'bankAccountId': bankAccountId,
        if (idempotencyKey != null) 'idempotencyKey': idempotencyKey,
      },
    );
    return _asMap(res.data);
  }

  Future<Map<String, dynamic>> getWithdrawalStatus(String withdrawalId) async {
    final res = await _client.get<dynamic>(
      '/api/v1/vendor/withdrawals/$withdrawalId/status',
    );
    return _asMap(res.data);
  }

  // ---------------------------------------------------------------------------
  // 7. Analytics & Product Insights
  // ---------------------------------------------------------------------------

  Future<Map<String, dynamic>> getSalesOverview({
    String dateRange = 'last_7_days',
    String metric = 'revenue',
  }) async {
    final res = await _client.get<dynamic>(
      '/api/v1/vendor/analytics/sales/overview',
      queryParameters: {'dateRange': dateRange, 'metric': metric},
    );
    return _asMap(res.data);
  }

  Future<Map<String, dynamic>> getSalesProducts({
    String dateRange = 'last_7_days',
    int page = 1,
    int limit = 20,
  }) async {
    final res = await _client.get<dynamic>(
      '/api/v1/vendor/analytics/sales/products',
      queryParameters: {'dateRange': dateRange, 'page': page, 'limit': limit},
    );
    return _asMap(res.data);
  }

  Future<Map<String, dynamic>> getSalesOrders({
    String dateRange = 'last_7_days',
    int page = 1,
    int limit = 20,
  }) async {
    final res = await _client.get<dynamic>(
      '/api/v1/vendor/analytics/sales/orders',
      queryParameters: {'dateRange': dateRange, 'page': page, 'limit': limit},
    );
    return _asMap(res.data);
  }

  Future<Map<String, dynamic>> getRevenueAnalytics({
    String dateRange = 'last_7_days',
  }) async {
    final res = await _client.get<dynamic>(
      '/api/v1/vendor/analytics/revenue',
      queryParameters: {'dateRange': dateRange},
    );
    return _asMap(res.data);
  }

  Future<Map<String, dynamic>> getProductInsights(
    String productId, {
    String dateRange = 'last_7_days',
  }) async {
    final res = await _client.get<dynamic>(
      '/api/v1/vendor/analytics/products/$productId/insights',
      queryParameters: {'dateRange': dateRange},
    );
    return _asMap(res.data);
  }

  Future<Map<String, dynamic>> getProductStockMovement(
    String productId, {
    String dateRange = 'last_7_days',
  }) async {
    final res = await _client.get<dynamic>(
      '/api/v1/vendor/analytics/products/$productId/stock-movement',
      queryParameters: {'dateRange': dateRange},
    );
    return _asMap(res.data);
  }

  Future<Map<String, dynamic>> getProductOrderDistribution(
    String productId, {
    String dateRange = 'last_7_days',
  }) async {
    final res = await _client.get<dynamic>(
      '/api/v1/vendor/analytics/products/$productId/order-distribution',
      queryParameters: {'dateRange': dateRange},
    );
    return _asMap(res.data);
  }

  Future<Map<String, dynamic>> getProductCustomerDemand(
    String productId, {
    String dateRange = 'last_7_days',
  }) async {
    final res = await _client.get<dynamic>(
      '/api/v1/vendor/analytics/products/$productId/customer-demand',
      queryParameters: {'dateRange': dateRange},
    );
    return _asMap(res.data);
  }

  // ---------------------------------------------------------------------------
  // 8. Promotions
  // ---------------------------------------------------------------------------

  Future<Map<String, dynamic>> getPromotionsSummary() async {
    final res = await _client.get<dynamic>('/api/v1/vendor/promotions/summary');
    return _asMap(res.data);
  }

  Future<Map<String, dynamic>> listPromotions({
    String status = 'all',
    int page = 1,
    int limit = 20,
  }) async {
    final res = await _client.get<dynamic>(
      '/api/v1/vendor/promotions',
      queryParameters: {'status': status, 'page': page, 'limit': limit},
    );
    return _asMap(res.data);
  }

  Future<Map<String, dynamic>> getApplicablePromotionTargets({
    required String type,
    String? search,
  }) async {
    final res = await _client.get<dynamic>(
      '/api/v1/vendor/promotions/applicable-targets',
      queryParameters: {
        'type': type,
        if (search != null && search.isNotEmpty) 'search': search,
      },
    );
    return _asMap(res.data);
  }

  Future<Map<String, dynamic>> estimatePromotionImpact(
    Map<String, dynamic> payload,
  ) async {
    final res = await _client.post<dynamic>(
      '/api/v1/vendor/promotions/estimate-impact',
      data: payload,
    );
    return _asMap(res.data);
  }

  Future<Map<String, dynamic>> createPromotion(
    Map<String, dynamic> payload,
  ) async {
    if (_isWidgetTest) return {'promotion': payload};
    final res = await _client.post<dynamic>(
      '/api/v1/vendor/promotions',
      data: payload,
    );
    return _asMap(res.data);
  }

  Future<Map<String, dynamic>> updatePromotion(
    String promotionId,
    Map<String, dynamic> payload,
  ) async {
    final res = await _client.put<dynamic>(
      '/api/v1/vendor/promotions/$promotionId',
      data: payload,
    );
    return _asMap(res.data);
  }

  Future<Map<String, dynamic>> updatePromotionStatus(
    String promotionId,
    String status,
  ) async {
    final res = await _client.patch<dynamic>(
      '/api/v1/vendor/promotions/$promotionId/status',
      data: {'status': status},
    );
    return _asMap(res.data);
  }

  Future<Map<String, dynamic>> deletePromotion(String promotionId) async {
    final res = await _client.delete<dynamic>(
      '/api/v1/vendor/promotions/$promotionId',
    );
    return _asMap(res.data);
  }

  Future<Map<String, dynamic>> getPromotionPerformance(
    String promotionId,
  ) async {
    final res = await _client.get<dynamic>(
      '/api/v1/vendor/promotions/$promotionId/performance',
    );
    return _asMap(res.data);
  }

  // ---------------------------------------------------------------------------
  // 9. Profile, Store Business Details, Bank Accounts, Notifications & FAQs
  // ---------------------------------------------------------------------------

  Future<Map<String, dynamic>> getProfile() async {
    final res = await _client.get<dynamic>('/api/v1/vendor/profile');
    return _asMap(res.data);
  }

  Future<Map<String, dynamic>> updateProfile({
    required String ownerName,
    required String storeName,
    String? phone,
    String? email,
    String? avatarUrl,
  }) async {
    if (_isWidgetTest) return {'ownerName': ownerName, 'storeName': storeName};
    final res = await _client.patch<dynamic>(
      '/api/v1/vendor/profile',
      data: {
        'ownerName': ownerName,
        'storeName': storeName,
        if (phone != null && phone.isNotEmpty) 'phone': phone,
        if (email != null && email.isNotEmpty) 'email': email,
        if (avatarUrl != null && avatarUrl.isNotEmpty) 'avatarUrl': avatarUrl,
      },
    );
    return _asMap(res.data);
  }

  Future<Map<String, dynamic>> getStoreBusinessDetails() async {
    final res = await _client.get<dynamic>(
      '/api/v1/vendor/store/business-details',
    );
    return _asMap(res.data);
  }

  Future<Map<String, dynamic>> updateStoreBusinessDetails(
    Map<String, dynamic> payload,
  ) async {
    final res = await _client.patch<dynamic>(
      '/api/v1/vendor/store/business-details',
      data: payload,
    );
    return _asMap(res.data);
  }

  Future<List<Map<String, dynamic>>> getBankAccounts() async {
    final res = await _client.get<dynamic>('/api/v1/vendor/bank-accounts');
    final body = _asMap(res.data);
    final list = body['bankAccounts'] as List<dynamic>? ?? const [];
    return list.map((e) => _asMap(e)).toList();
  }

  Future<Map<String, dynamic>> upsertBankAccount({
    required String bankName,
    required String accountHolderName,
    required String accountNumber,
    required String confirmAccountNumber,
    required String ifscCode,
  }) async {
    if (_isWidgetTest) return {'bankName': bankName};
    final res = await _client.put<dynamic>(
      '/api/v1/vendor/bank-accounts',
      data: {
        'bankName': bankName,
        'accountHolderName': accountHolderName,
        'accountNumber': accountNumber,
        'confirmAccountNumber': confirmAccountNumber,
        'ifscCode': ifscCode.trim().toUpperCase(),
      },
    );
    return _asMap(res.data);
  }

  Future<Map<String, dynamic>> getNotifications({
    int page = 1,
    int limit = 20,
  }) async {
    final res = await _client.get<dynamic>(
      '/api/v1/vendor/notifications',
      queryParameters: {'page': page, 'limit': limit},
    );
    return _asMap(res.data);
  }

  Future<Map<String, dynamic>> markAllNotificationsRead() async {
    final res = await _client.patch<dynamic>(
      '/api/v1/vendor/notifications/read-all',
    );
    return _asMap(res.data);
  }

  Future<Map<String, dynamic>> getNotificationPreferences() async {
    final res = await _client.get<dynamic>(
      '/api/v1/vendor/notifications/preferences',
    );
    return _asMap(res.data);
  }

  Future<Map<String, dynamic>> updateNotificationPreferences(
    Map<String, dynamic> payload,
  ) async {
    final res = await _client.patch<dynamic>(
      '/api/v1/vendor/notifications/preferences',
      data: payload,
    );
    return _asMap(res.data);
  }

  Future<Map<String, dynamic>> getSupportFaqs() async {
    final res = await _client.get<dynamic>('/api/v1/vendor/support/faqs');
    return _asMap(res.data);
  }
}
