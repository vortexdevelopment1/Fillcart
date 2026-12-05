import 'package:fillcart_vendor/core/network/vendor_api_service.dart';
import 'package:fillcart_vendor/features/earnings/presentation/widgets/earnings_period_dropdown.dart';
import 'package:flutter/material.dart';
import 'package:flutter_svg/flutter_svg.dart';
import 'package:fillcart_vendor/core/constants/app_assets.dart';
import 'package:fillcart_vendor/features/earnings/presentation/screens/earning_details_screen.dart';
import 'package:fillcart_vendor/features/earnings/presentation/screens/payout_settlement_screen.dart';
import 'package:fillcart_vendor/features/earnings/presentation/screens/transactions_screen.dart';
import 'package:fillcart_vendor/features/earnings/presentation/screens/withdraw_earnings_screen.dart';
import 'package:fillcart_vendor/features/navigation/presentation/screens/main_vendor_screen.dart';
import 'package:fillcart_vendor/features/profile/presentation/screens/contact_support_screen.dart';

/// Vendor Earnings Main Screen (Bottom Navigation Tab & Standalone Screen).
/// Matches Figma Image 1 design.
class VendorEarningsScreen extends StatefulWidget {
  const VendorEarningsScreen({
    super.key,
    this.onBackToHome,
  });

  final VoidCallback? onBackToHome;

  @override
  State<VendorEarningsScreen> createState() => _VendorEarningsScreenState();
}

class _VendorEarningsScreenState extends State<VendorEarningsScreen> {
  static const Color brandLime = Color(0xFFD4FA62);
  static const Color darkHeroBg = Color(0xFF0F172A);
  static const Color textBlack = Color(0xFF111827);
  static const Color textMuted = Color(0xFF6B7280);
  static const Color borderColor = Color(0xFFE5E7EB);

  String _selectedPeriod = 'week';
  double _salesAmount = 24560;
  int _ordersCount = 24;
  double _avgOrderValue = 520;
  double _payoutDue = 9860;

  @override
  void initState() {
    super.initState();
    _loadSummary();
  }

  Future<void> _loadSummary() async {
    try {
      final range = EarningsPeriodHelper.rangeFor(_selectedPeriod);
      final res = await VendorApiService.instance.getEarningsSummary(
        startDate: DateTime(range.start.year, range.start.month, range.start.day)
            .toUtc()
            .toIso8601String(),
        endDate: DateTime(range.end.year, range.end.month, range.end.day, 23, 59, 59)
            .toUtc()
            .toIso8601String(),
      );
      if (!mounted || res.isEmpty) return;
      final sales = (res['totalEarnings'] as num?)?.toDouble() ??
          (res['todaysSales'] as num?)?.toDouble() ??
          0;
      final orders = (res['ordersCount'] as num?)?.toInt() ?? 0;
      final avg = (res['avgOrderValue'] as num?)?.toDouble() ?? 0;
      final due = (res['availableToWithdraw'] as num?)?.toDouble() ?? 0;
      if (sales > 0 || orders > 0 || due > 0) {
        setState(() {
          _salesAmount = sales;
          _ordersCount = orders;
          _avgOrderValue = avg;
          _payoutDue = due;
        });
      }
    } catch (_) {
      // Keep demo figures when offline
    }
  }

