import 'package:fillcart_customer/features/location/presentation/screens/confirm_location_screen.dart';
import 'package:fillcart_customer/features/shop/data/models/cart_item_model.dart';
import 'package:fillcart_customer/features/shop/data/models/product_model.dart';
import 'package:fillcart_customer/features/shop/presentation/screens/order_confirmed_screen.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_svg/flutter_svg.dart';

/// Cart Screen matching Figma references for Delivery Now, Delivery Later, and Payment Options.
class CartScreen extends StatefulWidget {
  const CartScreen({super.key});

  @override
  State<CartScreen> createState() => _CartScreenState();
}

class _CartScreenState extends State<CartScreen> {
  bool _isDeliveryNow = true;
  int _selectedDateIndex = 0;
  int _selectedSlotIndex = 0;
  bool _isFreshMartExpanded = true;
  bool _isMegaStoreExpanded = false;
  bool _couponApplied = false;
  String _selectedPaymentMethod = 'PhonePe UPI';

  late List<CartItem> _freshMartItems;
  late List<CartItem> _megaStoreItems;

  final List<Map<String, String>> _deliveryDates = [
    {'label': 'Today', 'date': '12 Aug'},
    {'label': 'Tomorrow', 'date': '13 Aug'},
    {'label': 'Wed', 'date': '14 Aug'},
    {'label': 'Thu', 'date': '15 Aug'},
  ];

  final List<String> _timeSlots = [
    '10:00 AM - 11:00 AM',
    '11:00 AM - 12:00 PM',
    '12:00 PM - 01:00 PM',
    '01:00 PM - 02:00 PM',
    '02:00 PM - 03:00 PM',
    '03:00 PM - 04:00 PM',
    '05:00 PM - 06:00 PM',
    '07:00 PM - 08:00 PM',
  ];

  @override
  void initState() {
    super.initState();
    _freshMartItems = [
      const CartItem(
        product: ProductItem(
          id: 'cart_1',
          title: 'Fortune Moong dal',
          weight: '1 kg',
          currentPrice: 129,
          originalPrice: 149,
          discountPercent: 13,
          imagePath: 'assets/products/fortune_moong_dal.png',
        ),
        quantity: 1,
        variantDescription: '1 kg • Split yellow lentils',
      ),
      const CartItem(
        product: ProductItem(
          id: 'cart_2',
          title: 'Dawat Basmati Rice',
          weight: '5 kg',
          currentPrice: 429,
          originalPrice: 499,
          discountPercent: 13,
          imagePath: 'assets/products/Atta&Dal.png',
        ),
        quantity: 1,
        variantDescription: '5 kg • Premium long grain',
      ),
    ];

    _megaStoreItems = [
      const CartItem(
        product: ProductItem(
          id: 'cart_3',
          title: 'Fortune Atta',
          weight: '1 kg',
          currentPrice: 59,
          originalPrice: 160,
          discountPercent: 17,
          imagePath: 'assets/products/fortune_atta.png',
        ),
        quantity: 1,
        variantDescription: '1 kg • Whole wheat',
      ),
      const CartItem(
        product: ProductItem(
          id: 'cart_4',
          title: 'Nature Fresh Atta',
          weight: '10 kg',
          currentPrice: 480,
          originalPrice: 565,
          discountPercent: 15,
          imagePath: 'assets/products/nature_fresh_atta.png',
        ),
        quantity: 1,
        variantDescription: '10 kg • Chakki fresh',
      ),
    ];
  }

  int get _totalItemsCount {
    final freshCount = _freshMartItems.fold(0, (sum, i) => sum + i.quantity);
    final megaCount = _megaStoreItems.fold(0, (sum, i) => sum + i.quantity);
    return freshCount + megaCount;
  }

  double get _itemTotal {
    final freshSum = _freshMartItems.fold<double>(0, (s, i) => s + i.totalPrice);
    final megaSum = _megaStoreItems.fold<double>(0, (s, i) => s + i.totalPrice);
    return freshSum + megaSum;
  }

  double get _totalSavings {
    double savings = 0;
    for (final item in [..._freshMartItems, ..._megaStoreItems]) {
      savings += (item.product.originalPrice - item.product.currentPrice) * item.quantity;
    }
    if (_couponApplied) savings += 40;
    return savings;
  }

  double get _finalTotal {
    final couponDiscount = _couponApplied ? 40 : 0;
    return (_itemTotal - couponDiscount).clamp(0, double.infinity) + 3;
  }

  void _updateQuantity(List<CartItem> list, int index, int delta) {
    setState(() {
      final nextQty = list[index].quantity + delta;
      if (nextQty > 0) {
        list[index] = list[index].copyWith(quantity: nextQty);
      } else {
        list.removeAt(index);
      }
    });
  }

  void _onPlaceOrder() {
    Navigator.of(context).push(
      MaterialPageRoute<void>(
        builder: (_) => const OrderConfirmedScreen(),
      ),
    );
  }

