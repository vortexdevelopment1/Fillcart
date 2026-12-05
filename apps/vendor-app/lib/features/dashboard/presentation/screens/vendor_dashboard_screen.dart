import 'dart:async';
import 'package:dio/dio.dart';
import 'package:fillcart_shared/fillcart_shared.dart';
import 'package:fillcart_vendor/core/network/vendor_api_client.dart';
import 'package:fillcart_vendor/core/network/vendor_api_service.dart';
import 'package:flutter/material.dart';
import 'package:flutter_svg/flutter_svg.dart';
import 'package:fillcart_vendor/core/constants/app_assets.dart';
import 'package:fillcart_vendor/core/widgets/vendor_toggle_switch.dart';
import 'package:fillcart_vendor/features/dashboard/presentation/widgets/new_order_waiting_popup.dart';
import 'package:fillcart_vendor/features/notifications/presentation/screens/notification_screen.dart';
import 'package:fillcart_vendor/features/analytics/revenue_analytics/presentation/screens/revenue_analytics_screen.dart';
import 'package:fillcart_vendor/features/order_flow/presentation/screens/order_details_screen.dart';
import 'package:fillcart_vendor/features/order_flow/presentation/screens/order_packing_status_screen.dart';
import 'package:fillcart_vendor/features/order_flow/presentation/screens/order_ready_for_pickup_screen.dart';
import 'package:fillcart_vendor/features/order_management/models/vendor_order_model.dart';
import 'package:fillcart_vendor/features/order_management/presentation/screens/vendor_orders_screen.dart';
import 'package:fillcart_vendor/features/product_insights/presentation/screens/product_insights_screen.dart';
import 'package:fillcart_vendor/features/promotions/presentation/screens/promotions_screen.dart';
import 'package:fillcart_vendor/features/sales&analystics/presentation/screens/sales_analytics_screen.dart';

/// Vendor Dashboard Screen (Home Tab) displaying store status, sales metrics,
/// incoming orders flow, and store management shortcuts.
class VendorDashboardScreen extends StatefulWidget {
  const VendorDashboardScreen({
    super.key,
    this.initialShowNewOrderPopup = false,
  });

  final bool initialShowNewOrderPopup;

  @override
  State<VendorDashboardScreen> createState() => _VendorDashboardScreenState();
}

class _VendorDashboardScreenState extends State<VendorDashboardScreen> {
  late bool _showNewOrderPopup;
  bool _isStoreOnline = true;
  final String _selectedPeriod = 'Today';
  String _storeName = 'Rahul Mart';
  String _closingTime = '9:00 PM';
  double _totalSales = 12480;
  double _growthPercent = 8;
  int _ordersCount = 24;
  double _avgOrderValue = 520;
  double _payoutDue = 9860;
  int _newOrdersCount = 3;
  int _packingOrdersCount = 5;
  int _readyOrdersCount = 2;
  StreamSubscription<VendorSseEvent>? _sseSubscription;
  CancelToken? _sseCancelToken;

  @override
  void initState() {
    super.initState();
    _showNewOrderPopup = widget.initialShowNewOrderPopup;
    _loadDashboard();
    _startOrderStream();
  }

  @override
  void dispose() {
    _sseSubscription?.cancel();
    _sseCancelToken?.cancel();
    super.dispose();
  }

  Future<void> _loadDashboard() async {
    try {
      final data = await VendorApiService.instance.getDashboard(period: 'today');
      if (!mounted) return;
      final store = data['store'] as Map<String, dynamic>? ?? const {};
      final sales = data['salesMetrics'] as Map<String, dynamic>? ?? const {};
      final counts = data['orderCounts'] as Map<String, dynamic>? ?? const {};
      setState(() {
        _storeName = (store['storeName'] ?? _storeName).toString();
        _isStoreOnline = (store['isOnline'] as bool?) ?? _isStoreOnline;
        _closingTime = (store['closingTime'] ?? _closingTime).toString();
        _totalSales = (sales['totalSales'] as num?)?.toDouble() ?? _totalSales;
        _growthPercent = (sales['growthPercent'] as num?)?.toDouble() ?? _growthPercent;
        _ordersCount = (sales['ordersCount'] as num?)?.toInt() ?? _ordersCount;
        _avgOrderValue = (sales['avgOrderValue'] as num?)?.toDouble() ?? _avgOrderValue;
        _payoutDue = (sales['payoutDue'] as num?)?.toDouble() ?? _payoutDue;
        _newOrdersCount = (counts['newOrdersCount'] as num?)?.toInt() ?? _newOrdersCount;
        _packingOrdersCount = (counts['packingOrdersCount'] as num?)?.toInt() ?? _packingOrdersCount;
        _readyOrdersCount = (counts['readyOrdersCount'] as num?)?.toInt() ?? _readyOrdersCount;
      });
    } catch (_) {
      // Keep UI responsive when offline or unauthenticated in widget tests
    }
  }

