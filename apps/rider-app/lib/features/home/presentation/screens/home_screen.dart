import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:go_router/go_router.dart';
import 'package:google_fonts/google_fonts.dart';

import '../../../navigation/presentation/widgets/rider_bottom_nav_bar.dart';
import '../../../orders/controllers/multi_order_flow_controller.dart';
import '../../../orders/domain/models/multi_order_batch.dart';
import '../../../orders/presentation/widgets/multi_order_controller_scope.dart';
import '../../../profile/bloc/profile_bloc.dart';
import '../widgets/multi_order_assignment_card.dart';
import '../widgets/rider_online_toggle_bar.dart';
import '../widgets/today_earnings_bar.dart';

/// New Rider Home Screen / No Orders Empty State (Figma Node 1045:3648).
///
/// Figma Specifications (360 x 800 px):
/// - Background: #F3F4E5
/// - Header Container: 360 x 217 px with gradient (#FFE700 -> #FFF48C -> #FFF8B0 -> #FFFFFF)
/// - Status Bar spacer: 48 px
/// - Profile Row (1470:54670): 328 x 42 px at x=16, y=64
///   - Avatar: 36 x 36 px circular
///   - Name: "Virat kholi (khachedu)" (Poppins Medium 14 px, #080808)
///   - Location: "London" (Poppins Regular 12 px, #0A0A0A)
///   - Notification bell: 24 x 24 px
/// - Online / Offline toggle bar (1470:54683 / 153:1171): 328 x 36 px
/// - Today's Earnings bar (1048:14779): 328 x 40 px, #C1FE03
/// - Empty state container (1076:14670): 328 x 348 px
///   - Illustration container (1076:14258): 328 x 254 px (placeholder pending asset export)
///   - Text container (1070:14256): 315 x 68 px
///     - Title (1070:14253): "No Delivery Requests Yet" (Poppins SemiBold 16 px, #1B1C17)
///     - Subtitle (1070:14255): "Stay online and ready. We’ll notify you as soon as a delivery request  comes."
///       (Poppins Regular 12 px, #777980, literal double space preserved)
/// - Bottom Navigation Bar (1359:19422): 360 x 68 px fixed at bottom with Home tab active
class HomeScreen extends StatefulWidget {
  final bool showBottomNavBar;

  const HomeScreen({
    super.key,
    this.showBottomNavBar = true,
  });

  @override
  State<HomeScreen> createState() => _HomeScreenState();
}

