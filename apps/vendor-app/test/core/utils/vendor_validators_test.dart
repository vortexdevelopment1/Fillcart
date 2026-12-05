import 'package:fillcart_vendor/core/utils/vendor_validators.dart';
import 'package:flutter_test/flutter_test.dart';

void main() {
  group('VendorValidators', () {
    test('validates 10-digit phone numbers', () {
      expect(VendorValidators.validatePhone10(''), isNotNull);
      expect(VendorValidators.validatePhone10('12345'), isNotNull);
      expect(VendorValidators.validatePhone10('9876543210'), isNull);
      expect(VendorValidators.validatePhone10('+91 98765 43210'), isNull);
      expect(VendorValidators.validatePhone10('', required: false), isNull);
    });

    test('validates OTP lengths', () {
      expect(VendorValidators.validateOtp('123', length: 4), isNotNull);
      expect(VendorValidators.validateOtp('1234', length: 4), isNull);
      expect(VendorValidators.validateOtp('123456', length: 6), isNull);
    });

    test('validates PAN, Aadhaar, Pin Code, IFSC, and Bank Account', () {
      expect(VendorValidators.validatePan('ABCDE1234F'), isNull);
      expect(VendorValidators.validatePan('12345'), isNotNull);
      expect(VendorValidators.validateAadhaar('1234 5678 9012'), isNull);
      expect(VendorValidators.validateAadhaar('1234'), isNotNull);
      expect(VendorValidators.validatePinCode('452010'), isNull);
      expect(VendorValidators.validatePinCode('45201'), isNotNull);
      expect(VendorValidators.validateIfsc('HDFC0000045'), isNull);
      expect(VendorValidators.validateIfsc('INVALID'), isNotNull);
      expect(VendorValidators.validateAccountNumber('40022002300312'), isNull);
      expect(VendorValidators.validateAccountNumber('1234'), isNotNull);
      expect(
        VendorValidators.validateConfirmAccountNumber('40022002300312', '40022002300312'),
        isNull,
      );
      expect(
        VendorValidators.validateConfirmAccountNumber('40022002300313', '40022002300312'),
        isNotNull,
      );
    });

    test('validates pricing, stock, withdrawal, and promotion discount', () {
      expect(VendorValidators.validateSellingPrice('68', mrpText: '72'), isNull);
      expect(VendorValidators.validateSellingPrice('80', mrpText: '72'), isNotNull);
      expect(VendorValidators.validateIntRange('10', fieldName: 'Stock', min: 0, max: 100), isNull);
      expect(VendorValidators.validateIntRange('-1', fieldName: 'Stock', min: 0, max: 100), isNotNull);
      expect(VendorValidators.validateWithdrawalAmount('500', availableBalance: 1000), isNull);
      expect(VendorValidators.validateWithdrawalAmount('400', availableBalance: 1000), isNotNull);
      expect(VendorValidators.validateWithdrawalAmount('1500', availableBalance: 1000), isNotNull);
      expect(VendorValidators.validatePromotionDiscount('25', isPercentage: true), isNull);
      expect(VendorValidators.validatePromotionDiscount('120', isPercentage: true), isNotNull);
      expect(VendorValidators.validatePromotionDiscount('120', isPercentage: false), isNull);
    });
  });
}
