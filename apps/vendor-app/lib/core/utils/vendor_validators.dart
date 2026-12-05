/// Centralized input validators aligned 1:1 with `@fillcart/validations`.
class VendorValidators {
  VendorValidators._();

  static final RegExp _phone10Regex = RegExp(r'^\d{10}$');
  static final RegExp _emailRegex = RegExp(
    r'^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$',
  );
  static final RegExp _pinCodeRegex = RegExp(r'^\d{6}$');
  static final RegExp _panRegex = RegExp(r'^[A-Z]{5}[0-9]{4}[A-Z]$');
  static final RegExp _aadhaarRegex = RegExp(r'^\d{12}$');
  static final RegExp _accountNumberRegex = RegExp(r'^\d{9,18}$');
  static final RegExp _ifscRegex = RegExp(r'^[A-Z]{4}0[A-Z0-9]{6}$');

  static String? validateRequiredText(
    String? value, {
    required String fieldName,
    int minLength = 2,
    int maxLength = 120,
  }) {
    final trimmed = (value ?? '').trim();
    if (trimmed.isEmpty) {
      return '$fieldName is required';
    }
    if (trimmed.length < minLength) {
      return '$fieldName must be at least $minLength characters';
    }
    if (trimmed.length > maxLength) {
      return '$fieldName must be at most $maxLength characters';
    }
    return null;
  }

  static String? validateOptionalText(
    String? value, {
    required String fieldName,
    int minLength = 1,
    int maxLength = 120,
  }) {
    final trimmed = (value ?? '').trim();
    if (trimmed.isEmpty) return null;
    if (trimmed.length < minLength) {
      return '$fieldName must be at least $minLength characters';
    }
    if (trimmed.length > maxLength) {
      return '$fieldName must be at most $maxLength characters';
    }
    return null;
  }

  static String? validatePhone10(String? value, {bool required = true}) {
    var digits = (value ?? '').replaceAll(RegExp(r'\s+'), '').trim();
    if (digits.startsWith('+91')) {
      digits = digits.substring(3);
    }
    if (digits.isEmpty) {
      return required ? 'Please enter a valid 10-digit mobile number' : null;
    }
    if (!_phone10Regex.hasMatch(digits)) {
      return 'Please enter a valid 10-digit mobile number';
    }
    return null;
  }

  static String? validateOtp(String? value, {int length = 4}) {
    final digits = (value ?? '').trim();
    if (digits.length != length || !RegExp('^\\d{$length}\$').hasMatch(digits)) {
      return 'Please enter the $length-digit OTP';
    }
    return null;
  }

  static String? validateEmail(String? value, {bool required = false}) {
    final trimmed = (value ?? '').trim();
    if (trimmed.isEmpty) {
      return required ? 'Email is required' : null;
    }
    if (!_emailRegex.hasMatch(trimmed)) {
      return 'Please enter a valid email address';
    }
    return null;
  }

  static String? validatePinCode(String? value) {
    final trimmed = (value ?? '').trim();
    if (trimmed.isEmpty) return 'Pin code is required';
    if (!_pinCodeRegex.hasMatch(trimmed)) {
      return 'Pin code must be exactly 6 digits';
    }
    return null;
  }

  static String? validatePan(String? value) {
    final normalized = (value ?? '').trim().toUpperCase();
    if (normalized.isEmpty) return 'PAN number is required';
    if (!_panRegex.hasMatch(normalized)) {
      return 'PAN must be in 10-character format (e.g. ABCDE1234F)';
    }
    return null;
  }

  static String? validateAadhaar(String? value) {
    final digits = (value ?? '').replaceAll(RegExp(r'\s+'), '').trim();
    if (digits.isEmpty) return 'Aadhaar number is required';
    if (!_aadhaarRegex.hasMatch(digits)) {
      return 'Aadhaar number must be exactly 12 digits';
    }
    return null;
  }

  static String? validateAccountNumber(String? value) {
    final digits = (value ?? '').replaceAll(RegExp(r'\s+'), '').trim();
    if (digits.isEmpty) return 'Account number is required';
    if (!_accountNumberRegex.hasMatch(digits)) {
      return 'Account number must be 9-18 digits';
    }
    return null;
  }