class _HomeScreenState extends State<HomeScreen> {
  MultiOrderFlowController? _controller;
  Timer? _countdownTimer;
  bool _isOnline = true;
  bool _hasRedirectedToActiveBatch = false;
  bool _hasScheduledCleanInstallProvision = false;

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    final scoped = MultiOrderControllerScope.maybeOf(context);
    if (!identical(_controller, scoped)) {
      _controller?.removeListener(_onControllerChanged);
      _controller = scoped;
      _controller?.addListener(_onControllerChanged);
      if (_controller != null && !_controller!.isRestored) {
        unawaited(_controller!.restoreState());
      }
    }
    _syncWithController();
  }

  @override
  void dispose() {
    _stopCountdownTimer();
    _controller?.removeListener(_onControllerChanged);
    super.dispose();
  }

  void _onControllerChanged() {
    if (!mounted) return;
    _syncWithController();
    setState(() {});
  }

  void _syncWithController() {
    final controller = _controller;
    if (controller == null || !controller.isRestored) {
      return;
    }

    if (!controller.hasPersistedState && !_hasScheduledCleanInstallProvision) {
      _hasScheduledCleanInstallProvision = true;
      WidgetsBinding.instance.addPostFrameCallback((_) {
        if (!mounted) return;
        controller.provisionCleanInstallAssignmentIfNeeded();
      });
      return;
    }

    if (controller.hasActiveBatch) {
      _stopCountdownTimer();
      if (!_hasRedirectedToActiveBatch) {
        _hasRedirectedToActiveBatch = true;
        WidgetsBinding.instance.addPostFrameCallback((_) {
          if (mounted) {
            context.go('/multi-order');
          }
        });
      }
      return;
    }

    final shouldRunCountdown =
        controller.isOnline &&
        controller.batch.batchStatus == MultiOrderBatchStatus.assigned &&
        !controller.isAssignmentExpired;

    if (shouldRunCountdown) {
      _startCountdownTimer();
    } else {
      if (controller.batch.batchStatus == MultiOrderBatchStatus.assigned &&
          controller.isAssignmentExpired) {
        WidgetsBinding.instance.addPostFrameCallback((_) {
          if (mounted) {
            controller.checkAssignmentExpiry();
          }
        });
      }
      _stopCountdownTimer();
    }
  }

  void _startCountdownTimer() {
    if (_countdownTimer != null) return;
    _countdownTimer = Timer.periodic(const Duration(seconds: 1), (_) {
      if (!mounted) {
        _stopCountdownTimer();
        return;
      }
      final controller = _controller;
      if (controller == null) {
        _stopCountdownTimer();
        return;
      }
      controller.checkAssignmentExpiry();
      if (!controller.isOnline ||
          controller.batch.batchStatus != MultiOrderBatchStatus.assigned ||
          controller.isAssignmentExpired) {
        _stopCountdownTimer();
      }
      setState(() {});
    });
  }

  void _stopCountdownTimer() {
    _countdownTimer?.cancel();
    _countdownTimer = null;
  }

  bool _handleOnlineToggleAttempt(bool targetOnline) {
    final controller = _controller;
    if (controller == null) {
      setState(() => _isOnline = targetOnline);
      return true;
    }
    final allowed = controller.setOnlineStatus(targetOnline);
    if (!allowed) {
      final message =
          controller.lastErrorMessage ??
          'Cannot go offline during an active delivery.';
      ScaffoldMessenger.of(context)
        ..hideCurrentSnackBar()
        ..showSnackBar(SnackBar(content: Text(message)));
      return false;
    }
    return true;
  }

  void _handleAcceptSwipe(MultiOrderFlowController controller) {
    final accepted = controller.acceptAssignment();
    if (accepted && mounted) {
      _stopCountdownTimer();
      context.go('/multi-order');
    }
  }

  void _handleReject(MultiOrderFlowController controller) {
    _stopCountdownTimer();
    final rejected = controller.rejectAssignment();
    if (rejected && mounted) {
      context.go('/order-rejected');
    }
  }

  @override
  Widget build(BuildContext context) {
    final controller = _controller;
    final onlineValue = controller?.isOnline ?? _isOnline;
    final isRestored = controller?.isRestored ?? true;
    final showPendingAssignment =
        controller != null &&
        isRestored &&
        controller.isOnline &&
        controller.batch.batchStatus == MultiOrderBatchStatus.assigned &&
        !controller.isAssignmentExpired;
    final showRestorationLoading =
        controller != null &&
        (!isRestored ||
            (isRestored && controller.hasActiveBatch) ||
            (isRestored && !controller.hasPersistedState));

    return Scaffold(
      backgroundColor: const Color(0xFFF3F4E5),
      bottomNavigationBar: widget.showBottomNavBar
          ? const RiderBottomNavBar(selectedIndex: 0)
          : null,
      body: Column(
        children: [
          // 1. Header Section with Gradient (360 x 217 px)
          Container(
            width: double.infinity,
            decoration: BoxDecoration(
              gradient: LinearGradient(
                begin: Alignment.topCenter,
                end: Alignment.bottomCenter,
                colors: onlineValue
                    ? const [
                        Color(0xFFFFE700),
                        Color(0xFFFFF48C),
                        Color(0xFFFFF8B0),
                        Color(0xFFFFFFFF),
                      ]
                    : const [
                        Color(0xFFD9DAD7),
                        Color(0xFFE7E8E5),
                        Color(0xFFF3F4F1),
                        Color(0xFFFFFFFF),
                      ],
                stops: const [0.0198, 0.325, 0.864, 0.996],
              ),
            ),
            child: SafeArea(
              bottom: false,
              child: Padding(
                padding: const EdgeInsets.symmetric(horizontal: 16.0),
                child: Column(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    const SizedBox(height: 8),

                    // Profile Row: 328 x 42 px
                    SizedBox(
                      height: 42,
                      child: Row(
                        mainAxisAlignment: MainAxisAlignment.spaceBetween,
                        children: [
                          // Left: Avatar + Name & Location (tap opens Profile)
                          Expanded(
                            child: InkWell(
                              key: const Key('home_profile_button'),
                              onTap: () {
                                try {
                                  GoRouter.of(context).push('/profile');
                                } catch (_) {}
                              },
                              borderRadius: BorderRadius.circular(12),
                              child: Row(
                                children: [
                                  Container(
                                    width: 36,
                                    height: 36,
                                    decoration: BoxDecoration(
                                      shape: BoxShape.circle,
                                      color: const Color(0xFFF0F0F0),
                                      border: Border.all(
                                        color: const Color(0x22000000),
                                        width: 1,
                                      ),
                                    ),
                                  ),
                                  const SizedBox(width: 8),
                                  Expanded(
                                    child: Builder(
                                      builder: (context) {
                                        String riderName =
                                            'Virat kohli (khachedu)';
                                        String riderAddress = 'London';
                                        try {
                                          final profile = context
                                              .watch<ProfileBloc>()
                                              .state
                                              .profile;
                                          riderName = profile.fullName;
                                          riderAddress = profile.address;
                                        } catch (_) {}
                                        return Column(
                                          crossAxisAlignment:
                                              CrossAxisAlignment.start,
                                          mainAxisAlignment:
                                              MainAxisAlignment.center,
                                          children: [
                                            Text(
                                              riderName,
                                              key: const Key('home_rider_name'),
                                              maxLines: 1,
                                              overflow: TextOverflow.ellipsis,
                                              style: GoogleFonts.poppins(
                                                fontSize: 14,
                                                fontWeight: FontWeight.w500,
                                                color: const Color(0xFF080808),
                                              ),
                                            ),
                                            Text(
                                              riderAddress,
                                              key: const Key(
                                                'home_rider_location',
                                              ),
                                              maxLines: 1,
                                              overflow: TextOverflow.ellipsis,
                                              style: GoogleFonts.poppins(
                                                fontSize: 12,
                                                fontWeight: FontWeight.w400,
                                                color: const Color(0xFF0A0A0A),
                                              ),
                                            ),
                                          ],
                                        );
                                      },
                                    ),
                                  ),
                                ],
                              ),
                            ),
                          ),

                          // Right: Notification Bell (24 x 24 px)
                          InkWell(
                            key: const Key('home_notification_button'),
                            onTap: () {
                              context.push('/notifications');
                            },
                            borderRadius: BorderRadius.circular(12),
                            child: Padding(
                              padding: const EdgeInsets.all(4.0),
                              child: Image.asset(
                                'assets/icons/home_notification.png',
                                width: 24,
                                height: 24,
                                fit: BoxFit.contain,
                              ),
                            ),
                          ),
                        ],
                      ),
                    ),

                    const SizedBox(height: 12),

                    // Online / Offline Toggle Bar (328 x 36 px)
                    RiderOnlineToggleBar(
                      initialOnline: onlineValue,
                      onToggleAttempt: _handleOnlineToggleAttempt,
                    ),

                    const SizedBox(height: 8),

                    // Today's Earnings Bar (328 x 40 px)
                    const TodayEarningsBar(amount: 0),

                    const SizedBox(height: 12),
                  ],
                ),
              ),
            ),
          ),

          // 2. Body: Restoration Gate / Pending Assignment Card / Empty State
          Expanded(
            child: showRestorationLoading
                ? const Center(
                    child: CircularProgressIndicator(
                      key: Key('home_restoration_loader'),
                    ),
                  )
                : SingleChildScrollView(
                    physics: const ClampingScrollPhysics(),
                    child: Padding(
                      padding: const EdgeInsets.symmetric(horizontal: 16.0),
                      child: !onlineValue
                          ? const _HomeOfflineEmptyView()
                          : showPendingAssignment
                              ? Column(
                                  children: [
                                    const SizedBox(height: 16),
                                    MultiOrderAssignmentCard(
                                      batch: controller.batch,
                                      remainingSeconds:
                                          controller.remainingAssignmentSeconds,
                                      onAcceptSwipe: () =>
                                          _handleAcceptSwipe(controller),
                                      onReject: () => _handleReject(controller),
                                    ),
                                    const SizedBox(height: 24),
                                  ],
                                )
                              : Column(
                              mainAxisAlignment: MainAxisAlignment.center,
                              children: [
                                const SizedBox(height: 16),

                                // Dimensionally accurate illustration (328 x 254 px)
                                Image.asset(
                                  'assets/images/rider_scooter_empty.png',
                                  key: const Key('home_scooter_illustration'),
                                  width: 328,
                                  height: 254,
                                  fit: BoxFit.contain,
                                ),

                                const SizedBox(height: 16),

                                // Title & Subtitle Container (315 x 68 px)
                                SizedBox(
                                  width: 315,
                                  child: Column(
                                    children: [
                                      Text(
                                        'No Delivery Requests Yet',
                                        key: const Key('home_empty_title'),
                                        textAlign: TextAlign.center,
                                        style: GoogleFonts.poppins(
                                          fontSize: 16,
                                          fontWeight: FontWeight.w600,
                                          height: 1.5,
                                          color: const Color(0xFF1B1C17),
                                        ),
                                      ),
                                      const SizedBox(height: 8),
                                      Text(
                                        'Stay online and ready. We’ll notify you as soon as a delivery request  comes.',
                                        key: const Key('home_empty_subtitle'),
                                        textAlign: TextAlign.center,
                                        style: GoogleFonts.poppins(
                                          fontSize: 12,
                                          fontWeight: FontWeight.w400,
                                          height: 1.5,
                                          color: const Color(0xFF777980),
                                        ),
                                      ),
                                    ],
                                  ),
                                ),

                                const SizedBox(height: 24),
                              ],
                            ),
                    ),
                  ),
          ),
        ],
      ),
    );
  }
}