  Future<void> _onPeriodChanged(String period) async {
    if (period == _selectedPeriod) return;
    setState(() {
      _selectedPeriod = period;
      if (period == 'month') {
        _salesAmount = 98240;
        _ordersCount = 168;
        _avgOrderValue = 585;
        _payoutDue = 24560;
      } else {
        _salesAmount = 24560;
        _ordersCount = 24;
        _avgOrderValue = 520;
        _payoutDue = 9860;
      }
    });
    await _loadSummary();
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: const Color(0xFFF0F0F0),
      appBar: AppBar(
        backgroundColor: Colors.transparent,
        elevation: 0,
        scrolledUnderElevation: 0,
        toolbarHeight: 52,
        leadingWidth: 52,
        centerTitle: true,
        leading: Padding(
          padding: const EdgeInsets.only(left: 16),
          child: Center(
            child: Container(
              width: 36,
              height: 36,
              child: IconButton(
                key: const Key('earnings_back_button'),
                padding: EdgeInsets.zero,
                constraints: const BoxConstraints(),
                icon: SvgPicture.asset(
                  AppAssets.svgBackArrow,
                  width: 20,
                  height: 20,
                  colorFilter: const ColorFilter.mode(
                    Color(0xFF111827),
                    BlendMode.srcIn,
                  ),
                ),
                onPressed: () {
                  if (Navigator.of(context).canPop()) {
                    Navigator.of(context).pop();
                  } else if (widget.onBackToHome != null) {
                    widget.onBackToHome!();
                  } else {
                    Navigator.of(context).pushAndRemoveUntil(
                      MaterialPageRoute<void>(
                        builder: (_) => const MainVendorScreen(initialIndex: 0),
                      ),
                      (route) => false,
                    );
                  }
                },
              ),
            ),
          ),
        ),
        title: const Text(
          'Earnings',
          style: TextStyle(
            fontFamily: 'Inter',
            fontSize: 20,
            fontWeight: FontWeight.w600,
            color: textBlack,
            height: 28 / 20,
            letterSpacing: 0,
          ),
        ),
      ),
      body: SafeArea(
        child: SingleChildScrollView(
          padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 8),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              // 1. Date Range Filter Pill
              _buildDateFilterPill(context),
              const SizedBox(height: 16),

              // 2. Dark Hero Card: Today's sales
              _buildTodaySalesHeroCard(),
              const SizedBox(height: 16),

              // 3. Available to withdraw & Pending Card
              _buildWithdrawStatusCard(context),
              const SizedBox(height: 24),

              // 4. Section: Manage earnings
              const Text(
                'Manage earnings',
                style: TextStyle(
                  fontFamily: 'Inter',
                  fontSize: 16,
                  fontWeight: FontWeight.w700,
                  color: textBlack,
                ),
              ),
              const SizedBox(height: 12),

              // 5. Manage earnings menu list
              _buildManageEarningsList(context),
              const SizedBox(height: 24),
            ],
          ),
        ),
      ),
    );
  }

  Widget _buildDateFilterPill(BuildContext context) {
    return EarningsPeriodDropdown(
      selectedPeriod: _selectedPeriod,
      onChanged: _onPeriodChanged,
      calendarAsset: AppAssets.svgEarningCalendar,
    );
  }

  Widget _buildTodaySalesHeroCard() {
    return Container(
      width: double.infinity,
      padding: const EdgeInsets.all(20),
      decoration: BoxDecoration(
        color: darkHeroBg,
        borderRadius: BorderRadius.circular(20),
        boxShadow: [
          BoxShadow(
            color: Colors.black.withValues(alpha: 0.08),
            blurRadius: 10,
            offset: const Offset(0, 4),
          ),
        ],
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          // Row 1: Label + Badge
          Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              Text(
                _selectedPeriod == 'month'
                    ? "This month's sales"
                    : "This week's sales",
                style: const TextStyle(
                  fontFamily: 'Inter',
                  fontSize: 13.5,
                  fontWeight: FontWeight.w400,
                  color: Colors.white70,
                ),
              ),
              Container(
                padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 5),
                decoration: BoxDecoration(
                  color: brandLime,
                  borderRadius: BorderRadius.circular(16),
                ),
                child: const Text(
                  '+8% vs yesterday',
                  style: TextStyle(
                    fontFamily: 'Inter',
                    fontSize: 12,
                    fontWeight: FontWeight.w700,
                    color: textBlack,
                  ),
                ),
              ),
            ],
          ),
          const SizedBox(height: 6),

          // Row 2: Sales Amount
          Text(
            EarningsPeriodHelper.formatInr(_salesAmount),
            style: const TextStyle(
              fontFamily: 'Inter',
              fontSize: 34,
              fontWeight: FontWeight.w800,
              color: Colors.white,
              letterSpacing: -0.5,
            ),
          ),
          const SizedBox(height: 12),

          // Row 3: Neon Wave Line Chart
          SizedBox(
            height: 48,
            width: double.infinity,
            child: CustomPaint(
              painter: _SalesWaveLinePainter(),
            ),
          ),
          const SizedBox(height: 14),

          // Row 4: 3 Sub-stat Metrics
          Row(
            children: [
              Expanded(
                child: _buildSubStatTile('$_ordersCount', 'Orders'),
              ),
              const SizedBox(width: 8),
              Expanded(
                child: _buildSubStatTile(
                  EarningsPeriodHelper.formatInr(_avgOrderValue),
                  'Avg. order',
                ),
              ),
              const SizedBox(width: 8),
              Expanded(
                child: _buildSubStatTile(
                  EarningsPeriodHelper.formatInr(_payoutDue),
                  'Payout due',
                ),
              ),
            ],
          ),
        ],
      ),
    );
  }

  Widget _buildSubStatTile(String value, String label) {
    return Container(
      padding: const EdgeInsets.symmetric(vertical: 12, horizontal: 8),
      decoration: BoxDecoration(
        color: Colors.white.withValues(alpha: 0.08),
        borderRadius: BorderRadius.circular(14),
      ),
      child: Column(
        children: [
          Text(
            value,
            style: const TextStyle(
              fontFamily: 'Inter',
              fontSize: 17,
              fontWeight: FontWeight.w700,
              color: Colors.white,
            ),
          ),
          const SizedBox(height: 3),
          Text(
            label,
            style: const TextStyle(
              fontFamily: 'Inter',
              fontSize: 11.5,
              fontWeight: FontWeight.w400,
              color: Colors.white60,
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildWithdrawStatusCard(BuildContext context) {
    return Container(
      width: double.infinity,
      padding: const EdgeInsets.all(18),
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(20),
        border: Border.all(color: borderColor),
        boxShadow: [
          BoxShadow(
            color: Colors.black.withValues(alpha: 0.02),
            blurRadius: 6,
            offset: const Offset(0, 2),
          ),
        ],
      ),
      child: Column(
        children: [
          // Available to withdraw & Pending Row
          const Row(
            children: [
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      'Available to withdraw',
                      style: TextStyle(
                        fontFamily: 'Inter',
                        fontSize: 13,
                        fontWeight: FontWeight.w400,
                        color: textMuted,
                      ),
                    ),
                    SizedBox(height: 4),
                    Text(
                      '₹8,700',
                      style: TextStyle(
                        fontFamily: 'Inter',
                        fontSize: 22,
                        fontWeight: FontWeight.w800,
                        color: textBlack,
                      ),
                    ),
                  ],
                ),
              ),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      'Pending',
                      style: TextStyle(
                        fontFamily: 'Inter',
                        fontSize: 13,
                        fontWeight: FontWeight.w400,
                        color: textMuted,
                      ),
                    ),
                    SizedBox(height: 4),
                    Text(
                      '₹2,400',
                      style: TextStyle(
                        fontFamily: 'Inter',
                        fontSize: 22,
                        fontWeight: FontWeight.w800,
                        color: textBlack,
                      ),
                    ),
                  ],
                ),
              ),
            ],
          ),
          const SizedBox(height: 16),

          // Two Action Buttons Row
          Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              Flexible(
                child: FittedBox(
                  fit: BoxFit.scaleDown,
                  child: SizedBox(
                    height: 42,
                    child: ElevatedButton(
                      onPressed: () {
                        Navigator.of(context).push(
                          MaterialPageRoute<void>(
                            builder: (_) => const PayoutSettlementScreen(),
                          ),
                        );
                      },
                      style: ElevatedButton.styleFrom(
                        backgroundColor: const Color(0xFF000000),
                        foregroundColor: Colors.white,
                        elevation: 0,
                        minimumSize: Size.zero,
                        tapTargetSize: MaterialTapTargetSize.shrinkWrap,
                        padding: const EdgeInsets.symmetric(horizontal: 16),
                        side: const BorderSide(
                          color: Color(0xFF000000),
                          width: 1,
                        ),
                        shape: RoundedRectangleBorder(
                          borderRadius: BorderRadius.circular(12),
                        ),
                      ),
                      child: const Text(
                        'View Payouts',
                        style: TextStyle(
                          fontFamily: 'Inter',
                          fontSize: 13,
                          fontWeight: FontWeight.w600,
                          color: Colors.white,
                        ),
                      ),
                    ),
                  ),
                ),
              ),
              const SizedBox(width: 2),
              Flexible(
                child: FittedBox(
                  fit: BoxFit.scaleDown,
                  child: SizedBox(
                    height: 42,
                    child: ElevatedButton(
                      onPressed: () {
                        Navigator.of(context).push(
                          MaterialPageRoute<void>(
                            builder: (_) => const WithdrawEarningsScreen(),
                          ),
                        );
                      },
                      style: ElevatedButton.styleFrom(
                        backgroundColor: const Color(0xFFC8F169),
                        foregroundColor: const Color(0xFF000000),
                        elevation: 0,
                        minimumSize: Size.zero,
                        tapTargetSize: MaterialTapTargetSize.shrinkWrap,
                        padding: const EdgeInsets.symmetric(horizontal: 8),
                        side: const BorderSide(
                          color: Color(0xFFC8F169),
                          width: 1,
                        ),
                        shape: RoundedRectangleBorder(
                          borderRadius: BorderRadius.circular(12),
                        ),
                      ),
                      child: const Row(
                        mainAxisAlignment: MainAxisAlignment.center,
                        mainAxisSize: MainAxisSize.min,
                        children: [
                          Text(
                            'Withdraw Earnings',
                            style: TextStyle(
                              fontFamily: 'Inter',
                              fontSize: 13,
                              fontWeight: FontWeight.w700,
                              color: Color(0xFF000000),
                            ),
                          ),
                          SizedBox(width: 8),
                          Icon(
                            Icons.arrow_forward,
                            size: 16,
                            color: Color(0xFF000000),
                          ),
                        ],
                      ),
                    ),
                  ),
                ),
              ),
            ],
          ),
        ],
      ),
    );
  }

  Widget _buildManageEarningsList(BuildContext context) {
    final items = [
      _ManageItem(
        iconAsset: AppAssets.svgEarningDetails,
        fallbackIcon: Icons.account_balance_wallet_outlined,
        title: 'Earning details',
        subtitle: 'Sales, commissions & deductions',
        onTap: () {
          Navigator.of(context).push(
            MaterialPageRoute<void>(
              builder: (_) => const EarningDetailsScreen(),
            ),
          );
        },
      ),
      _ManageItem(
        iconAsset: AppAssets.svgTransaction,
        fallbackIcon: Icons.swap_horiz,
        title: 'Transactions',
        subtitle: 'Order wise earnings',
        onTap: () {
          Navigator.of(context).push(
            MaterialPageRoute<void>(
              builder: (_) => const TransactionsScreen(),
            ),
          );
        },
      ),
      _ManageItem(
        iconAsset: AppAssets.svgSettlement,
        fallbackIcon: Icons.account_balance,
        title: 'Payout & settlements',
        subtitle: 'Weekly settlement & history',
        onTap: () {
          Navigator.of(context).push(
            MaterialPageRoute<void>(
              builder: (_) => const PayoutSettlementScreen(),
            ),
          );
        },
      ),
      _ManageItem(
        iconAsset: AppAssets.svgStatement,
        fallbackIcon: Icons.description_outlined,
        title: 'Statements',
        subtitle: 'Download weekly/monthly reports',
        onTap: () {
          ScaffoldMessenger.of(context).showSnackBar(
            const SnackBar(
              content: Text('Preparing weekly statements for download...'),
              duration: Duration(seconds: 2),
            ),
          );
        },
      ),
      _ManageItem(
        iconAsset: AppAssets.svgContactSupport,
        fallbackIcon: Icons.headset_mic_outlined,
        title: 'Support',
        subtitle: 'Get help with your earnings',
        onTap: () {
          Navigator.of(context).push(
            MaterialPageRoute<void>(
              builder: (_) => const ContactSupportScreen(),
            ),
          );
        },
      ),
    ];

    return Container(
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(20),
        border: Border.all(color: borderColor),
        boxShadow: [
          BoxShadow(
            color: Colors.black.withValues(alpha: 0.02),
            blurRadius: 6,
            offset: const Offset(0, 2),
          ),
        ],
      ),
      child: Column(
        children: [
          for (int i = 0; i < items.length; i++) ...[
            InkWell(
              onTap: items[i].onTap,
              borderRadius: BorderRadius.vertical(
                top: i == 0 ? const Radius.circular(20) : Radius.zero,
                bottom: i == items.length - 1 ? const Radius.circular(20) : Radius.zero,
              ),
              child: Padding(
                padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 14),
                child: Row(
                  children: [
                    SvgPicture.asset(
                      items[i].iconAsset,
                      width: 22,
                      height: 22,
                      colorFilter: const ColorFilter.mode(textBlack, BlendMode.srcIn),
                      errorBuilder: (context, error, stackTrace) => Icon(
                        items[i].fallbackIcon,
                        size: 22,
                        color: textBlack,
                      ),
                    ),
                    const SizedBox(width: 14),
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(
                            items[i].title,
                            style: const TextStyle(
                              fontFamily: 'Inter',
                              fontSize: 15,
                              fontWeight: FontWeight.w600,
                              color: textBlack,
                            ),
                          ),
                          const SizedBox(height: 2),
                          Text(
                            items[i].subtitle,
                            style: const TextStyle(
                              fontFamily: 'Inter',
                              fontSize: 12.5,
                              fontWeight: FontWeight.w400,
                              color: textMuted,
                            ),
                          ),
                        ],
                      ),
                    ),
                    const Icon(
                      Icons.chevron_right,
                      size: 20,
                      color: Color(0xFF9CA3AF),
                    ),
                  ],
                ),
              ),
            ),
            if (i < items.length - 1)
              const Divider(
                height: 1,
                thickness: 1,
                indent: 52,
                endIndent: 16,
                color: Color(0xFFF3F4F6),
              ),
          ],
        ],
      ),
    );
  }
}

