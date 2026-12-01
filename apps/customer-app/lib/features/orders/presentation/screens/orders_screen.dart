import 'package:fillcart_customer/features/search/presentation/screens/search_screen.dart';
import 'package:fillcart_customer/features/shop/data/models/product_model.dart';
import 'package:fillcart_customer/features/shop/presentation/screens/cart_screen.dart';
import 'package:fillcart_customer/features/shop/presentation/screens/order_tracking_screen.dart';
import 'package:fillcart_customer/features/shop/presentation/screens/product_details_screen.dart';
import 'package:fillcart_customer/features/shop/presentation/widgets/product_card.dart';
import 'package:fillcart_customer/features/shop/presentation/widgets/storefront_bottom_nav.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_svg/flutter_svg.dart';

/// Orders Screen matching Figma references:
/// - Buy Again tab (2-column product grid)
/// - Order History tab (Delivered / Cancelled order cards)
/// - Active Order card shown above tabs when [showActiveOrder] is true.
class OrdersScreen extends StatefulWidget {
  final int initialTabIndex;
  final bool showActiveOrder;

  const OrdersScreen({
    super.key,
    this.initialTabIndex = 0,
    this.showActiveOrder = false,
  });

  @override
  State<OrdersScreen> createState() => _OrdersScreenState();
}

class _OrdersScreenState extends State<OrdersScreen> {
  late int _selectedTabIndex;
  late List<ProductItem> _buyAgainProducts;
  final Set<int> _expandedHistoryIndices = {};

  final List<Map<String, dynamic>> _orderHistory = [
    {
      'id': 'ORD-8790',
      'status': 'Delivered',
      'date': 'Aug 10, 2026 • 2 items',
      'price': '₹40.50',
      'rating': 5,
      'review': '"Super fast delivery! Everything was fresh."',
      'image': 'assets/products/Skin_Care.png',
      'items': [
        {
          'name': 'Vitamin C Glow Serum',
          'qty': 'Qty 1 • \$18.50 each',
          'price': '₹18.50',
          'image': 'assets/products/Skin_Care.png',
        },
        {
          'name': 'Matte Lipstick Set',
          'qty': 'Qty 1 • \$22.00 each',
          'price': '₹22.00',
          'image': 'assets/products/Bath&Oral_Essentails.png',
        },
      ],
    },
    {
      'id': 'ORD-8763',
      'status': 'Delivered',
      'date': 'Aug 8, 2026 • 2 items',
      'price': '₹3,423',
      'rating': 0,
      'review': null,
      'image': 'assets/products/Notebooks.png',
      'items': [
        {
          'name': 'Leather Journal A5',
          'qty': 'Qty 2 • \$14.99 each',
          'price': '₹2,998',
          'image': 'assets/products/Notebooks.png',
        },
        {
          'name': 'Neon Sticky Notes 200pk',
          'qty': 'Qty 1 • \$4.25 each',
          'price': '₹425',
          'image': 'assets/products/Files&Folder.png',
        },
      ],
    },
    {
      'id': 'ORD-8741',
      'status': 'Cancelled',
      'date': 'Aug 5, 2026 • 1 item',
      'price': '₹39.99',
      'rating': null,
      'review': null,
      'image': 'assets/products/Mobile_Acceciories.png',
      'items': [
        {
          'name': 'Fast Charging Cable',
          'qty': 'Qty 1 • \$39.99 each',
          'price': '₹39.99',
          'image': 'assets/products/Mobile_Acceciories.png',
        },
      ],
    },
    {
      'id': 'ORD-8790',
      'status': 'Delivered',
      'date': 'Aug 10, 2026 • 2 items',
      'price': '₹40.50',
      'rating': 5,
      'review': '"Super fast delivery! Everything was fresh."',
      'image': 'assets/products/Skin_Care.png',
      'items': [
        {
          'name': 'Vitamin C Glow Serum',
          'qty': 'Qty 1 • \$18.50 each',
          'price': '₹18.50',
          'image': 'assets/products/Skin_Care.png',
        },
        {
          'name': 'Matte Lipstick Set',
          'qty': 'Qty 1 • \$22.00 each',
          'price': '₹22.00',
          'image': 'assets/products/Bath&Oral_Essentails.png',
        },
      ],
    },
  ];