class _HomeOfflineEmptyView extends StatelessWidget {
  const _HomeOfflineEmptyView();

  @override
  Widget build(BuildContext context) {
    return Padding(
      key: const Key('home_offline_empty_view'),
      padding: const EdgeInsets.symmetric(vertical: 56),
      child: Column(
        mainAxisAlignment: MainAxisAlignment.center,
        children: [
          SizedBox(
            width: 140,
            height: 74,
            child: CustomPaint(
              painter: _OfflineWifiPainter(),
            ),
          ),
          const SizedBox(height: 8),
          Container(
            height: 54,
            padding: const EdgeInsets.fromLTRB(10, 8, 18, 8),
            decoration: BoxDecoration(
              color: const Color(0xFFE5E3DD),
              borderRadius: BorderRadius.circular(28),
              border: Border.all(
                color: const Color(0xFFC8C5BE),
                width: 2,
              ),
              boxShadow: const [
                BoxShadow(
                  color: Color(0x1F000000),
                  blurRadius: 6,
                  offset: Offset(0, 3),
                ),
              ],
            ),
            child: Row(
              mainAxisSize: MainAxisSize.min,
              children: [
                Container(
                  width: 36,
                  height: 36,
                  decoration: const BoxDecoration(
                    color: Color(0xFF838383),
                    shape: BoxShape.circle,
                    boxShadow: [
                      BoxShadow(
                        color: Color(0x29000000),
                        blurRadius: 4,
                        offset: Offset(0, 2),
                      ),
                    ],
                  ),
                ),
                const SizedBox(width: 12),
                Text(
                  'OFFLINE',
                  style: GoogleFonts.poppins(
                    fontSize: 18,
                    fontWeight: FontWeight.w700,
                    letterSpacing: 0.4,
                    color: const Color(0xFF7D7D7D),
                  ),
                ),
              ],
            ),
          ),
          const SizedBox(height: 22),
          SizedBox(
            width: 270,
            child: Text(
              'Go online to start receiving delivery requests and earning.',
              key: const Key('home_offline_message'),
              textAlign: TextAlign.center,
              style: GoogleFonts.poppins(
                fontSize: 14,
                fontWeight: FontWeight.w400,
                height: 1.45,
                color: const Color(0xFF3A3A36),
              ),
            ),
          ),
        ],
      ),
    );
  }
}