  void _startOrderStream() {
    _sseCancelToken = CancelToken();
    _sseSubscription = VendorApiClient.instance
        .streamOrderEvents(cancelToken: _sseCancelToken)
        .listen(
      (evt) {
        if (!mounted) return;
        if (evt.event == 'order.created') {
          setState(() {
            _showNewOrderPopup = true;
            _newOrdersCount++;
          });
          _loadDashboard();
        } else if (evt.event == 'order.updated' ||
            evt.event == 'order.cancelled' ||
            evt.event == 'store.status_changed') {
          _loadDashboard();
        } else if (evt.event == 'connected') {
          final orders = (evt.data['data'] as Map<String, dynamic>?)?['orders'] as List<dynamic>?;
          if (orders != null && orders.isNotEmpty) {
            setState(() => _showNewOrderPopup = true);
          }
        }
      },
      onError: (_) {
        // Silently ignore SSE reconnect failures in offline/test mode
      },
    );
  }

  Future<void> _toggleStoreStatus(bool val) async {
    final prev = _isStoreOnline;
    setState(() => _isStoreOnline = val);
    try {
      await VendorApiService.instance.setStoreOnlineStatus(val);
    } on FCNetworkException catch (e) {
      if (!mounted) return;
      setState(() => _isStoreOnline = prev);
      ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(e.message)));
    } catch (_) {
      if (!mounted) return;
      setState(() => _isStoreOnline = prev);
    }
  }

  @override
  Widget build(BuildContext context) {
    const brandLime = Color(0xFFC8F169);
    const darkBg = Color(0xFF111827);

    return Scaffold(
      backgroundColor: const Color(0xFFF0F0F0),
      body: Stack(
        children: [
          SingleChildScrollView(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                // ==========================================
                // 1. TOP CURVED HEADER (Online: #C8F169, Offline: #0E1512)
                // ==========================================
                AnimatedContainer(
                  key: const Key('dashboard_header_container'),
                  duration: const Duration(milliseconds: 200),
                  decoration: BoxDecoration(
                    color: _isStoreOnline ? brandLime : const Color(0xFF0E1512),
                    borderRadius: const BorderRadius.vertical(
                      bottom: Radius.circular(24),
                    ),
                  ),
                  child: SafeArea(
                    bottom: false,
                    child: Padding(
                      padding: const EdgeInsets.fromLTRB(16, 12, 16, 16),
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          // Profile & Notification Row
                          Row(
                            mainAxisAlignment: MainAxisAlignment.spaceBetween,
                            children: [
                              Row(
                                children: [
                                  // Store Avatar
                                  Container(
                                    width: 44,
                                    height: 44,
                                    decoration: BoxDecoration(
                                      color: const Color(0xFF0F172A),
                                      borderRadius: BorderRadius.circular(14),
                                      image: const DecorationImage(
                                        image: AssetImage(
                                          'assets/cardsicon/fruits&vegetables.png',
                                        ),
                                        fit: BoxFit.cover,
                                      ),
                                    ),
                                  ),
                                  const SizedBox(width: 12),
                                  Column(
                                    crossAxisAlignment:
                                        CrossAxisAlignment.start,
                                    children: [
                                      Text(
                                        'Namaste',
                                        style: TextStyle(
                                          fontFamily: 'Inter',
                                          fontSize: 12,
                                          fontWeight: FontWeight.w400,
                                          color: _isStoreOnline
                                              ? const Color(0xFF374151)
                                              : const Color(0xFF9CA3AF),
                                        ),
                                      ),
                                      Text(
                                        _storeName,
                                        style: TextStyle(
                                          fontFamily: 'Inter',
                                          fontSize: 17,
                                          fontWeight: FontWeight.w700,
                                          color: _isStoreOnline
                                              ? const Color(0xFF111827)
                                              : Colors.white,
                                        ),
                                      ),
                                    ],
                                  ),
                                ],
                              ),
                              // Notification Bell Icon in white rounded container
                              GestureDetector(
                                key: const Key('dashboard_notification_button'),
                                onTap: () {
                                  Navigator.of(context).push(
                                    MaterialPageRoute<void>(
                                      builder: (_) =>
                                          const NotificationScreen(),
                                    ),
                                  );
                                },
                                child: Container(
                                  width: 42,
                                  height: 42,
                                  decoration: BoxDecoration(
                                    color: Colors.white,
                                    borderRadius: BorderRadius.circular(14),
                                  ),
                                  child: Stack(
                                    alignment: Alignment.center,
                                    children: [
                                      SvgPicture.asset(
                                        AppAssets.svgNotification,
                                        width: 20,
                                        height: 20,
                                      ),
                                      Positioned(
                                        top: 10,
                                        right: 11,
                                        child: Container(
                                          width: 8,
                                          height: 8,
                                          decoration: const BoxDecoration(
                                            color: Color(0xFFC8F169),
                                            shape: BoxShape.circle,
                                          ),
                                        ),
                                      ),
                                    ],
                                  ),
                                ),
                              ),
                            ],
                          ),
                          const SizedBox(height: 14),

                          // "Store is Online" Card
                          Container(
                            padding: const EdgeInsets.symmetric(
                              horizontal: 14,
                              vertical: 10,
                            ),
                            decoration: BoxDecoration(
                              color: _isStoreOnline
                                  ? darkBg
                                  : const Color(0xFF1B231F),
                              borderRadius: BorderRadius.circular(16),
                              border: _isStoreOnline
                                  ? null
                                  : Border.all(
                                      color: Colors.white.withValues(alpha: 0.10),
                                    ),
                            ),
                            child: Row(
                              mainAxisAlignment: MainAxisAlignment.spaceBetween,
                              children: [
                                Column(
                                  crossAxisAlignment: CrossAxisAlignment.start,
                                  children: [
                                    Text(
                                      _isStoreOnline
                                          ? 'Store is Online'
                                          : 'Store is Offline',
                                      style: const TextStyle(
                                        fontFamily: 'Inter',
                                        fontSize: 14,
                                        fontWeight: FontWeight.w600,
                                        color: Colors.white,
                                      ),
                                    ),
                                    const SizedBox(height: 2),
                                    Text(
                                      _isStoreOnline
                                          ? 'Accepting orders · closes $_closingTime'
                                          : 'Not accepting orders right now',
                                      style: const TextStyle(
                                        fontFamily: 'Inter',
                                        fontSize: 11.5,
                                        fontWeight: FontWeight.w400,
                                        color: Color(0xFF9CA3AF),
                                      ),
                                    ),
                                  ],
                                ),
                                // Switch
                                VendorToggleSwitch(
                                  value: _isStoreOnline,
                                  onChanged: _toggleStoreStatus,
                                ),
                              ],
                            ),
                          ),
                          const SizedBox(height: 12),

                          // Search Bar (Pill shape with camera and mic)
                          Container(
                            height: 48,
                            padding: const EdgeInsets.symmetric(horizontal: 16),
                            decoration: BoxDecoration(
                              color: Colors.white,
                              borderRadius: BorderRadius.circular(24),
                              border: Border.all(
                                color: const Color(0xFFE5E7EB),
                                width: 1,
                              ),
                              boxShadow: [
                                BoxShadow(
                                  color: Colors.black.withValues(alpha: 0.03),
                                  blurRadius: 6,
                                  offset: const Offset(0, 2),
                                ),
                              ],
                            ),
                            child: Row(
                              children: [
                                SvgPicture.asset(
                                  'assets/svg/search_icon.svg',
                                  width: 20,
                                  height: 20,
                                  colorFilter: const ColorFilter.mode(
                                    Color(0xFF4B5563),
                                    BlendMode.srcIn,
                                  ),
                                ),
                                const SizedBox(width: 12),
                                const Expanded(
                                  child: Text(
                                    'Search Products etc.',
                                    style: TextStyle(
                                      fontFamily: 'Inter',
                                      fontSize: 14.5,
                                      fontWeight: FontWeight.w400,
                                      color: Color(0xFF4B5563),
                                    ),
                                  ),
                                ),
                                SvgPicture.asset(
                                  'assets/svg/camera.svg',
                                  width: 20,
                                  height: 20,
                                  colorFilter: const ColorFilter.mode(
                                    Color(0xFF6B7280),
                                    BlendMode.srcIn,
                                  ),
                                ),
                                const SizedBox(width: 12),
                                SvgPicture.asset(
                                  'assets/svg/mic.svg',
                                  width: 20,
                                  height: 20,
                                  colorFilter: const ColorFilter.mode(
                                    Color(0xFF6B7280),
                                    BlendMode.srcIn,
                                  ),
                                ),
                              ],
                            ),
                          ),
                        ],
                      ),
                    ),
                  ),
                ),

                // ==========================================
                // 2. MAIN BODY CONTENT
                // ==========================================
                Padding(
                  padding: EdgeInsets.fromLTRB(
                    16,
                    14,
                    16,
                    20 + MediaQuery.paddingOf(context).bottom,
                  ),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      // ------------------------------------------
                      // TODAY'S SALES CARD (Dark Container)
                      // ------------------------------------------
                      Container(
                        padding: const EdgeInsets.all(16),
                        decoration: BoxDecoration(
                          color: const Color(0xFF0E1512),
                          borderRadius: BorderRadius.circular(18),
                        ),
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            // Top Row: Title & Dropdown
                            Row(
                              mainAxisAlignment: MainAxisAlignment.spaceBetween,
                              children: [
                                const Text(
                                  "Today's sales",
                                  style: TextStyle(
                                    fontFamily: 'Inter',
                                    fontSize: 13,
                                    fontWeight: FontWeight.w400,
                                    color: Color(0xFF9CA3AF),
                                  ),
                                ),
                                Row(
                                  children: [
                                    Text(
                                      _selectedPeriod,
                                      style: const TextStyle(
                                        fontFamily: 'Inter',
                                        fontSize: 13,
                                        fontWeight: FontWeight.w500,
                                        color: Color(0xFFD1D5DB),
                                      ),
                                    ),
                                    const SizedBox(width: 2),
                                    const Icon(
                                      Icons.arrow_drop_down_rounded,
                                      color: Color(0xFFD1D5DB),
                                      size: 20,
                                    ),
                                  ],
                                ),
                              ],
                            ),
                            const SizedBox(height: 4),

                            // Amount & Growth Pill
                            Row(
                              children: [
                                Text(
                                  '₹${_totalSales.round()}',
                                  style: const TextStyle(
                                    fontFamily: 'Sora',
                                    fontSize: 40,
                                    fontWeight: FontWeight.w700,
                                    color: Colors.white,
                                    letterSpacing: -0.5,
                                  ),
                                ),
                                const SizedBox(width: 12),
                                Container(
                                  padding: const EdgeInsets.symmetric(
                                    horizontal: 8,
                                    vertical: 3.5,
                                  ),
                                  decoration: BoxDecoration(
                                    color: brandLime,
                                    borderRadius: BorderRadius.circular(12),
                                  ),
                                  child: Text(
                                    '${_growthPercent >= 0 ? '+' : ''}${_growthPercent.toStringAsFixed(0)}% vs yesterday',
                                    style: const TextStyle(
                                      fontFamily: 'Inter',
                                      fontSize: 11,
                                      fontWeight: FontWeight.w700,
                                      color: Color(0xFF111827),
                                    ),
                                  ),
                                ),
                              ],
                            ),
                            const SizedBox(height: 8),

                            // Smooth Line Chart
                            SizedBox(
                              width: double.infinity,
                              height: 38,
                              child: CustomPaint(
                                painter: _SmoothTrendLinePainter(),
                              ),
                            ),
                            const SizedBox(height: 12),

                            // Bottom 3 Metric Pills
                            Row(
                              children: [
                                _buildDarkMetricBox(
                                  value: '$_ordersCount',
                                  label: 'Orders',
                                ),
                                const SizedBox(width: 8),
                                _buildDarkMetricBox(
                                  value: '₹${_avgOrderValue.round()}',
                                  label: 'Avg. order',
                                ),
                                const SizedBox(width: 8),
                                _buildDarkMetricBox(
                                  value: '₹${_payoutDue.round()}',
                                  label: 'Payout due',
                                ),
                              ],
                            ),
                          ],
                        ),
                      ),
                      const SizedBox(height: 14),

                      // ------------------------------------------
                      // ORDERS STATUS QUICK PILLS (New, Packing, Ready)
                      // ------------------------------------------
                      Row(
                        children: [
                          // New (Dark Pill with Lime Number)
                          Expanded(
                            child: _buildOrderStatusTile(
                              title: 'New',
                              count: '$_newOrdersCount',
                              isDark: true,
                              countColor: brandLime,
                              onTap: () {
                                setState(() {
                                  _showNewOrderPopup = true;
                                });
                              },
                            ),
                          ),
                          const SizedBox(width: 10),
                          // Packing
                          Expanded(
                            child: _buildOrderStatusTile(
                              title: 'Packing',
                              count: '$_packingOrdersCount',
                              isDark: false,
                              countColor: const Color(0xFF111827),
                              onTap: () {
                                Navigator.push<void>(
                                  context,
                                  MaterialPageRoute<void>(
                                    builder: (_) =>
                                        const OrderPackingStatusScreen(),
                                  ),
                                );
                              },
                            ),
                          ),
                          const SizedBox(width: 10),
                          // Ready 2
                          Expanded(
                            child: _buildOrderStatusTile(
                              title: 'Ready',
                              count: '$_readyOrdersCount',
                              isDark: false,
                              countColor: const Color(0xFF111827),
                              onTap: () {
                                Navigator.push<void>(
                                  context,
                                  MaterialPageRoute<void>(
                                    builder: (_) =>
                                        const OrderReadyForPickupScreen(),
                                  ),
                                );
                              },
                            ),
                          ),
                        ],
                      ),
                      const SizedBox(height: 20),

                      // ------------------------------------------
                      // MANAGE STORE SECTION
                      // ------------------------------------------
                      const Text(
                        'Manage Store',
                        style: TextStyle(
                          fontFamily: 'Inter',
                          fontSize: 16,
                          fontWeight: FontWeight.w700,
                          color: Color(0xFF111827),
                        ),
                      ),
                      const SizedBox(height: 12),

                      Row(
                        children: [
                          _buildStoreActionCard(
                            iconAsset: 'assets/cardsicon/add.png',
                            title: 'Add\nProducts',
                            onTap: () {
                              Navigator.push<void>(
                                context,
                                MaterialPageRoute<void>(
                                  builder: (_) => const ProductInsightsScreen(),
                                ),
                              );
                            },
                          ),
                          const SizedBox(width: 10),
                          _buildStoreActionCard(
                            iconAsset: 'assets/cardsicon/warning.png',
                            title: '(3) Low\nStock',
                            onTap: () {},
                          ),
                          const SizedBox(width: 10),
                          _buildStoreActionCard(
                            iconAsset: 'assets/cardsicon/clock.png',
                            title: '(1)\nExpiring',
                            onTap: () {},
                          ),
                          const SizedBox(width: 10),
                          _buildStoreActionCard(
                            iconAsset: 'assets/cardsicon/Payout.png',
                            title: 'Payouts\n',
                            onTap: () {},
                          ),
                        ],
                      ),
                      const SizedBox(height: 22),

                      // ------------------------------------------
                      // BUSINESS OVERVIEW SECTION
                      // ------------------------------------------
                      const Text(
                        'Business Overview',
                        style: TextStyle(
                          fontFamily: 'Inter',
                          fontSize: 16,
                          fontWeight: FontWeight.w700,
                          color: Color(0xFF111827),
                        ),
                      ),
                      const SizedBox(height: 12),

                      // 1. Sales Analytics
                      _buildOverviewTile(
                        iconAsset: 'assets/cardsicon/barchart.png',
                        title: 'Sales Analytics',
                        subtitle: 'Track your sales performance',
                        onTap: () {
                          Navigator.push<void>(
                            context,
                            MaterialPageRoute<void>(
                              builder: (_) => const SalesAnalyticsScreen(),
                            ),
                          );
                        },
                      ),
                      const SizedBox(height: 10),

                      // 2. Revenue Analytics
                      _buildOverviewTile(
                        iconAsset: 'assets/cardsicon/revenue.png',
                        title: 'Revenue Analytics',
                        subtitle: 'Track your revenue growth',
                        onTap: () {
                          Navigator.push<void>(
                            context,
                            MaterialPageRoute<void>(
                              builder: (_) => const RevenueAnalyticsScreen(),
                            ),
                          );
                        },
                      ),
                      const SizedBox(height: 10),

                      // 3. Promotions
                      _buildOverviewTile(
                        iconAsset: 'assets/cardsicon/discount.png',
                        title: 'Promotions',
                        subtitle: 'Grow your business with FillCart',
                        onTap: () {
                          Navigator.push<void>(
                            context,
                            MaterialPageRoute<void>(
                              builder: (_) => const PromotionsScreen(),
                            ),
                          );
                        },
                      ),
                    ],
                  ),
                ),
              ],
            ),
          ),

          // Floating Action Button (+ in black squircle with lime +)
          Positioned(
            right: 16,
            bottom: 16 + MediaQuery.paddingOf(context).bottom,
            child: InkWell(
              key: const Key('dashboard_add_product_fab'),
              onTap: () {
                Navigator.push<void>(
                  context,
                  MaterialPageRoute<void>(
                    builder: (_) => const ProductInsightsScreen(),
                  ),
                );
              },
              borderRadius: BorderRadius.circular(20),
              child: Container(
                width: 54,
                height: 54,
                decoration: BoxDecoration(
                  color: const Color(0xFF000000),
                  borderRadius: BorderRadius.circular(20),
                  boxShadow: const [
                    BoxShadow(
                      color: Color(0x33000000),
                      blurRadius: 10,
                      offset: Offset(0, 4),
                    ),
                  ],
                ),
                child: const Icon(Icons.add, color: Colors.white, size: 28),
              ),
            ),
          ),

          // 3. New Order Arrival POPUP Overlay
          if (_showNewOrderPopup)
            Positioned.fill(
              child: GestureDetector(
                key: const Key('new_order_popup_barrier'),
                onTap: () {
                  setState(() {
                    _showNewOrderPopup = false;
                  });
                },
                behavior: HitTestBehavior.opaque,
                child: Container(
                  color: Colors.black.withValues(alpha: 0.5),
                  alignment: Alignment.center,
                  padding: const EdgeInsets.symmetric(horizontal: 16),
                  child: GestureDetector(
                    onTap:
                        () {}, // Prevent tap from dismissing when tapping popup card
                    child: NewOrderWaitingPopup(
                      onClose: () {
                        setState(() {
                          _showNewOrderPopup = false;
                        });
                      },
                      onViewAll: () {
                        setState(() {
                          _showNewOrderPopup = false;
                        });
                        Navigator.push<void>(
                          context,
                          MaterialPageRoute<void>(
                            builder: (_) => const VendorOrdersScreen(
                              initialTab: VendorOrderTab.newOrders,
                            ),
                          ),
                        );
                      },
                      onTapOrder: (orderId) {
                        setState(() {
                          _showNewOrderPopup = false;
                        });
                        Navigator.push<void>(
                          context,
                          MaterialPageRoute<void>(
                            builder: (_) => const OrderDetailsScreen(),
                          ),
                        );
                      },
                    ),
                  ),
                ),
              ),
            ),
        ],
      ),
    );
  }

  // -------------------------------------------------------------
  // HELPER WIDGETS
  // -------------------------------------------------------------

  Widget _buildDarkMetricBox({required String value, required String label}) {
    return Expanded(
      child: Container(
        padding: const EdgeInsets.symmetric(vertical: 10, horizontal: 8),
        decoration: BoxDecoration(
          color: const Color(0xFF1E2633),
          borderRadius: BorderRadius.circular(12),
        ),
        child: Column(
          children: [
            Text(
              value,
              style: const TextStyle(
                fontFamily: 'Inter',
                fontSize: 14,
                fontWeight: FontWeight.w700,
                color: Colors.white,
              ),
            ),
            const SizedBox(height: 2),
            Text(
              label,
              style: const TextStyle(
                fontFamily: 'Inter',
                fontSize: 11,
                fontWeight: FontWeight.w400,
                color: Color(0xFF9CA3AF),
              ),
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildOrderStatusTile({
    required String title,
    required String count,
    required bool isDark,
    required Color countColor,
    required VoidCallback onTap,
  }) {
    return Material(
      color: isDark ? const Color(0xFF111827) : Colors.white,
      borderRadius: BorderRadius.circular(16),
      elevation: 0,
      child: InkWell(
        onTap: onTap,
        borderRadius: BorderRadius.circular(16),
        child: Container(
          padding: const EdgeInsets.symmetric(vertical: 14, horizontal: 12),
          decoration: BoxDecoration(
            borderRadius: BorderRadius.circular(16),
            border: isDark
                ? null
                : Border.all(color: const Color(0xFFE5E7EB), width: 1),
          ),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Row(
                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                children: [
                  Text(
                    title,
                    style: TextStyle(
                      fontFamily: 'Inter',
                      fontSize: 12.5,
                      fontWeight: FontWeight.w500,
                      color: isDark ? Colors.white : const Color(0xFF4B5563),
                    ),
                  ),
                  SvgPicture.asset(
                    AppAssets.svgUperArrow,
                    width: 14,
                    height: 14,
                    colorFilter: ColorFilter.mode(
                      isDark ? Colors.white : const Color(0xFF4B5563),
                      BlendMode.srcIn,
                    ),
                  ),
                ],
              ),
              const SizedBox(height: 6),
              Text(
                count,
                style: TextStyle(
                  fontFamily: 'Inter',
                  fontSize: 26,
                  fontWeight: FontWeight.w700,
                  color: countColor,
                  height: 1.1,
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }

  Widget _buildStoreActionCard({
    required String iconAsset,
    required String title,
    required VoidCallback onTap,
  }) {
    return Expanded(
      child: Material(
        color: Colors.white,
        borderRadius: BorderRadius.circular(16),
        child: InkWell(
          onTap: onTap,
          borderRadius: BorderRadius.circular(16),
          child: Container(
            height: 98,
            padding: const EdgeInsets.symmetric(vertical: 8, horizontal: 4),
            decoration: BoxDecoration(
              borderRadius: BorderRadius.circular(16),
              border: Border.all(color: const Color(0xFFE5E7EB)),
            ),
            child: Column(
              mainAxisAlignment: MainAxisAlignment.center,
              children: [
                Image.asset(
                  iconAsset,
                  width: 48,
                  height: 48,
                  fit: BoxFit.contain,
                ),
                const SizedBox(height: 6),
                Text(
                  title,
                  style: const TextStyle(
                    fontFamily: 'Inter',
                    fontSize: 10.5,
                    fontWeight: FontWeight.w500,
                    color: Color(0xFF111827),
                    height: 1.15,
                  ),
                  textAlign: TextAlign.center,
                  maxLines: 2,
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }

  Widget _buildOverviewTile({
    required String iconAsset,
    required String title,
    required String subtitle,
    required VoidCallback onTap,
  }) {
    return Material(
      color: Colors.white,
      borderRadius: BorderRadius.circular(16),
      child: InkWell(
        onTap: onTap,
        borderRadius: BorderRadius.circular(16),
        child: Padding(
          padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 12),
          child: Row(
            children: [
              Image.asset(
                iconAsset,
                width: 48,
                height: 48,
                fit: BoxFit.contain,
              ),
              const SizedBox(width: 14),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      title,
                      style: const TextStyle(
                        fontFamily: 'Inter',
                        fontSize: 14.5,
                        fontWeight: FontWeight.w600,
                        color: Color(0xFF111827),
                      ),
                    ),
                    const SizedBox(height: 2),
                    Text(
                      subtitle,
                      style: const TextStyle(
                        fontFamily: 'Inter',
                        fontSize: 12,
                        fontWeight: FontWeight.w400,
                        color: Color(0xFF6B7280),
                      ),
                    ),
                  ],
                ),
              ),
              SvgPicture.asset(
                AppAssets.svgNextArrow,
                width: 18,
                height: 18,
                colorFilter: const ColorFilter.mode(
                  Color(0xFF9CA3AF),
                  BlendMode.srcIn,
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

class _SmoothTrendLinePainter extends CustomPainter {
  @override
  void paint(Canvas canvas, Size size) {
    const strokeColor = Color(0xFFC8F169);
    final paint = Paint()
      ..color = strokeColor
      ..strokeWidth = 2.5
      ..style = PaintingStyle.stroke
      ..strokeCap = StrokeCap.round;

    final path = Path();
    path.moveTo(0, size.height * 0.7);
    path.cubicTo(
      size.width * 0.25,
      size.height * 0.55,
      size.width * 0.45,
      size.height * 0.85,
      size.width * 0.75,
      size.height * 0.35,
    );
    path.cubicTo(
      size.width * 0.85,
      size.height * 0.2,
      size.width * 0.95,
      size.height * 0.1,
      size.width,
      size.height * 0.15,
    );

    canvas.drawPath(path, paint);

    // Glowing dot at the end
    final dotPaint = Paint()..color = strokeColor;
    canvas.drawCircle(Offset(size.width, size.height * 0.15), 3.5, dotPaint);
  }

  @override
  bool shouldRepaint(covariant CustomPainter oldDelegate) => false;
}