  @override
  void initState() {
    super.initState();
    _selectedTabIndex = widget.initialTabIndex;
    _buyAgainProducts = [
      const ProductItem(
        id: 'ba_1',
        title: 'Fortune Atta',
        weight: '1 kg',
        optionsCount: '2 options',
        currentPrice: 281,
        originalPrice: 342,
        discountPercent: 18,
        rating: 4.8,
        reviewCount: '3.5K',
        imagePath: 'assets/products/fortune_atta.png',
      ),
      const ProductItem(
        id: 'ba_2',
        title: 'Fortune Atta',
        weight: '1 kg',
        optionsCount: '2 options',
        currentPrice: 59,
        originalPrice: 160,
        discountPercent: 17,
        rating: 4.8,
        reviewCount: '3.5K',
        imagePath: 'assets/products/fortune_atta.png',
      ),
      const ProductItem(
        id: 'ba_3',
        title: 'Fortune Atta',
        weight: '1 kg',
        optionsCount: '2 options',
        currentPrice: 59,
        originalPrice: 160,
        discountPercent: 17,
        rating: 4.8,
        reviewCount: '3.5K',
        imagePath: 'assets/products/fortune_atta.png',
      ),
      const ProductItem(
        id: 'ba_4',
        title: 'Fortune Atta',
        weight: '1 kg',
        optionsCount: '2 options',
        currentPrice: 59,
        originalPrice: 160,
        discountPercent: 17,
        rating: 4.8,
        reviewCount: '3.5K',
        imagePath: 'assets/products/fortune_atta.png',
      ),
      const ProductItem(
        id: 'ba_5',
        title: 'Fortune Atta',
        weight: '1 kg',
        optionsCount: '2 options',
        currentPrice: 59,
        originalPrice: 160,
        discountPercent: 17,
        rating: 4.8,
        reviewCount: '3.5K',
        imagePath: 'assets/products/fortune_atta.png',
      ),
      const ProductItem(
        id: 'ba_6',
        title: 'Fortune Atta',
        weight: '1 kg',
        optionsCount: '2 options',
        currentPrice: 59,
        originalPrice: 160,
        discountPercent: 17,
        rating: 4.8,
        reviewCount: '3.5K',
        imagePath: 'assets/products/fortune_atta.png',
      ),
      const ProductItem(
        id: 'ba_7',
        title: 'Aashirvaad Atta',
        weight: '5 kg',
        optionsCount: '3 options',
        currentPrice: 240,
        originalPrice: 275,
        discountPercent: 12,
        rating: 4.6,
        reviewCount: '5K',
        imagePath: 'assets/products/aashirvaad_atta.png',
      ),
      const ProductItem(
        id: 'ba_8',
        title: 'Pillsbury Atta',
        weight: '2.5 kg',
        optionsCount: '4 options',
        currentPrice: 130,
        originalPrice: 145,
        discountPercent: 10,
        rating: 4.7,
        reviewCount: '4K',
        imagePath: 'assets/products/nature_fresh_atta.png',
      ),
    ];
  }

  void _onOpenSearch() {
    Navigator.of(context).push(
      MaterialPageRoute<void>(builder: (_) => const SearchScreen()),
    );
  }

  void _onOpenCart() {
    Navigator.of(context).push(
      MaterialPageRoute<void>(builder: (_) => const CartScreen()),
    );
  }

  void _onTrackOrder() {
    Navigator.of(context).push(
      MaterialPageRoute<void>(builder: (_) => const OrderTrackingScreen()),
    );
  }