  void _showPaymentOptionsSheet() {
    showModalBottomSheet<void>(
      context: context,
      isScrollControlled: true,
      backgroundColor: Colors.transparent,
      builder: (sheetContext) {
        return StatefulBuilder(
          builder: (context, setModalState) {
            return Container(
              height: MediaQuery.of(context).size.height * 0.78,
              decoration: const BoxDecoration(
                color: Colors.white,
                borderRadius: BorderRadius.vertical(top: Radius.circular(24)),
              ),
              child: Column(
                children: [
                  const SizedBox(height: 10),
                  Container(
                    width: 40,
                    height: 4,
                    decoration: BoxDecoration(
                      color: const Color(0xFFD1D5DB),
                      borderRadius: BorderRadius.circular(2),
                    ),
                  ),
                  Padding(
                    padding: const EdgeInsets.fromLTRB(20, 14, 16, 12),
                    child: Row(
                      mainAxisAlignment: MainAxisAlignment.spaceBetween,
                      children: [
                        Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            const Text(
                              'Payment Options',
                              style: TextStyle(
                                fontSize: 18,
                                fontWeight: FontWeight.w800,
                                color: Color(0xFF1E1E1E),
                              ),
                            ),
                            const SizedBox(height: 2),
                            Text(
                              'Paying ₹${_finalTotal.toStringAsFixed(2)} • 2 stores',
                              style: const TextStyle(
                                fontSize: 12.5,
                                color: Color(0xFF6B7280),
                              ),
                            ),
                          ],
                        ),
                        GestureDetector(
                          onTap: () => Navigator.of(context).pop(),
                          child: Container(
                            width: 34,
                            height: 34,
                            decoration: const BoxDecoration(
                              color: Color(0xFFF3F4F6),
                              shape: BoxShape.circle,
                            ),
                            child: const Icon(Icons.close, size: 18, color: Color(0xFF4B5563)),
                          ),
                        ),
                      ],
                    ),
                  ),
                  const Divider(height: 1, color: Color(0xFFF0EFEA)),
                  Expanded(
                    child: SingleChildScrollView(
                      physics: const BouncingScrollPhysics(),
                      padding: const EdgeInsets.all(20),
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          const Text(
                            'UPI Apps',
                            style: TextStyle(
                              fontSize: 15,
                              fontWeight: FontWeight.w700,
                              color: Color(0xFF1E1E1E),
                            ),
                          ),
                          const SizedBox(height: 12),
                          _buildPaymentOptionTile(
                            title: 'PhonePe',
                            subtitle: 'suresh@ybl',
                            methodValue: 'PhonePe UPI',
                            iconBg: const Color(0xFFF3E8FF),
                            iconWidget: Container(
                              width: 24,
                              height: 24,
                              decoration: const BoxDecoration(
                                color: Color(0xFF5F259F),
                                shape: BoxShape.circle,
                              ),
                              alignment: Alignment.center,
                              child: const Text(
                                'पे',
                                style: TextStyle(
                                  color: Colors.white,
                                  fontSize: 12,
                                  fontWeight: FontWeight.w700,
                                ),
                              ),
                            ),
                            setModalState: setModalState,
                          ),
                          const SizedBox(height: 10),
                          _buildPaymentOptionTile(
                            title: 'Google Pay',
                            subtitle: 'suresh@okaxis',
                            methodValue: 'Google Pay',
                            iconBg: const Color(0xFFE0F2FE),
                            iconWidget: const Text(
                              'G',
                              style: TextStyle(
                                fontSize: 18,
                                fontWeight: FontWeight.w800,
                                color: Color(0xFF2563EB),
                              ),
                            ),
                            setModalState: setModalState,
                          ),
                          const SizedBox(height: 10),
                          _buildPaymentOptionTile(
                            title: 'Paytm',
                            subtitle: 'suresh@paytm',
                            methodValue: 'Paytm UPI',
                            iconBg: const Color(0xFFE0F2FE),
                            iconWidget: const Text(
                              'paytm',
                              style: TextStyle(
                                fontSize: 9,
                                fontWeight: FontWeight.w800,
                                color: Color(0xFF002970),
                              ),
                            ),
                            setModalState: setModalState,
                          ),
                          const SizedBox(height: 10),
                          _buildPaymentOptionTile(
                            title: 'Other UPI',
                            subtitle: 'Enter UPI ID',
                            methodValue: 'Other UPI',
                            iconBg: const Color(0xFFF3F4F6),
                            iconWidget: const Icon(
                              Icons.phone_android_rounded,
                              size: 20,
                              color: Color(0xFF1E1E1E),
                            ),
                            setModalState: setModalState,
                          ),
                          const SizedBox(height: 20),
                          const Text(
                            'Credit & Debit Cards',
                            style: TextStyle(
                              fontSize: 15,
                              fontWeight: FontWeight.w700,
                              color: Color(0xFF1E1E1E),
                            ),
                          ),
                          const SizedBox(height: 12),
                          _buildPaymentOptionTile(
                            title: 'HDFC Visa ••••4242',
                            subtitle: 'Expires 08/27 • Credit Card',
                            methodValue: 'HDFC ••••4242',
                            iconBg: const Color(0xFFE0F2FE),
                            iconWidget: const Icon(
                              Icons.credit_card_rounded,
                              size: 20,
                              color: Color(0xFF1E3A8A),
                            ),
                            setModalState: setModalState,
                          ),
                          const SizedBox(height: 10),
                          _buildPaymentOptionTile(
                            title: 'Add new card',
                            subtitle: 'Credit or debit card',
                            methodValue: 'New Card',
                            titleColor: const Color(0xFFD97706),
                            iconBg: const Color(0xFFF5B014),
                            iconWidget: const Icon(
                              Icons.add,
                              size: 22,
                              color: Color(0xFF1E1E1E),
                            ),
                            setModalState: setModalState,
                          ),
                          const SizedBox(height: 20),
                          const Text(
                            'Other Methods',
                            style: TextStyle(
                              fontSize: 15,
                              fontWeight: FontWeight.w700,
                              color: Color(0xFF1E1E1E),
                            ),
                          ),
                          const SizedBox(height: 12),
                          _buildPaymentOptionTile(
                            title: 'Cash on Delivery',
                            subtitle: 'Pay when order arrives',
                            methodValue: 'Cash on Delivery',
                            iconBg: const Color(0xFFECFDF5),
                            iconWidget: SvgPicture.asset(
                              'assets/svg/Wallet.svg',
                              width: 18,
                              height: 18,
                              colorFilter: const ColorFilter.mode(
                                Color(0xFF059669),
                                BlendMode.srcIn,
                              ),
                            ),
                            setModalState: setModalState,
                          ),
                        ],
                      ),
                    ),
                  ),
                  _buildBottomCheckoutBar(
                    onPlaceOrderOverride: () {
                      Navigator.of(context).pop();
                      _onPlaceOrder();
                    },
                  ),
                ],
              ),
            );
          },
        );
      },
    );
  }

  Widget _buildPaymentOptionTile({
    required String title,
    required String subtitle,
    required String methodValue,
    required Color iconBg,
    required Widget iconWidget,
    required StateSetter setModalState,
    Color? titleColor,
  }) {
    final isSelected = _selectedPaymentMethod == methodValue;
    return GestureDetector(
      onTap: () {
        setModalState(() {
          _selectedPaymentMethod = methodValue;
        });
        setState(() {
          _selectedPaymentMethod = methodValue;
        });
      },
      behavior: HitTestBehavior.opaque,
      child: Container(
        padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 12),
        decoration: BoxDecoration(
          color: isSelected ? const Color(0xFFFEFCE8) : Colors.white,
          borderRadius: BorderRadius.circular(14),
          border: Border.all(
            color: isSelected ? const Color(0xFFF5B014) : const Color(0xFFF0EFEA),
            width: isSelected ? 1.2 : 1,
          ),
        ),
        child: Row(
          children: [
            Container(
              width: 38,
              height: 38,
              decoration: BoxDecoration(
                color: iconBg,
                borderRadius: BorderRadius.circular(10),
              ),
              alignment: Alignment.center,
              child: iconWidget,
            ),
            const SizedBox(width: 12),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    title,
                    style: TextStyle(
                      fontSize: 13.5,
                      fontWeight: FontWeight.w700,
                      color: titleColor ?? const Color(0xFF1E1E1E),
                    ),
                  ),
                  const SizedBox(height: 2),
                  Text(
                    subtitle,
                    style: const TextStyle(
                      fontSize: 11.5,
                      color: Color(0xFF9CA3AF),
                    ),
                  ),
                ],
              ),
            ),
            Container(
              width: 20,
              height: 20,
              decoration: BoxDecoration(
                shape: BoxShape.circle,
                border: Border.all(
                  color: isSelected ? const Color(0xFFF5B014) : const Color(0xFFD1D5DB),
                  width: 1.8,
                ),
              ),
              alignment: Alignment.center,
              child: isSelected
                  ? Container(
                      width: 10,
                      height: 10,
                      decoration: const BoxDecoration(
                        shape: BoxShape.circle,
                        color: Color(0xFFF5B014),
                      ),
                    )
                  : null,
            ),
          ],
        ),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    return AnnotatedRegion<SystemUiOverlayStyle>(
      value: const SystemUiOverlayStyle(
        statusBarColor: Colors.transparent,
        statusBarIconBrightness: Brightness.dark,
        systemNavigationBarColor: Colors.white,
        systemNavigationBarIconBrightness: Brightness.dark,
      ),
      child: Scaffold(
        backgroundColor: const Color(0xFFFFFCF4),
        appBar: AppBar(
          backgroundColor: const Color(0xFFFFFCF4),
          elevation: 0,
          leadingWidth: 48,
          leading: IconButton(
            icon: SvgPicture.asset(
              'assets/svg/Back.svg',
              width: 18,
              height: 18,
              colorFilter: const ColorFilter.mode(
                Color(0xFF1E1E1E),
                BlendMode.srcIn,
              ),
            ),
            onPressed: () => Navigator.of(context).maybePop(),
          ),
          titleSpacing: 0,
          title: GestureDetector(
            onTap: () {
              Navigator.of(context).push(
                MaterialPageRoute<void>(
                  builder: (_) => const ConfirmLocationScreen(),
                ),
              );
            },
            behavior: HitTestBehavior.opaque,
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                const Text(
                  'Cart',
                  style: TextStyle(
                    fontSize: 18,
                    fontWeight: FontWeight.w800,
                    color: Color(0xFF1E1E1E),
                  ),
                ),
                const SizedBox(height: 1),
                Row(
                  children: [
                    SvgPicture.asset(
                      'assets/svg/location2.svg',
                      width: 12,
                      height: 12,
                    ),
                    const SizedBox(width: 4),
                    const Flexible(
                      child: Text(
                        'Home, 56, MG Road, Bengali...',
                        style: TextStyle(
                          fontSize: 11.5,
                          fontWeight: FontWeight.w600,
                          color: Color(0xFF1F1F1F),
                        ),
                        overflow: TextOverflow.ellipsis,
                      ),
                    ),
                    const SizedBox(width: 4),
                    SvgPicture.asset(
                      'assets/svg/down_arrow.svg',
                      width: 9,
                      height: 9,
                    ),
                  ],
                ),
              ],
            ),
          ),
          actions: [
            Center(
              child: Container(
                width: 38,
                height: 38,
                padding: const EdgeInsets.symmetric(horizontal: 8),
                decoration: BoxDecoration(
                  color: Colors.white,
                  borderRadius: BorderRadius.circular(12),
                  border: Border.all(color: const Color(0xFFE5E7EB)),
                ),
                alignment: Alignment.center,
                child: SvgPicture.asset(
                  'assets/svg/Heart.svg',
                  width: 17,
                  height: 15,
                  colorFilter: const ColorFilter.mode(
                    Color(0xFF1E1E1E),
                    BlendMode.srcIn,
                  ),
                ),
              ),
            ),
            const SizedBox(width: 16),
          ],
        ),
        body: Stack(
          children: [
            Positioned.fill(
              bottom: 80,
              child: SingleChildScrollView(
                physics: const BouncingScrollPhysics(),
                padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 10),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    // Delivery Now / Later Segmented Toggle
                    _buildDeliveryToggle(),

                    const SizedBox(height: 16),

                    // If Later selected, show Date & Time Slot Selectors + Info Banner
                    if (!_isDeliveryNow) ...[
                      _buildScheduleSelectors(),
                      const SizedBox(height: 16),
                    ],

                    // Order Summary Header
                    Row(
                      mainAxisAlignment: MainAxisAlignment.spaceBetween,
                      children: [
                        const Text(
                          'Order Summary',
                          style: TextStyle(
                            fontSize: 20,
                            fontWeight: FontWeight.w700,
                            color: Color(0xFF1C1B1B),
                          ),
                        ),
                        Container(
                          padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
                          decoration: BoxDecoration(
                            color: const Color(0xFFF3F4F6),
                            borderRadius: BorderRadius.circular(12),
                          ),
                          child: Text(
                            '2 Stores • $_totalItemsCount Items',
                            style: const TextStyle(
                              fontSize: 12,
                              fontWeight: FontWeight.w600,
                              color: Color(0xFF4D4732),
                            ),
                          ),
                        ),
                      ],
                    ),

                    const SizedBox(height: 12),

                    // Store 1: Fresh Mart Card
                    _buildStoreGroupCard(
                      storeName: 'Fresh Mart',
                      subtitle: '4.8 • ${_freshMartItems.length} Items',
                      items: _freshMartItems,
                      isExpanded: _isFreshMartExpanded,
                      onToggleExpand: () {
                        setState(() {
                          _isFreshMartExpanded = !_isFreshMartExpanded;
                        });
                      },
                      showEstimateBanner: _isDeliveryNow,
                    ),

                    const SizedBox(height: 12),

                    // Store 2: Mega Store Card
                    _buildStoreGroupCard(
                      storeName: 'Mega Store',
                      subtitle: '4.8 • Delivers in 12 mins',
                      items: _megaStoreItems,
                      isExpanded: _isMegaStoreExpanded,
                      onToggleExpand: () {
                        setState(() {
                          _isMegaStoreExpanded = !_isMegaStoreExpanded;
                        });
                      },
                      showEstimateBanner: false,
                    ),

                    const SizedBox(height: 12),

                    // Apply Coupon Card
                    _buildCouponCard(),

                    const SizedBox(height: 12),

                    // Delivering In 10 - 20 min EXPRESS Card
                    _buildExpressDeliveryCard(),

                    const SizedBox(height: 14),

                    // Bill Details Card
                    _buildBillDetailsCard(),

                    const SizedBox(height: 24),
                  ],
                ),
              ),
            ),

            // Bottom Sticky Checkout Bar
            Positioned(
              left: 0,
              right: 0,
              bottom: 0,
              child: _buildBottomCheckoutBar(),
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildDeliveryToggle() {
    return Container(
      padding: const EdgeInsets.all(4),
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(28),
        border: Border.all(color: const Color(0xFFF0EFEA)),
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
          Expanded(
            child: GestureDetector(
              onTap: () => setState(() => _isDeliveryNow = true),
              child: Container(
                height: 44,
                decoration: BoxDecoration(
                  color: _isDeliveryNow ? const Color(0xFFF5B014) : Colors.transparent,
                  borderRadius: BorderRadius.circular(24),
                ),
                alignment: Alignment.center,
                child: Text(
                  'Delivery Now',
                  style: TextStyle(
                    fontSize: 14,
                    fontWeight: _isDeliveryNow ? FontWeight.w700 : FontWeight.w600,
                    color: _isDeliveryNow ? const Color(0xFF1E1E1E) : const Color(0xFF6B7280),
                  ),
                ),
              ),
            ),
          ),
          Expanded(
            child: GestureDetector(
              onTap: () => setState(() => _isDeliveryNow = false),
              child: Container(
                height: 44,
                decoration: BoxDecoration(
                  color: !_isDeliveryNow ? const Color(0xFFF5B014) : Colors.transparent,
                  borderRadius: BorderRadius.circular(24),
                ),
                alignment: Alignment.center,
                child: Text(
                  'Later',
                  style: TextStyle(
                    fontSize: 14,
                    fontWeight: !_isDeliveryNow ? FontWeight.w700 : FontWeight.w600,
                    color: !_isDeliveryNow ? const Color(0xFF1E1E1E) : const Color(0xFF6B7280),
                  ),
                ),
              ),
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildScheduleSelectors() {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        const Text(
          'Select Delivery Date',
          style: TextStyle(
            fontSize: 14.5,
            fontWeight: FontWeight.w700,
            color: Color(0xFF1E1E1E),
          ),
        ),
        const SizedBox(height: 10),
        SizedBox(
          height: 68,
          child: ListView.separated(
            scrollDirection: Axis.horizontal,
            itemCount: _deliveryDates.length,
            separatorBuilder: (_, _) => const SizedBox(width: 10),
            itemBuilder: (context, index) {
              final d = _deliveryDates[index];
              final isSelected = _selectedDateIndex == index;
              return GestureDetector(
                onTap: () => setState(() => _selectedDateIndex = index),
                child: Container(
                  width: 84,
                  padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 10),
                  decoration: BoxDecoration(
                    color: isSelected ? const Color(0xFFF5B014) : Colors.white,
                    borderRadius: BorderRadius.circular(14),
                    border: Border.all(
                      color: isSelected ? const Color(0xFFF5B014) : const Color(0xFFE5E7EB),
                    ),
                  ),
                  child: Stack(
                    clipBehavior: Clip.none,
                    children: [
                      Center(
                        child: Column(
                          mainAxisAlignment: MainAxisAlignment.center,
                          children: [
                            Text(
                              d['label']!,
                              style: TextStyle(
                                fontSize: 12,
                                fontWeight: isSelected ? FontWeight.w700 : FontWeight.w500,
                                color: isSelected ? const Color(0xFF1E1E1E) : const Color(0xFF6B7280),
                              ),
                            ),
                            const SizedBox(height: 3),
                            Text(
                              d['date']!,
                              style: TextStyle(
                                fontSize: 12.5,
                                fontWeight: isSelected ? FontWeight.w800 : FontWeight.w700,
                                color: const Color(0xFF1E1E1E),
                              ),
                            ),
                          ],
                        ),
                      ),
                      if (isSelected)
                        Positioned(
                          top: -6,
                          right: -4,
                          child: Container(
                            width: 16,
                            height: 16,
                            decoration: const BoxDecoration(
                              color: Color(0xFF785600),
                              shape: BoxShape.circle,
                            ),
                            child: const Icon(Icons.check, size: 11, color: Colors.white),
                          ),
                        ),
                    ],
                  ),
                ),
              );
            },
          ),
        ),
        const SizedBox(height: 16),
        const Text(
          'Select Time Slot',
          style: TextStyle(
            fontSize: 14.5,
            fontWeight: FontWeight.w700,
            color: Color(0xFF1E1E1E),
          ),
        ),
        const SizedBox(height: 10),
        GridView.builder(
          shrinkWrap: true,
          physics: const NeverScrollableScrollPhysics(),
          itemCount: _timeSlots.length,
          gridDelegate: const SliverGridDelegateWithFixedCrossAxisCount(
            crossAxisCount: 2,
            crossAxisSpacing: 10,
            mainAxisSpacing: 10,
            childAspectRatio: 4.3,
          ),
          itemBuilder: (context, index) {
            final isSelected = _selectedSlotIndex == index;
            return GestureDetector(
              onTap: () => setState(() => _selectedSlotIndex = index),
              child: Stack(
                clipBehavior: Clip.none,
                children: [
                  Container(
                    decoration: BoxDecoration(
                      color: isSelected ? const Color(0xFFF5B014) : Colors.white,
                      borderRadius: BorderRadius.circular(10),
                      border: Border.all(
                        color: isSelected ? const Color(0xFFF5B014) : const Color(0xFFE5E7EB),
                      ),
                    ),
                    alignment: Alignment.center,
                    child: Text(
                      _timeSlots[index],
                      style: TextStyle(
                        fontSize: 11.5,
                        fontWeight: isSelected ? FontWeight.w700 : FontWeight.w500,
                        color: const Color(0xFF1E1E1E),
                      ),
                    ),
                  ),
                  if (isSelected)
                    Positioned(
                      top: -5,
                      right: -4,
                      child: Container(
                        width: 16,
                        height: 16,
                        decoration: BoxDecoration(
                          color: const Color(0xFFF5B014),
                          shape: BoxShape.circle,
                          border: Border.all(color: Colors.white, width: 1.5),
                        ),
                        child: const Icon(Icons.check, size: 10, color: Colors.white),
                      ),
                    ),
                ],
              ),
            );
          },
        ),
        const SizedBox(height: 14),
        Container(
          padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 10),
          decoration: BoxDecoration(
            color: const Color(0xFFFEF9C3),
            borderRadius: BorderRadius.circular(12),
            border: Border.all(color: const Color(0xFFFDE68A)),
          ),
          child: Row(
            children: [
              SvgPicture.asset(
                'assets/svg/About.svg',
                width: 18,
                height: 18,
              ),
              const SizedBox(width: 10),
              const Expanded(
                child: Text(
                  'All stores will deliver within your selected time slot. Deliveries might arrive in separate packages.',
                  style: TextStyle(
                    fontSize: 11,
                    color: Color(0xFF4B5563),
                    height: 1.35,
                  ),
                ),
              ),
            ],
          ),
        ),
      ],
    );
  }

  Widget _buildStoreGroupCard({
    required String storeName,
    required String subtitle,
    required List<CartItem> items,
    required bool isExpanded,
    required VoidCallback onToggleExpand,
    required bool showEstimateBanner,
  }) {
    return Container(
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(16),
        border: Border.all(color: const Color(0xFFF0EFEA)),
      ),
      child: Column(
        children: [
          GestureDetector(
            onTap: onToggleExpand,
            behavior: HitTestBehavior.opaque,
            child: Padding(
              padding: const EdgeInsets.all(14),
              child: Row(
                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                children: [
                  Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        storeName,
                        style: const TextStyle(
                          fontSize: 15,
                          fontWeight: FontWeight.w800,
                          color: Color(0xFF1E1E1E),
                        ),
                      ),
                      const SizedBox(height: 3),
                      Row(
                        children: [
                          SvgPicture.asset(
                            'assets/svg/Star.svg',
                            width: 12,
                            height: 12,
                          ),
                          const SizedBox(width: 4),
                          Text(
                            subtitle,
                            style: const TextStyle(
                              fontSize: 11.5,
                              color: Color(0xFF6B7280),
                            ),
                          ),
                        ],
                      ),
                    ],
                  ),
                  Container(
                    width: 28,
                    height: 28,
                    decoration: const BoxDecoration(
                      color: Color(0xFFF3F4F6),
                      shape: BoxShape.circle,
                    ),
                    child: Icon(
                      isExpanded ? Icons.keyboard_arrow_up : Icons.keyboard_arrow_down,
                      size: 18,
                      color: const Color(0xFF4B5563),
                    ),
                  ),
                ],
              ),
            ),
          ),
          if (isExpanded && items.isNotEmpty) ...[
            const Divider(height: 1, color: Color(0xFFF3F4F6)),
            ...List.generate(items.length, (index) {
              return Column(
                children: [
                  _buildStoreItemRow(items[index], () => _updateQuantity(items, index, -1), () => _updateQuantity(items, index, 1)),
                  if (index < items.length - 1)
                    const Divider(height: 1, color: Color(0xFFF3F4F6), indent: 14, endIndent: 14),
                ],
              );
            }),
            if (showEstimateBanner)
              Padding(
                padding: const EdgeInsets.fromLTRB(14, 4, 14, 14),
                child: Container(
                  padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 10),
                  decoration: BoxDecoration(
                    color: const Color(0xFFECFDF5),
                    borderRadius: BorderRadius.circular(10),
                    border: Border.all(color: const Color(0xFFA7F3D0)),
                  ),
                  child: Row(
                    children: const [
                      Icon(Icons.delivery_dining_rounded, size: 18, color: Color(0xFF047857)),
                      SizedBox(width: 8),
                      Text(
                        'Estimated delivery: 10 - 15 mins',
                        style: TextStyle(
                          fontSize: 12,
                          fontWeight: FontWeight.w600,
                          color: Color(0xFF047857),
                        ),
                      ),
                    ],
                  ),
                ),
              ),
          ],
        ],
      ),
    );
  }

  Widget _buildStoreItemRow(
    CartItem item,
    VoidCallback onDecrement,
    VoidCallback onIncrement,
  ) {
    return Padding(
      padding: const EdgeInsets.all(14),
      child: Row(
        children: [
          Container(
            width: 56,
            height: 56,
            padding: const EdgeInsets.all(4),
            decoration: BoxDecoration(
              color: const Color(0xFFFFFCF4),
              borderRadius: BorderRadius.circular(12),
              border: Border.all(color: const Color(0xFFF0EFEA)),
            ),
            child: Image.asset(
              item.product.imagePath,
              fit: BoxFit.contain,
              errorBuilder: (_, _, _) => const Icon(
                Icons.shopping_bag_outlined,
                color: Color(0xFFBDBDBD),
              ),
            ),
          ),
          const SizedBox(width: 12),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  item.product.title,
                  style: const TextStyle(
                    fontSize: 14,
                    fontWeight: FontWeight.w700,
                    color: Color(0xFF1F1F1F),
                  ),
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                ),
                const SizedBox(height: 2),
                Text(
                  item.variantDescription,
                  style: const TextStyle(
                    fontSize: 11.5,
                    color: Color(0xFF9CA3AF),
                  ),
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                ),
                const SizedBox(height: 5),
                Row(
                  children: [
                    Text(
                      '₹${item.product.currentPrice.toInt()}',
                      style: const TextStyle(
                        fontSize: 14,
                        fontWeight: FontWeight.w800,
                        color: Color(0xFF1F1F1F),
                      ),
                    ),
                    const SizedBox(width: 6),
                    Text(
                      '₹${item.product.originalPrice.toInt()}',
                      style: const TextStyle(
                        fontSize: 11,
                        decoration: TextDecoration.lineThrough,
                        color: Color(0xFF9CA3AF),
                      ),
                    ),
                    const SizedBox(width: 6),
                    Text(
                      '${item.product.discountPercent}% off',
                      style: const TextStyle(
                        fontSize: 11,
                        fontWeight: FontWeight.w700,
                        color: Color(0xFF16A34A),
                      ),
                    ),
                  ],
                ),
              ],
            ),
          ),
          const SizedBox(width: 8),
          Container(
            height: 30,
            decoration: BoxDecoration(
              color: Colors.white,
              borderRadius: BorderRadius.circular(16),
              border: Border.all(color: const Color(0xFFE5E7EB)),
            ),
            child: Row(
              mainAxisSize: MainAxisSize.min,
              children: [
                GestureDetector(
                  onTap: onDecrement,
                  behavior: HitTestBehavior.opaque,
                  child: const Padding(
                    padding: EdgeInsets.symmetric(horizontal: 8, vertical: 4),
                    child: Icon(Icons.remove, size: 15, color: Color(0xFFF5B014)),
                  ),
                ),
                Text(
                  '${item.quantity}',
                  style: const TextStyle(
                    fontSize: 12.5,
                    fontWeight: FontWeight.w700,
                    color: Color(0xFFF5B014),
                  ),
                ),
                GestureDetector(
                  onTap: onIncrement,
                  behavior: HitTestBehavior.opaque,
                  child: const Padding(
                    padding: EdgeInsets.symmetric(horizontal: 8, vertical: 4),
                    child: Icon(Icons.add, size: 15, color: Color(0xFFF5B014)),
                  ),
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildCouponCard() {
    return GestureDetector(
      onTap: () {
        setState(() {
          _couponApplied = !_couponApplied;
        });
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(
            content: Text(
              _couponApplied ? 'Coupon WELCOME40 applied! Saved ₹40' : 'Coupon removed',
            ),
            duration: const Duration(milliseconds: 700),
          ),
        );
      },
      child: Container(
        padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 14),
        decoration: BoxDecoration(
          color: Colors.white,
          borderRadius: BorderRadius.circular(14),
          border: Border.all(color: const Color(0xFFF0EFEA)),
        ),
        child: Row(
          children: [
            Container(
              padding: const EdgeInsets.all(6),
              decoration: BoxDecoration(
                color: const Color(0xFFFEF3C7),
                borderRadius: BorderRadius.circular(8),
              ),
              child: const Icon(
                Icons.local_offer_rounded,
                color: Color(0xFFD97706),
                size: 16,
              ),
            ),
            const SizedBox(width: 12),
            Expanded(
              child: Text(
                _couponApplied ? 'WELCOME40 Applied (-₹40)' : 'Apply coupon',
                style: TextStyle(
                  fontSize: 14,
                  fontWeight: _couponApplied ? FontWeight.w700 : FontWeight.w500,
                  color: _couponApplied ? const Color(0xFF16A34A) : const Color(0xFF374151),
                ),
              ),
            ),
            SvgPicture.asset(
              'assets/svg/right_arrow.svg',
              width: 14,
              height: 14,
              colorFilter: const ColorFilter.mode(
                Color(0xFF4B5563),
                BlendMode.srcIn,
              ),
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildExpressDeliveryCard() {
    return Container(
      padding: const EdgeInsets.all(14),
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(14),
        border: Border.all(color: const Color(0xFFF0EFEA)),
      ),
      child: Row(
        children: [
          Container(
            width: 38,
            height: 38,
            decoration: const BoxDecoration(
              color: Color(0xFFF3F4F6),
              shape: BoxShape.circle,
            ),
            alignment: Alignment.center,
            child: SvgPicture.asset(
              'assets/svg/clock.svg',
              width: 18,
              height: 18,
              colorFilter: const ColorFilter.mode(
                Color(0xFF374151),
                BlendMode.srcIn,
              ),
            ),
          ),
          const SizedBox(width: 12),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                const Text(
                  'Delivering In',
                  style: TextStyle(
                    fontSize: 11,
                    color: Color(0xFF6B7280),
                  ),
                ),
                const SizedBox(height: 2),
                Row(
                  children: [
                    const Text(
                      '10 - 20 min',
                      style: TextStyle(
                        fontSize: 15,
                        fontWeight: FontWeight.w800,
                        color: Color(0xFF1E1E1E),
                      ),
                    ),
                    const SizedBox(width: 8),
                    Container(
                      padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 2),
                      decoration: BoxDecoration(
                        color: const Color(0xFFF59E0B),
                        borderRadius: BorderRadius.circular(4),
                      ),
                      child: const Text(
                        'EXPRESS',
                        style: TextStyle(
                          fontSize: 9,
                          fontWeight: FontWeight.w800,
                          color: Colors.white,
                        ),
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: 2),
                const Text(
                  'Fast delivery to your doorstep',
                  style: TextStyle(
                    fontSize: 11,
                    color: Color(0xFF9CA3AF),
                  ),
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildBillDetailsCard() {
    return Container(
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(16),
        border: Border.all(color: const Color(0xFFF0EFEA)),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          const Text(
            'Bill Details',
            style: TextStyle(
              fontSize: 15,
              fontWeight: FontWeight.w800,
              color: Color(0xFF1E1E1E),
            ),
          ),
          const SizedBox(height: 12),
          Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              const Text(
                'Item Total',
                style: TextStyle(fontSize: 13, color: Color(0xFF4B5563)),
              ),
              Text(
                '₹${_itemTotal.toInt()}',
                style: const TextStyle(
                  fontSize: 13.5,
                  fontWeight: FontWeight.w700,
                  color: Color(0xFF1E1E1E),
                ),
              ),
            ],
          ),
          const SizedBox(height: 2),
          Text(
            'Saved ₹${_totalSavings.toInt()}',
            style: const TextStyle(
              fontSize: 11,
              fontWeight: FontWeight.w600,
              color: Color(0xFF16A34A),
            ),
          ),
          const SizedBox(height: 10),
          Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: const [
              Text(
                'Delivery Fee',
                style: TextStyle(fontSize: 13, color: Color(0xFF4B5563)),
              ),
              Text(
                'FREE',
                style: TextStyle(
                  fontSize: 13,
                  fontWeight: FontWeight.w700,
                  color: Color(0xFF16A34A),
                ),
              ),
            ],
          ),
          const SizedBox(height: 2),
          const Text(
            'Free above ₹300',
            style: TextStyle(fontSize: 10.5, color: Color(0xFF9CA3AF)),
          ),
          const SizedBox(height: 10),
          Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: const [
              Text(
                'Platform Fee',
                style: TextStyle(fontSize: 13, color: Color(0xFF4B5563)),
              ),
              Text(
                '₹3',
                style: TextStyle(
                  fontSize: 13.5,
                  fontWeight: FontWeight.w700,
                  color: Color(0xFF1E1E1E),
                ),
              ),
            ],
          ),
          const SizedBox(height: 12),
          const Divider(height: 1, color: Color(0xFFF0EFEA)),
          const SizedBox(height: 12),
          Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  const Text(
                    'Total Payable',
                    style: TextStyle(
                      fontSize: 15,
                      fontWeight: FontWeight.w800,
                      color: Color(0xFF1E1E1E),
                    ),
                  ),
                  const SizedBox(height: 2),
                  Text(
                    '🎉 Total savings: ₹${_totalSavings.toInt()}',
                    style: const TextStyle(
                      fontSize: 11.5,
                      fontWeight: FontWeight.w600,
                      color: Color(0xFF16A34A),
                    ),
                  ),
                ],
              ),
              Text(
                '₹${_finalTotal.toInt()}',
                style: const TextStyle(
                  fontSize: 20,
                  fontWeight: FontWeight.w800,
                  color: Color(0xFF1E1E1E),
                ),
              ),
            ],
          ),
        ],
      ),
    );
  }

  Widget _buildBottomCheckoutBar({VoidCallback? onPlaceOrderOverride}) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 12),
      decoration: BoxDecoration(
        color: Colors.white,
        border: const Border(top: BorderSide(color: Color(0xFFE5E7EB))),
        boxShadow: [
          BoxShadow(
            color: Colors.black.withValues(alpha: 0.05),
            blurRadius: 10,
            offset: const Offset(0, -3),
          ),
        ],
      ),
      child: SafeArea(
        top: false,
        child: Row(
          children: [
            // Pay Using trigger -> opens Payment Options bottom sheet
            GestureDetector(
              onTap: _showPaymentOptionsSheet,
              behavior: HitTestBehavior.opaque,
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                mainAxisSize: MainAxisSize.min,
                children: [
                  Row(
                    children: const [
                      Text(
                        'Pay Using',
                        style: TextStyle(
                          fontSize: 10.5,
                          color: Color(0xFF6B7280),
                          fontWeight: FontWeight.w500,
                        ),
                      ),
                      SizedBox(width: 4),
                      Icon(Icons.keyboard_arrow_up, size: 14, color: Color(0xFF4B5563)),
                    ],
                  ),
                  const SizedBox(height: 3),
                  Row(
                    children: [
                      Container(
                        width: 22,
                        height: 22,
                        decoration: const BoxDecoration(
                          color: Color(0xFF5F259F),
                          shape: BoxShape.circle,
                        ),
                        alignment: Alignment.center,
                        child: const Text(
                          'पे',
                          style: TextStyle(
                            color: Colors.white,
                            fontSize: 11,
                            fontWeight: FontWeight.w700,
                          ),
                        ),
                      ),
                      const SizedBox(width: 8),
                      Text(
                        _selectedPaymentMethod,
                        style: const TextStyle(
                          fontSize: 13.5,
                          fontWeight: FontWeight.w700,
                          color: Color(0xFF1E1E1E),
                        ),
                      ),
                    ],
                  ),
                ],
              ),
            ),

            const Spacer(),

            // Place Order Button
            GestureDetector(
              onTap: onPlaceOrderOverride ?? _onPlaceOrder,
              behavior: HitTestBehavior.opaque,
              child: Container(
                height: 48,
                padding: const EdgeInsets.symmetric(horizontal: 28),
                decoration: BoxDecoration(
                  color: const Color(0xFFF5B014),
                  borderRadius: BorderRadius.circular(14),
                ),
                alignment: Alignment.center,
                child: const Text(
                  'Place Order',
                  style: TextStyle(
                    fontSize: 15,
                    fontWeight: FontWeight.w700,
                    color: Colors.black,
                  ),
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }
}
