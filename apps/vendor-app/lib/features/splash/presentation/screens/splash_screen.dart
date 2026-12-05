import 'dart:async';
import 'package:fillcart_vendor/core/constants/app_assets.dart';
import 'package:fillcart_vendor/core/network/token_storage.dart';
import 'package:fillcart_vendor/core/network/vendor_api_service.dart';
import 'package:fillcart_vendor/core/utils/runtime_env.dart';
import 'package:fillcart_vendor/features/authentication/presentation/screens/business_information_screen.dart';
import 'package:fillcart_vendor/features/authentication/presentation/screens/verification_fixes_screen.dart';
import 'package:fillcart_vendor/features/authentication/presentation/screens/verification_in_progress_screen.dart';
import 'package:fillcart_vendor/features/navigation/presentation/screens/main_vendor_screen.dart';
import 'package:fillcart_vendor/features/onboarding/onboarding.dart';
import 'package:flutter/material.dart';

/// Splash Screen for the Fillcart Vendor Mobile Application.
///
/// Displays the official centered Fillcart logo with a clean white backdrop,
/// matching the authoritative mobile design specifications.
class SplashScreen extends StatefulWidget {
  const SplashScreen({
    super.key,
    this.duration = const Duration(seconds: 2),
    this.nextScreen,
    this.onFinish,
  });

  /// Duration before navigating to the next screen or invoking [onFinish].
  final Duration duration;

  /// Optional destination screen to navigate to after [duration] elapses.
  /// Defaults to [OnboardingScreen].
  final Widget? nextScreen;

  /// Optional custom callback invoked when splash display duration elapses.
  /// If provided, default navigation is bypassed.
  final VoidCallback? onFinish;

  @override
  State<SplashScreen> createState() => _SplashScreenState();
}

class _SplashScreenState extends State<SplashScreen> {
  Timer? _timer;

  @override
  void initState() {
    super.initState();
    _startTimer();
  }

  void _startTimer() {
    _timer = Timer(widget.duration, _onTimerElapsed);
  }

  Future<void> _onTimerElapsed() async {
    if (!mounted) return;

    if (widget.onFinish != null) {
      widget.onFinish!();
      return;
    }

    if (widget.nextScreen != null) {
      Navigator.of(context).pushReplacement(
        MaterialPageRoute<void>(builder: (_) => widget.nextScreen!),
      );
      return;
    }

    Widget destination = const OnboardingScreen();
    if (!isFlutterTest) {
      try {
        final token = await VendorTokenStorage.instance.getAccessToken();
        if (token != null && token.isNotEmpty) {
          final statusRes = await VendorApiService.instance.getOnboardingStatus();
          final status = statusRes['onboardingStatus'] as String?;
          if (status == 'APPROVED') {
            destination = const MainVendorScreen();
          } else if (status == 'PENDING_REVIEW') {
            destination = const VerificationInProgressScreen();
          } else if (status == 'REJECTED') {
            destination = const VerificationFixesScreen();
          } else {
            destination = const BusinessInformationScreen();
          }
        }
      } catch (_) {
        destination = const OnboardingScreen();
      }
    }

    if (!mounted) return;
    Navigator.of(context).pushReplacement(
      MaterialPageRoute<void>(builder: (_) => destination),
    );
  }

  @override
  void dispose() {
    _timer?.cancel();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final screenWidth = MediaQuery.sizeOf(context).width;
    // Proportional sizing matching the 192px / 360px (~53%) design ratio,
    // clamped between 160.0 and 240.0 for tablets and small devices.
    final logoSize = (screenWidth * 0.53).clamp(160.0, 240.0);

    return Scaffold(
      backgroundColor: Colors.white,
      body: SafeArea(
        child: Center(
          child: Image.asset(
            AppAssets.splashLogo,
            width: logoSize,
            height: logoSize,
            fit: BoxFit.contain,
            errorBuilder: (context, error, stackTrace) {
              // If Flutter's asset manifest has not re-bundled yet during hot reload,
              // seamlessly render the authentic splash_logo.png from embedded bytes.
              return Image.memory(
                AppAssets.splashLogoBytes,
                width: logoSize,
                height: logoSize,
                fit: BoxFit.contain,
              );
            },
          ),
        ),
      ),
    );
  }
}