  void _onProductTap(ProductItem product) {
    Navigator.of(context).push(
      MaterialPageRoute<void>(
        builder: (_) => ProductDetailsScreen(product: product),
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
        body: Stack(
          children: [
            Positioned.fill(
              bottom: 64,
              child: SafeArea(
                bottom: false,
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    _buildTopBar(),
                    Expanded(
                      child: SingleChildScrollView(
                        physics: const BouncingScrollPhysics(),
                        padding: const EdgeInsets.only(bottom: 24),
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.stretch,
                          children: [
                            if (widget.showActiveOrder) ...[
                              const SizedBox(height: 12),
                              _buildActiveOrderCard(),
                            ],
                            const SizedBox(height: 14),
                            _buildSegmentedTabs(),
                            const SizedBox(height: 14),
                            if (_selectedTabIndex == 0)
                              _buildBuyAgainTab()
                            else
                              _buildOrderHistoryTab(),
                          ],
                        ),
                      ),
                    ),
                  ],
                ),
              ),
            ),
            const Positioned(
              left: 0,
              right: 0,
              bottom: 0,
              child: StorefrontBottomNav(currentIndex: 3),
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildTopBar() {
    return Padding(
      padding: const EdgeInsets.fromLTRB(16, 10, 16, 4),
      child: Row(
        children: [
          GestureDetector(
            onTap: () => Navigator.of(context).maybePop(),
            child: Container(
              width: 38,
              height: 38,
              decoration: BoxDecoration(
                color: Colors.white,
                shape: BoxShape.circle,
                border: Border.all(color: const Color(0xFFE5E7EB)),
              ),
              alignment: Alignment.center,
              child: SvgPicture.asset(
                'assets/svg/Back.svg',
                width: 16,
                height: 16,
                colorFilter: const ColorFilter.mode(
                  Color(0xFF1E1E1E),
                  BlendMode.srcIn,
                ),
              ),
            ),
          ),
          const SizedBox(width: 12),
          const Text(
            'Orders',
            style: TextStyle(
              fontSize: 18,
              fontWeight: FontWeight.w700,
              color: Color(0xFF1E1E1E),
            ),
          ),
          const Spacer(),
          GestureDetector(
            onTap: _onOpenSearch,
            child: Container(
              width: 38,
              height: 38,
              decoration: BoxDecoration(
                color: Colors.white,
                shape: BoxShape.circle,
                border: Border.all(color: const Color(0xFFE5E7EB)),
              ),
              alignment: Alignment.center,
              child: SvgPicture.asset(
                'assets/svg/search.svg',
                width: 18,
                height: 18,
                colorFilter: const ColorFilter.mode(
                  Color(0xFF1E1E1E),
                  BlendMode.srcIn,
                ),
              ),
            ),
          ),
          const SizedBox(width: 10),
          GestureDetector(
            onTap: _onOpenCart,
            child: Container(
              width: 38,
              height: 38,
              decoration: BoxDecoration(
                color: Colors.white,
                shape: BoxShape.circle,
                border: Border.all(color: const Color(0xFFE5E7EB)),
              ),
              alignment: Alignment.center,
              child: SvgPicture.asset(
                'assets/svg/Cart.svg',
                width: 18,
                height: 18,
                colorFilter: const ColorFilter.mode(
                  Color(0xFF1E1E1E),
                  BlendMode.srcIn,
                ),
              ),
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildActiveOrderCard() {
    return Padding(
      padding: const EdgeInsets.symmetric(horizontal: 16),
      child: Container(
        clipBehavior: Clip.antiAlias,
        decoration: BoxDecoration(
          color: Colors.white,
          borderRadius: BorderRadius.circular(18),
          border: Border.all(color: const Color(0xFFF0EFEA)),
          boxShadow: [
            BoxShadow(
              color: Colors.black.withValues(alpha: 0.04),
              blurRadius: 12,
              offset: const Offset(0, 4),
            ),
          ],
        ),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            // Top yellow status bar
            Container(
              padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 8),
              color: const Color(0xFFF5B800),
              child: Row(
                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                children: const [
                  Text(
                    '🛵 Out for delivery',
                    style: TextStyle(
                      fontSize: 12.5,
                      fontWeight: FontWeight.w700,
                      color: Color(0xFF1E1E1E),
                    ),
                  ),
                  Text(
                    '⚡ 4 min',
                    style: TextStyle(
                      fontSize: 12,
                      fontWeight: FontWeight.w700,
                      color: Color(0xFF1E1E1E),
                    ),
                  ),
                ],
              ),
            ),

            Padding(
              padding: const EdgeInsets.all(14),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  // Store Info
                  Row(
                    children: [
                      ClipRRect(
                        borderRadius: BorderRadius.circular(10),
                        child: Image.asset(
                          'assets/images/burger_co.png',
                          width: 48,
                          height: 48,
                          fit: BoxFit.cover,
                          errorBuilder: (_, _, _) => Container(
                            width: 48,
                            height: 48,
                            color: const Color(0xFFF3F4F6),
                            child: const Icon(Icons.store),
                          ),
                        ),
                      ),
                      const SizedBox(width: 12),
                      Expanded(
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: const [
                            Text(
                              'Fresh Mart',
                              style: TextStyle(
                                fontSize: 15,
                                fontWeight: FontWeight.w700,
                                color: Color(0xFF1E1E1E),
                              ),
                            ),
                            SizedBox(height: 2),
                            Text(
                              'Order #VL-9842\nPlaced at 9:38 AM • 3 Items',
                              style: TextStyle(
                                fontSize: 11,
                                color: Color(0xFF6B7280),
                                height: 1.3,
                              ),
                            ),
                          ],
                        ),
                      ),
                    ],
                  ),

                  const SizedBox(height: 16),

                  // 4-step Progress Stepper
                  Row(
                    children: [
                      _buildStepNode('Order\nplaced', isDone: true),
                      _buildStepLine(isDone: true),
                      _buildStepNode('Picking\nitems', isDone: true),
                      _buildStepLine(isDone: true),
                      _buildStepNode('Out for\nDelivery', isActive: true),
                      _buildStepLine(isDone: false),
                      _buildStepNode('Delivered'),
                    ],
                  ),

                  const SizedBox(height: 14),

                  // Delivery Partner Row
                  Container(
                    padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 10),
                    decoration: BoxDecoration(
                      color: const Color(0xFFF6F5F2),
                      borderRadius: BorderRadius.circular(12),
                    ),
                    child: Row(
                      children: [
                        ClipOval(
                          child: Image.asset(
                            'assets/images/rider_avatar.png',
                            width: 36,
                            height: 36,
                            fit: BoxFit.cover,
                            errorBuilder: (_, _, _) => const CircleAvatar(
                              radius: 18,
                              child: Icon(Icons.person, size: 18),
                            ),
                          ),
                        ),
                        const SizedBox(width: 10),
                        Expanded(
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: const [
                              Text(
                                'Arjun S.',
                                style: TextStyle(
                                  fontSize: 13,
                                  fontWeight: FontWeight.w700,
                                  color: Color(0xFF1E1E1E),
                                ),
                              ),
                              Text(
                                '★ 4.9 • Delivery partner',
                                style: TextStyle(
                                  fontSize: 10.5,
                                  color: Color(0xFF6B7280),
                                ),
                              ),
                            ],
                          ),
                        ),
                        Container(
                          width: 32,
                          height: 32,
                          decoration: BoxDecoration(
                            color: const Color(0xFFFEF9C3),
                            borderRadius: BorderRadius.circular(8),
                          ),
                          alignment: Alignment.center,
                          child: SvgPicture.asset(
                            'assets/svg/call.svg',
                            width: 15,
                            height: 15,
                          ),
                        ),
                        const SizedBox(width: 8),
                        Container(
                          width: 32,
                          height: 32,
                          decoration: BoxDecoration(
                            color: const Color(0xFFFEF9C3),
                            borderRadius: BorderRadius.circular(8),
                          ),
                          alignment: Alignment.center,
                          child: SvgPicture.asset(
                            'assets/svg/message.svg',
                            width: 15,
                            height: 15,
                          ),
                        ),
                      ],
                    ),
                  ),

                  const SizedBox(height: 14),

                  const Text(
                    'Products',
                    style: TextStyle(
                      fontSize: 12,
                      color: Color(0xFF6B7280),
                      fontWeight: FontWeight.w600,
                    ),
                  ),
                  const SizedBox(height: 8),
                  Row(
                    mainAxisAlignment: MainAxisAlignment.spaceBetween,
                    children: const [
                      Text('Fortune Atta 5kg', style: TextStyle(fontSize: 13, fontWeight: FontWeight.w600)),
                      Text('₹200', style: TextStyle(fontSize: 13, fontWeight: FontWeight.w700)),
                    ],
                  ),
                  const Text('Qty 2', style: TextStyle(fontSize: 10.5, color: Color(0xFF9CA3AF))),
                  const SizedBox(height: 8),
                  Row(
                    mainAxisAlignment: MainAxisAlignment.spaceBetween,
                    children: const [
                      Text('Oil 900ml', style: TextStyle(fontSize: 13, fontWeight: FontWeight.w600)),
                      Text('₹150.00', style: TextStyle(fontSize: 13, fontWeight: FontWeight.w700)),
                    ],
                  ),
                  const Text('Qty 2', style: TextStyle(fontSize: 10.5, color: Color(0xFF9CA3AF))),

                  const SizedBox(height: 12),
                  const Divider(height: 1, color: Color(0xFFF0EFEA)),
                  const SizedBox(height: 10),

                  Row(
                    mainAxisAlignment: MainAxisAlignment.spaceBetween,
                    children: const [
                      Text('Order Total', style: TextStyle(fontSize: 13, color: Color(0xFF6B7280))),
                      Text(
                        '₹350',
                        style: TextStyle(
                          fontSize: 16,
                          fontWeight: FontWeight.w800,
                          color: Color(0xFF1E1E1E),
                        ),
                      ),
                    ],
                  ),

                  const SizedBox(height: 14),

                  GestureDetector(
                    onTap: _onTrackOrder,
                    behavior: HitTestBehavior.opaque,
                    child: Container(
                      height: 44,
                      decoration: BoxDecoration(
                        color: const Color(0xFFFFFCF4),
                        borderRadius: BorderRadius.circular(22),
                        border: Border.all(color: const Color(0xFFF5B800)),
                      ),
                      alignment: Alignment.center,
                      child: const Text(
                        'Track Order',
                        style: TextStyle(
                          fontSize: 14,
                          fontWeight: FontWeight.w700,
                          color: Color(0xFFF5B800),
                        ),
                      ),
                    ),
                  ),
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildStepNode(String label, {bool isDone = false, bool isActive = false}) {
    return Column(
      children: [
        Container(
          width: 22,
          height: 22,
          decoration: BoxDecoration(
            shape: BoxShape.circle,
            color: isDone
                ? const Color(0xFF16A34A)
                : isActive
                    ? const Color(0xFFF5B800)
                    : const Color(0xFFE5E7EB),
          ),
          alignment: Alignment.center,
          child: isDone
              ? const Icon(Icons.check, size: 13, color: Colors.white)
              : isActive
                  ? Container(
                      width: 8,
                      height: 8,
                      decoration: const BoxDecoration(
                        shape: BoxShape.circle,
                        color: Colors.white,
                      ),
                    )
                  : null,
        ),
        const SizedBox(height: 4),
        Text(
          label,
          textAlign: TextAlign.center,
          style: TextStyle(
            fontSize: 9,
            fontWeight: isDone || isActive ? FontWeight.w600 : FontWeight.w400,
            color: isDone
                ? const Color(0xFF16A34A)
                : isActive
                    ? const Color(0xFFD97706)
                    : const Color(0xFF9CA3AF),
            height: 1.15,
          ),
        ),
      ],
    );
  }

  Widget _buildStepLine({required bool isDone}) {
    return Expanded(
      child: Container(
        height: 2,
        margin: const EdgeInsets.only(bottom: 22),
        color: isDone ? const Color(0xFF16A34A) : const Color(0xFFE5E7EB),
      ),
    );
  }

  Widget _buildSegmentedTabs() {
    return Padding(
      padding: const EdgeInsets.symmetric(horizontal: 16),
      child: Container(
        padding: const EdgeInsets.all(4),
        decoration: BoxDecoration(
          color: Colors.white,
          borderRadius: BorderRadius.circular(28),
          border: Border.all(color: const Color(0xFFF0EFEA)),
        ),
        child: Row(
          children: [
            Expanded(
              child: GestureDetector(
                onTap: () => setState(() => _selectedTabIndex = 0),
                child: Container(
                  height: 40,
                  decoration: BoxDecoration(
                    color: _selectedTabIndex == 0
                        ? const Color(0xFFF5B800)
                        : Colors.transparent,
                    borderRadius: BorderRadius.circular(24),
                  ),
                  alignment: Alignment.center,
                  child: Text(
                    'Buy Again',
                    style: TextStyle(
                      fontSize: 13.5,
                      fontWeight: _selectedTabIndex == 0 ? FontWeight.w700 : FontWeight.w600,
                      color: _selectedTabIndex == 0
                          ? const Color(0xFF1E1E1E)
                          : const Color(0xFF4B5563),
                    ),
                  ),
                ),
              ),
            ),
            Expanded(
              child: GestureDetector(
                onTap: () => setState(() => _selectedTabIndex = 1),
                child: Container(
                  height: 40,
                  decoration: BoxDecoration(
                    color: _selectedTabIndex == 1
                        ? const Color(0xFFF5B800)
                        : Colors.transparent,
                    borderRadius: BorderRadius.circular(24),
                  ),
                  alignment: Alignment.center,
                  child: Text(
                    'Order History',
                    style: TextStyle(
                      fontSize: 13.5,
                      fontWeight: _selectedTabIndex == 1 ? FontWeight.w700 : FontWeight.w600,
                      color: _selectedTabIndex == 1
                          ? const Color(0xFF1E1E1E)
                          : const Color(0xFF4B5563),
                    ),
                  ),
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildBuyAgainTab() {
    return Column(
      children: [
        const Padding(
          padding: EdgeInsets.symmetric(horizontal: 32),
          child: Text(
            'Items from your past orders — add them back with one tap.',
            textAlign: TextAlign.center,
            style: TextStyle(
              fontSize: 12,
              color: Color(0xFF6B7280),
              height: 1.35,
            ),
          ),
        ),
        const SizedBox(height: 14),
        GridView.builder(
          shrinkWrap: true,
          physics: const NeverScrollableScrollPhysics(),
          padding: const EdgeInsets.symmetric(horizontal: 16),
          itemCount: _buyAgainProducts.length,
          gridDelegate: const SliverGridDelegateWithFixedCrossAxisCount(
            crossAxisCount: 2,
            crossAxisSpacing: 12,
            mainAxisSpacing: 16,
            childAspectRatio: 0.60,
          ),
          itemBuilder: (context, index) {
            final product = _buyAgainProducts[index];
            return ProductCard(
              product: product,
              onTap: () => _onProductTap(product),
              onAddToCart: () {
                ScaffoldMessenger.of(context).showSnackBar(
                  SnackBar(
                    content: Text('${product.title} added to cart!'),
                    duration: const Duration(milliseconds: 700),
                    action: SnackBarAction(
                      label: 'VIEW CART',
                      textColor: const Color(0xFFF5B800),
                      onPressed: _onOpenCart,
                    ),
                  ),
                );
              },
              onToggleFavorite: () {
                setState(() {
                  _buyAgainProducts[index] = product.copyWith(
                    isFavorite: !product.isFavorite,
                  );
                });
              },
            );
          },
        ),
      ],
    );
  }

  Widget _buildOrderHistoryTab() {
    return ListView.separated(
      shrinkWrap: true,
      physics: const NeverScrollableScrollPhysics(),
      padding: const EdgeInsets.symmetric(horizontal: 16),
      itemCount: _orderHistory.length,
      separatorBuilder: (_, _) => const SizedBox(height: 12),
      itemBuilder: (context, index) {
        final order = _orderHistory[index];
        final isDelivered = order['status'] == 'Delivered';
        final isExpanded = _expandedHistoryIndices.contains(index);
        final rating = order['rating'] as int?;
        final review = order['review'] as String?;
        final items = order['items'] as List<Map<String, String>>;

        return GestureDetector(
          onTap: () {
            setState(() {
              if (isExpanded) {
                _expandedHistoryIndices.remove(index);
              } else {
                _expandedHistoryIndices.add(index);
              }
            });
          },
          child: Container(
            padding: const EdgeInsets.all(14),
            decoration: BoxDecoration(
              color: Colors.white,
              borderRadius: BorderRadius.circular(16),
              border: Border.all(
                color: isExpanded
                    ? const Color(0xFFFAD2C8)
                    : const Color(0xFFF0EFEA),
              ),
              boxShadow: [
                BoxShadow(
                  color: Colors.black.withValues(alpha: 0.025),
                  blurRadius: 6,
                  offset: const Offset(0, 2),
                ),
              ],
            ),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                Row(
                  children: [
                    ClipRRect(
                      borderRadius: BorderRadius.circular(10),
                      child: Image.asset(
                        order['image'] as String,
                        width: 48,
                        height: 48,
                        fit: BoxFit.cover,
                        errorBuilder: (_, _, _) => Container(
                          width: 48,
                          height: 48,
                          color: const Color(0xFFF3F4F6),
                          child: const Icon(Icons.shopping_bag_outlined),
                        ),
                      ),
                    ),
                    const SizedBox(width: 12),
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Row(
                            children: [
                              Text(
                                order['id'] as String,
                                style: const TextStyle(
                                  fontSize: 14,
                                  fontWeight: FontWeight.w700,
                                  color: Color(0xFF1E1E1E),
                                ),
                              ),
                              const SizedBox(width: 8),
                              Container(
                                padding: const EdgeInsets.symmetric(
                                  horizontal: 8,
                                  vertical: 2,
                                ),
                                decoration: BoxDecoration(
                                  color: isDelivered
                                      ? const Color(0xFFD1FAE5)
                                      : const Color(0xFFFEE2E2),
                                  borderRadius: BorderRadius.circular(10),
                                ),
                                child: Text(
                                  isDelivered ? '✓ Delivered' : '✕ Cancelled',
                                  style: TextStyle(
                                    fontSize: 10.5,
                                    fontWeight: FontWeight.w600,
                                    color: isDelivered
                                        ? const Color(0xFF059669)
                                        : const Color(0xFFDC2626),
                                  ),
                                ),
                              ),
                            ],
                          ),
                          const SizedBox(height: 3),
                          Text(
                            order['date'] as String,
                            style: const TextStyle(
                              fontSize: 11.5,
                              color: Color(0xFF6B7280),
                            ),
                          ),
                          if (rating != null) ...[
                            const SizedBox(height: 4),
                            if (rating > 0)
                              Row(
                                children: List.generate(
                                  rating,
                                  (_) => const Icon(
                                    Icons.star,
                                    size: 13,
                                    color: Color(0xFFF5B800),
                                  ),
                                ),
                              )
                            else
                              Row(
                                children: const [
                                  Icon(
                                    Icons.star_border,
                                    size: 14,
                                    color: Color(0xFFF5B800),
                                  ),
                                  SizedBox(width: 4),
                                  Text(
                                    'Rate this order',
                                    style: TextStyle(
                                      fontSize: 11.5,
                                      fontWeight: FontWeight.w600,
                                      color: Color(0xFFF5B800),
                                    ),
                                  ),
                                ],
                              ),
                          ],
                        ],
                      ),
                    ),
                    Column(
                      crossAxisAlignment: CrossAxisAlignment.end,
                      children: [
                        Text(
                          order['price'] as String,
                          style: const TextStyle(
                            fontSize: 14.5,
                            fontWeight: FontWeight.w800,
                            color: Color(0xFF1E1E1E),
                          ),
                        ),
                        const SizedBox(height: 4),
                        Icon(
                          isExpanded
                              ? Icons.arrow_drop_up
                              : Icons.arrow_drop_down,
                          size: 24,
                          color: isExpanded
                              ? const Color(0xFFF5B800)
                              : const Color(0xFF9CA3AF),
                        ),
                      ],
                    ),
                  ],
                ),
                if (isExpanded) ...[
                  const SizedBox(height: 12),
                  const Divider(height: 1, color: Color(0xFFF0EFEA)),
                  const SizedBox(height: 12),
                  const Text(
                    'Products',
                    style: TextStyle(
                      fontSize: 12.5,
                      fontWeight: FontWeight.w600,
                      color: Color(0xFF78716C),
                    ),
                  ),
                  const SizedBox(height: 10),
                  ...items.map(
                    (item) => Padding(
                      padding: const EdgeInsets.only(bottom: 10),
                      child: Row(
                        children: [
                          ClipRRect(
                            borderRadius: BorderRadius.circular(10),
                            child: Image.asset(
                              item['image']!,
                              width: 44,
                              height: 44,
                              fit: BoxFit.cover,
                              errorBuilder: (_, _, _) => Container(
                                width: 44,
                                height: 44,
                                color: const Color(0xFFF3F4F6),
                              ),
                            ),
                          ),
                          const SizedBox(width: 12),
                          Expanded(
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                Text(
                                  item['name']!,
                                  style: const TextStyle(
                                    fontSize: 13.5,
                                    fontWeight: FontWeight.w600,
                                    color: Color(0xFF1E1E1E),
                                  ),
                                ),
                                const SizedBox(height: 2),
                                Text(
                                  item['qty']!,
                                  style: const TextStyle(
                                    fontSize: 11,
                                    color: Color(0xFF9CA3AF),
                                  ),
                                ),
                              ],
                            ),
                          ),
                          Text(
                            item['price']!,
                            style: const TextStyle(
                              fontSize: 13.5,
                              fontWeight: FontWeight.w700,
                              color: Color(0xFF1E1E1E),
                            ),
                          ),
                        ],
                      ),
                    ),
                  ),
                  const Divider(height: 1, color: Color(0xFFF0EFEA)),
                  const SizedBox(height: 10),
                  Row(
                    mainAxisAlignment: MainAxisAlignment.spaceBetween,
                    children: [
                      const Text(
                        'Order total',
                        style: TextStyle(
                          fontSize: 13,
                          fontWeight: FontWeight.w600,
                          color: Color(0xFF78716C),
                        ),
                      ),
                      Text(
                        order['price'] as String,
                        style: const TextStyle(
                          fontSize: 15,
                          fontWeight: FontWeight.w800,
                          color: Color(0xFF1E1E1E),
                        ),
                      ),
                    ],
                  ),
                  if (rating != null) ...[
                    const SizedBox(height: 12),
                    Container(
                      padding: const EdgeInsets.all(12),
                      decoration: BoxDecoration(
                        color: const Color(0xFFF6F5F2),
                        borderRadius: BorderRadius.circular(12),
                      ),
                      child: review != null
                          ? Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                Row(
                                  children: [
                                    ...List.generate(
                                      rating,
                                      (_) => const Padding(
                                        padding: EdgeInsets.only(right: 2),
                                        child: Icon(
                                          Icons.star,
                                          size: 14,
                                          color: Color(0xFFF5B800),
                                        ),
                                      ),
                                    ),
                                    const SizedBox(width: 6),
                                    const Text(
                                      '✓ Review submitted',
                                      style: TextStyle(
                                        fontSize: 11.5,
                                        fontWeight: FontWeight.w600,
                                        color: Color(0xFF16A34A),
                                      ),
                                    ),
                                  ],
                                ),
                                const SizedBox(height: 6),
                                Text(
                                  review,
                                  style: const TextStyle(
                                    fontSize: 11.5,
                                    fontStyle: FontStyle.italic,
                                    color: Color(0xFF4B5563),
                                  ),
                                ),
                              ],
                            )
                          : Row(
                              children: [
                                Expanded(
                                  child: Column(
                                    crossAxisAlignment:
                                        CrossAxisAlignment.start,
                                    children: const [
                                      Text(
                                        'How was this order?',
                                        style: TextStyle(
                                          fontSize: 12.5,
                                          fontWeight: FontWeight.w700,
                                          color: Color(0xFF1E1E1E),
                                        ),
                                      ),
                                      SizedBox(height: 2),
                                      Text(
                                        'Your feedback helps us improve',
                                        style: TextStyle(
                                          fontSize: 10.5,
                                          color: Color(0xFF6B7280),
                                        ),
                                      ),
                                    ],
                                  ),
                                ),
                                GestureDetector(
                                  onTap: () {
                                    ScaffoldMessenger.of(context).showSnackBar(
                                      const SnackBar(
                                        content: Text('Rating submitted!'),
                                        duration: Duration(milliseconds: 600),
                                      ),
                                    );
                                  },
                                  child: Container(
                                    padding: const EdgeInsets.symmetric(
                                      horizontal: 14,
                                      vertical: 8,
                                    ),
                                    decoration: BoxDecoration(
                                      color: const Color(0xFFF5B800),
                                      borderRadius: BorderRadius.circular(10),
                                    ),
                                    child: const Text(
                                      'Rate ★',
                                      style: TextStyle(
                                        fontSize: 12,
                                        fontWeight: FontWeight.w700,
                                        color: Colors.white,
                                      ),
                                    ),
                                  ),
                                ),
                              ],
                            ),
                    ),
                  ],
                  const SizedBox(height: 12),
                  Row(
                    children: [
                      Expanded(
                        child: GestureDetector(
                          onTap: _onOpenCart,
                          child: Container(
                            height: 42,
                            decoration: BoxDecoration(
                              color: const Color(0xFFF5B800),
                              borderRadius: BorderRadius.circular(12),
                            ),
                            child: Row(
                              mainAxisAlignment: MainAxisAlignment.center,
                              children: const [
                                Icon(
                                  Icons.repeat_rounded,
                                  size: 16,
                                  color: Colors.white,
                                ),
                                SizedBox(width: 6),
                                Text(
                                  'Reorder',
                                  style: TextStyle(
                                    fontSize: 13,
                                    fontWeight: FontWeight.w700,
                                    color: Colors.white,
                                  ),
                                ),
                              ],
                            ),
                          ),
                        ),
                      ),
                      const SizedBox(width: 10),
                      Expanded(
                        child: GestureDetector(
                          onTap: () {
                            ScaffoldMessenger.of(context).showSnackBar(
                              SnackBar(
                                content: Text('Downloading invoice for ${order['id']}...'),
                                duration: const Duration(milliseconds: 600),
                              ),
                            );
                          },
                          child: Container(
                            height: 42,
                            decoration: BoxDecoration(
                              color: const Color(0xFFF3F4F6),
                              borderRadius: BorderRadius.circular(12),
                            ),
                            child: Row(
                              mainAxisAlignment: MainAxisAlignment.center,
                              children: const [
                                Icon(
                                  Icons.receipt_long_outlined,
                                  size: 16,
                                  color: Color(0xFF4B5563),
                                ),
                                SizedBox(width: 6),
                                Text(
                                  'Invoice',
                                  style: TextStyle(
                                    fontSize: 13,
                                    fontWeight: FontWeight.w600,
                                    color: Color(0xFF4B5563),
                                  ),
                                ),
                              ],
                            ),
                          ),
                        ),
                      ),
                    ],
                  ),
                ],
              ],
            ),
          ),
        );
      },
    );
  }
}