  static String? validateConfirmAccountNumber(
    String? value,
    String accountNumber,
  ) {
    final err = validateAccountNumber(value);
    if (err != null) return err;
    final cleanConfirm = (value ?? '').replaceAll(RegExp(r'\s+'), '').trim();
    final cleanAccount = accountNumber.replaceAll(RegExp(r'\s+'), '').trim();
    if (cleanConfirm != cleanAccount) {
      return 'Account numbers do not match';
    }
    return null;
  }

  static String? validateIfsc(String? value) {
    final normalized = (value ?? '').trim().toUpperCase();
    if (normalized.isEmpty) return 'IFSC code is required';
    if (!_ifscRegex.hasMatch(normalized)) {
      return 'Invalid IFSC code (e.g. HDFC0000045)';
    }
    return null;
  }

  static String? validatePositiveNumber(
    String? value, {
    required String fieldName,
    double min = 0.01,
    double? max,
  }) {
    final trimmed = (value ?? '').trim();
    if (trimmed.isEmpty) return '$fieldName is required';
    final parsed = double.tryParse(trimmed);
    if (parsed == null) return 'Enter a valid number for $fieldName';
    if (parsed < min) {
      return '$fieldName must be at least $min';
    }
    if (max != null && parsed > max) {
      return '$fieldName cannot exceed $max';
    }
    return null;
  }

  static String? validateSellingPrice(
    String? value, {
    required String mrpText,
  }) {
    final err = validatePositiveNumber(value, fieldName: 'Selling price');
    if (err != null) return err;
    final selling = double.parse(value!.trim());
    final mrp = double.tryParse(mrpText.trim());
    if (mrp != null && selling > mrp) {
      return 'Selling price cannot exceed MRP';
    }
    return null;
  }

  static String? validateIntRange(
    String? value, {
    required String fieldName,
    int min = 0,
    int max = 100000,
    bool required = true,
  }) {
    final trimmed = (value ?? '').trim();
    if (trimmed.isEmpty) {
      return required ? '$fieldName is required' : null;
    }
    final parsed = int.tryParse(trimmed);
    if (parsed == null) return '$fieldName must be a whole number';
    if (parsed < min) return '$fieldName must be at least $min';
    if (parsed > max) return '$fieldName cannot exceed $max';
    return null;
  }

  static String? validateWithdrawalAmount(
    String? value, {
    double min = 500,
    double max = 500000,
    double? availableBalance,
  }) {
    final trimmed = (value ?? '').trim();
    if (trimmed.isEmpty) return 'Withdrawal amount is required';
    final parsed = double.tryParse(trimmed);
    if (parsed == null) return 'Enter a valid withdrawal amount';
    if (parsed < min) {
      return 'Minimum withdrawal amount is ₹${min.toInt()}';
    }
    if (parsed > max) {
      return 'Maximum withdrawal amount is ₹${max.toInt()}';
    }
    if (availableBalance != null && parsed > availableBalance) {
      return 'Amount exceeds available balance (₹${availableBalance.toStringAsFixed(0)})';
    }
    return null;
  }

  static String? validatePromotionDiscount(
    String? value, {
    required bool isPercentage,
  }) {
    final trimmed = (value ?? '').trim();
    if (trimmed.isEmpty) return 'Discount value is required';
    final parsed = double.tryParse(trimmed);
    if (parsed == null || parsed <= 0) {
      return 'Discount value must be greater than 0';
    }
    if (isPercentage && parsed > 100) {
      return 'Percentage discount cannot exceed 100%';
    }
    return null;
  }

  static String? validateDateString(
    String? value, {
    required String fieldName,
    bool required = false,
  }) {
    final trimmed = (value ?? '').trim();
    if (trimmed.isEmpty) {
      return required ? '$fieldName is required' : null;
    }
    final parsed = parseFlexibleDate(trimmed);
    if (parsed == null) {
      return 'Enter a valid date (DD/MM/YYYY)';
    }
    return null;
  }

  static DateTime? parseFlexibleDate(String raw) {
    final trimmed = raw.trim();
    final iso = DateTime.tryParse(trimmed);
    if (iso != null) return iso;

    final slashMatch = RegExp(r'^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$').firstMatch(trimmed);
    if (slashMatch != null) {
      final day = int.parse(slashMatch.group(1)!);
      final month = int.parse(slashMatch.group(2)!);
      final year = int.parse(slashMatch.group(3)!);
      if (month < 1 || month > 12 || day < 1 || day > 31) return null;
      final dt = DateTime(year, month, day);
      if (dt.year == year && dt.month == month && dt.day == day) {
        return dt;
      }
    }
    return null;
  }
}
