import 'package:shared_preferences/shared_preferences.dart';

/// Persistent auth & session metadata storage for the Vendor App.
class VendorTokenStorage {
  VendorTokenStorage._();

  static final VendorTokenStorage instance = VendorTokenStorage._();

  static const _kAccessToken = 'vendor_access_token';
  static const _kRefreshToken = 'vendor_refresh_token';
  static const _kUserId = 'vendor_user_id';
  static const _kOnboardingStatus = 'vendor_onboarding_status';

  String? _cachedAccessToken;
  String? _cachedRefreshToken;

  Future<String?> getAccessToken() async {
    if (_cachedAccessToken != null) return _cachedAccessToken;
    final prefs = await SharedPreferences.getInstance();
    _cachedAccessToken = prefs.getString(_kAccessToken);
    return _cachedAccessToken;
  }

  Future<String?> getRefreshToken() async {
    if (_cachedRefreshToken != null) return _cachedRefreshToken;
    final prefs = await SharedPreferences.getInstance();
    _cachedRefreshToken = prefs.getString(_kRefreshToken);
    return _cachedRefreshToken;
  }

  Future<String?> getUserId() async {
    final prefs = await SharedPreferences.getInstance();
    return prefs.getString(_kUserId);
  }

  Future<String?> getOnboardingStatus() async {
    final prefs = await SharedPreferences.getInstance();
    return prefs.getString(_kOnboardingStatus);
  }

  Future<void> saveTokens(String accessToken, String refreshToken) async {
    _cachedAccessToken = accessToken;
    _cachedRefreshToken = refreshToken;
    final prefs = await SharedPreferences.getInstance();
    await prefs.setString(_kAccessToken, accessToken);
    await prefs.setString(_kRefreshToken, refreshToken);
  }

  Future<void> saveSessionMeta({
    required String userId,
    String? onboardingStatus,
  }) async {
    final prefs = await SharedPreferences.getInstance();
    await prefs.setString(_kUserId, userId);
    if (onboardingStatus != null) {
      await prefs.setString(_kOnboardingStatus, onboardingStatus);
    }
  }

  Future<void> clear() async {
    _cachedAccessToken = null;
    _cachedRefreshToken = null;
    final prefs = await SharedPreferences.getInstance();
    await prefs.remove(_kAccessToken);
    await prefs.remove(_kRefreshToken);
    await prefs.remove(_kUserId);
    await prefs.remove(_kOnboardingStatus);
  }
}