class _OfflineWifiPainter extends CustomPainter {
  @override
  void paint(Canvas canvas, Size size) {
    final center = Offset(size.width / 2, size.height * 0.85);
    final arcPaint = Paint()
      ..color = const Color(0xFF939393)
      ..style = PaintingStyle.stroke
      ..strokeWidth = 9
      ..strokeCap = StrokeCap.round;

    canvas.drawArc(
      Rect.fromCircle(center: center, radius: 56),
      -2.32,
      1.50,
      false,
      arcPaint,
    );
    canvas.drawArc(
      Rect.fromCircle(center: center, radius: 36),
      -2.28,
      1.42,
      false,
      arcPaint,
    );

    final xCenter = Offset(size.width / 2, size.height * 0.72);
    final xShadowPaint = Paint()
      ..color = const Color(0xFFD08D13)
      ..style = PaintingStyle.stroke
      ..strokeWidth = 8.5
      ..strokeCap = StrokeCap.round;
    final xPaint = Paint()
      ..color = const Color(0xFFF6B728)
      ..style = PaintingStyle.stroke
      ..strokeWidth = 7.5
      ..strokeCap = StrokeCap.round;

    const r = 10.0;
    canvas.drawLine(
      xCenter + const Offset(-r, -r + 2),
      xCenter + const Offset(r, r + 2),
      xShadowPaint,
    );
    canvas.drawLine(
      xCenter + const Offset(r, -r + 2),
      xCenter + const Offset(-r, r + 2),
      xShadowPaint,
    );
    canvas.drawLine(
      xCenter + const Offset(-r, -r),
      xCenter + const Offset(r, r),
      xPaint,
    );
    canvas.drawLine(
      xCenter + const Offset(r, -r),
      xCenter + const Offset(-r, r),
      xPaint,
    );
  }

  @override
  bool shouldRepaint(covariant CustomPainter oldDelegate) => false;
}