class _ManageItem {
  const _ManageItem({
    required this.iconAsset,
    required this.fallbackIcon,
    required this.title,
    required this.subtitle,
    required this.onTap,
  });

  final String iconAsset;
  final IconData fallbackIcon;
  final String title;
  final String subtitle;
  final VoidCallback onTap;
}

/// Custom painter for the neon green sales wave line chart in the hero card.
class _SalesWaveLinePainter extends CustomPainter {
  @override
  void paint(Canvas canvas, Size size) {
    final strokePaint = Paint()
      ..color = const Color(0xFFD4FA62)
      ..style = PaintingStyle.stroke
      ..strokeWidth = 2.8
      ..strokeCap = StrokeCap.round
      ..strokeJoin = StrokeJoin.round;

    final dotPaint = Paint()
      ..color = const Color(0xFFD4FA62)
      ..style = PaintingStyle.fill;

    final path = Path();
    path.moveTo(0, size.height * 0.85);

    // Smooth wave shape matching Image 1
    path.cubicTo(
      size.width * 0.15,
      size.height * 0.70,
      size.width * 0.20,
      size.height * 0.65,
      size.width * 0.32,
      size.height * 0.75,
    );
    path.cubicTo(
      size.width * 0.45,
      size.height * 0.85,
      size.width * 0.52,
      size.height * 0.65,
      size.width * 0.65,
      size.height * 0.55,
    );
    path.cubicTo(
      size.width * 0.75,
      size.height * 0.48,
      size.width * 0.82,
      size.height * 0.62,
      size.width * 0.98,
      size.height * 0.35,
    );

    canvas.drawPath(path, strokePaint);

    // Glowing endpoint dot
    canvas.drawCircle(Offset(size.width * 0.98, size.height * 0.35), 4.5, dotPaint);
  }

  @override
  bool shouldRepaint(covariant CustomPainter oldDelegate) => false;
}
