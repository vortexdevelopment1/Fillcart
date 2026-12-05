import 'package:fillcart_customer/features/shop/data/models/product_model.dart';
import 'package:fillcart_customer/features/shop/presentation/screens/cart_screen.dart';
import 'package:fillcart_customer/features/shop/presentation/screens/store_details_screen.dart';
import 'package:fillcart_customer/features/shop/presentation/screens/subscription_flow_screens.dart';
import 'package:fillcart_customer/features/shop/presentation/widgets/product_card.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_svg/flutter_svg.dart';

/// Product Details Screen matching Figma reference.
class ProductDetailsScreen extends StatefulWidget {
  final ProductItem product;

  const ProductDetailsScreen({
    super.key,
    required this.product,
  });

  @override
  State<ProductDetailsScreen> createState() => _ProductDetailsScreenState();
}

class _ProductDetailsScreenState extends State<ProductDetailsScreen> {
  int _selectedVariantIndex = 0;
  bool _isProductDetailsExpanded = true;
  bool _isBenefitsExpanded = false;
  bool _isFavorite = false;
  String _selectedSubscriptionPlan = 'Daily';
  List<DateTime> _customDeliveryDates = [
    DateTime(2026, 6, 8),
    DateTime(2026, 6, 10),
    DateTime(2026, 6, 12),
  ];

  bool get _isSubscriptionEligible {
    final t = widget.product.title.toLowerCase();
    return t.contains('milk') ||
        t.contains('taaza') ||
        t.contains('amul') ||
        t.contains('tomato') ||
        t.contains('potato') ||
        t.contains('onion') ||
        t.contains('veggie') ||
        t.contains('vegetable') ||
        t.contains('banana') ||
        t.contains('spinach') ||
        t.contains('carrot');
  }

  final List<Map<String, dynamic>> _variants = [
    {
      'weight': '1 kg',
      'discount': '19% Off',
      'currentPrice': 128,
      'originalPrice': 160,
    },
    {
      'weight': '250 g',
      'discount': '19% Off',
      'currentPrice': 38,
      'originalPrice': 46,
    },
    {
      'weight': '500 g',
      'discount': '19% Off',
      'currentPrice': 70,
      'originalPrice': 80,
    },
    {
      'weight': '2 kg',
      'discount': '20% Off',
      'currentPrice': 212,
      'originalPrice': 250,
    },
  ];

  late List<ProductItem> _relatedProducts;

  @override
  void initState() {
    super.initState();
    _isFavorite = widget.product.isFavorite;
    _relatedProducts = [
      const ProductItem(
        id: 'rel_1',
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
        id: 'rel_2',
        title: 'Nature Fresh Atta',
        weight: '10 kg',
        optionsCount: '1 option',
        currentPrice: 480,
        originalPrice: 565,
        discountPercent: 15,
        rating: 4.9,
        reviewCount: '5.2K',
        imagePath: 'assets/products/nature_fresh_atta.png',
      ),
      const ProductItem(
        id: 'rel_3',
        title: 'Aashirvaad Wheat Atta',
        weight: '5 kg',
        optionsCount: '3 options',
        currentPrice: 230,
        originalPrice: 255,
        discountPercent: 10,
        rating: 4.7,
        reviewCount: '4K',
        imagePath: 'assets/products/aashirvaad_atta.png',
      ),
    ];
  }

  void _onAddToCart() {
    ScaffoldMessenger.of(context).showSnackBar(
      SnackBar(
        content: Text('${widget.product.title} (${_variants[_selectedVariantIndex]['weight']}) added to cart!'),
        duration: const Duration(milliseconds: 700),
        action: SnackBarAction(
          label: 'VIEW CART',
          textColor: const Color(0xFFF5B014),
          onPressed: _onBuyNow,
        ),
      ),
    );
  }

  void _onBuyNow() {
    Navigator.of(context).push(
      MaterialPageRoute<void>(
        builder: (_) => const CartScreen(),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final selectedVariant = _variants[_selectedVariantIndex];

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
          leading: Padding(
            padding: const EdgeInsets.only(left: 16),
            child: Center(
              child: GestureDetector(
                onTap: () => Navigator.of(context).maybePop(),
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
            ),
          ),
          actions: [
            GestureDetector(
              onTap: () {
                setState(() {
                  _isFavorite = !_isFavorite;
                });
              },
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
                child: _isFavorite
                    ? const Icon(Icons.favorite, size: 19, color: Colors.red)
                    : SvgPicture.asset(
                        'assets/svg/Heart.svg',
                        width: 17,
                        height: 15,
                        colorFilter: const ColorFilter.mode(
                          Color(0xFF4B5563),
                          BlendMode.srcIn,
                        ),
                      ),
              ),
            ),
            const SizedBox(width: 8),
            GestureDetector(
              onTap: () {
                ScaffoldMessenger.of(context).showSnackBar(
                  const SnackBar(
                    content: Text('Share link copied!'),
                    duration: Duration(milliseconds: 600),
                  ),
                );
              },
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
                child: const Icon(
                  Icons.share_outlined,
                  size: 19,
                  color: Color(0xFF4B5563),
                ),
              ),
            ),
            const SizedBox(width: 16),
          ],
        ),
        body: Stack(
          children: [
            // Scrollable Content
            Positioned.fill(
              bottom: 84,
              child: SingleChildScrollView(
                physics: const BouncingScrollPhysics(),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    // Large Product Image with Carousel Dots & Expiry Badge
                    _buildImageCarousel(),

                    const SizedBox(height: 12),

                    // Main Product Info Card
                    _buildProductInfo(selectedVariant),

                    const SizedBox(height: 14),

                    // Choose size Section
                    _buildSizeSelector(),

                    if (_isSubscriptionEligible) ...[
                      const SizedBox(height: 14),
                      _buildSubscriptionPlanSection(),
                    ],

                    const SizedBox(height: 14),

                    // Expandable Product details & Benefits Card
                    _buildExpandableDetails(),

                    const SizedBox(height: 14),

                    // Seller Details Card
                    _buildSellerDetails(),

                    const SizedBox(height: 20),

                    // Related Products
                    _buildRelatedProducts(),

                    const SizedBox(height: 20),

                    // Also Available At
                    _buildAlsoAvailableAt(),

                    const SizedBox(height: 24),
                  ],
                ),
              ),
            ),

            // Bottom Sticky Bar (Add to Cart & Buy Now)
            Positioned(
              left: 0,
              right: 0,
              bottom: 0,
              child: _buildBottomActionBar(),
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildImageCarousel() {
    return Column(
      children: [
        SizedBox(
          height: 250,
          child: Stack(
            children: [
              Center(
                child: Image.asset(
                  widget.product.imagePath,
                  height: 230,
                  fit: BoxFit.contain,
                  errorBuilder: (_, _, _) => const Icon(
                    Icons.shopping_bag_outlined,
                    size: 80,
                    color: Color(0xFFBDBDBD),
                  ),
                ),
              ),
              // Expiry Badge
              Positioned(
                bottom: 8,
                right: 16,
                child: Container(
                  padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
                  decoration: BoxDecoration(
                    color: const Color(0xFFEEF2F6),
                    borderRadius: BorderRadius.circular(6),
                  ),
                  child: const Text(
                    'Expiry : 30 Aug 2026',
                    style: TextStyle(
                      fontSize: 11,
                      fontWeight: FontWeight.w600,
                      color: Color(0xFF475569),
                    ),
                  ),
                ),
              ),
            ],
          ),
        ),
        const SizedBox(height: 8),
        // Carousel Dots
        Row(
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            Container(
              width: 18,
              height: 5,
              decoration: BoxDecoration(
                color: const Color(0xFFF5B014),
                borderRadius: BorderRadius.circular(3),
              ),
            ),
            const SizedBox(width: 4),
            Container(
              width: 5,
              height: 5,
              decoration: const BoxDecoration(
                color: Color(0xFFD1D5DB),
                shape: BoxShape.circle,
              ),
            ),
          ],
        ),
      ],
    );
  }

  Widget _buildProductInfo(Map<String, dynamic> variant) {
    final displayPrice = widget.product.title == 'Fortune Moong dal'
        ? 129
        : variant['currentPrice'];
    return Padding(
      padding: const EdgeInsets.symmetric(horizontal: 16),
      child: Container(
        padding: const EdgeInsets.all(16),
        decoration: BoxDecoration(
          color: Colors.white,
          borderRadius: BorderRadius.circular(16),
          border: Border.all(color: const Color(0xFFF0EFEA)),
        ),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            // Stars Rating
            Row(
              children: [
                ...List.generate(
                  4,
                  (_) => const Icon(Icons.star, size: 15, color: Color(0xFFF5B014)),
                ),
                const Icon(Icons.star_half, size: 15, color: Color(0xFFF5B014)),
                const SizedBox(width: 6),
                Text(
                  '${widget.product.rating}',
                  style: const TextStyle(
                    fontSize: 12.5,
                    fontWeight: FontWeight.w600,
                    color: Color(0xFF6B7280),
                  ),
                ),
              ],
            ),

            const SizedBox(height: 6),

            // Title
            Text(
              widget.product.title,
              style: const TextStyle(
                fontSize: 20,
                fontWeight: FontWeight.w800,
                color: Color(0xFF1E1E1E),
                letterSpacing: -0.3,
              ),
            ),

            const SizedBox(height: 6),

            // Weight & Discount tag
            Row(
              children: [
                Text(
                  variant['weight'] as String,
                  style: const TextStyle(
                    fontSize: 13,
                    fontWeight: FontWeight.w500,
                    color: Color(0xFF6B7280),
                  ),
                ),
                const SizedBox(width: 8),
                Text(
                  (variant['discount'] as String).toUpperCase(),
                  style: const TextStyle(
                    fontSize: 12.5,
                    fontWeight: FontWeight.w700,
                    color: Color(0xFF16A34A),
                  ),
                ),
              ],
            ),

            const SizedBox(height: 6),

            // Price Row
            Row(
              crossAxisAlignment: CrossAxisAlignment.baseline,
              textBaseline: TextBaseline.alphabetic,
              children: [
                Text(
                  '₹$displayPrice',
                  style: const TextStyle(
                    fontSize: 22,
                    fontWeight: FontWeight.w800,
                    color: Color(0xFF1E1E1E),
                  ),
                ),
                const SizedBox(width: 8),
                Text(
                  '₹${variant['originalPrice']}',
                  style: const TextStyle(
                    fontSize: 15,
                    fontWeight: FontWeight.w400,
                    color: Color(0xFF9CA3AF),
                    decoration: TextDecoration.lineThrough,
                  ),
                ),
              ],
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildSizeSelector() {
    return Padding(
      padding: const EdgeInsets.symmetric(horizontal: 16),
      child: Container(
        padding: const EdgeInsets.all(14),
        decoration: BoxDecoration(
          color: Colors.white,
          borderRadius: BorderRadius.circular(16),
          border: Border.all(color: const Color(0xFFF0EFEA)),
        ),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            const Text(
              'Choose size',
              style: TextStyle(
                fontSize: 15,
                fontWeight: FontWeight.w700,
                color: Color(0xFF1E1E1E),
              ),
            ),
            const SizedBox(height: 10),
            Row(
              children: List.generate(_variants.length, (index) {
                final v = _variants[index];
                final isSelected = _selectedVariantIndex == index;
                return Expanded(
                  child: Padding(
                    padding: EdgeInsets.only(
                      right: index < _variants.length - 1 ? 8 : 0,
                    ),
                    child: GestureDetector(
                      onTap: () {
                        setState(() {
                          _selectedVariantIndex = index;
                        });
                      },
                      child: Container(
                        padding: const EdgeInsets.symmetric(vertical: 10, horizontal: 4),
                        decoration: BoxDecoration(
                          color: isSelected ? const Color(0xFFFEF9EE) : Colors.white,
                          borderRadius: BorderRadius.circular(12),
                          border: Border.all(
                            color: isSelected ? const Color(0xFFF5B014) : const Color(0xFFE5E7EB),
                            width: isSelected ? 1.5 : 1,
                          ),
                        ),
                        child: Column(
                          children: [
                            Text(
                              v['weight'] as String,
                              style: const TextStyle(
                                fontSize: 12.5,
                                fontWeight: FontWeight.w700,
                                color: Color(0xFF1F1F1F),
                              ),
                            ),
                            const SizedBox(height: 2),
                            Text(
                              v['discount'] as String,
                              style: const TextStyle(
                                fontSize: 10.5,
                                fontWeight: FontWeight.w600,
                                color: Color(0xFF16A34A),
                              ),
                            ),
                            const SizedBox(height: 4),
                            FittedBox(
                              fit: BoxFit.scaleDown,
                              child: Row(
                                mainAxisAlignment: MainAxisAlignment.center,
                                children: [
                                  Text(
                                    '₹${v['currentPrice']}',
                                    style: const TextStyle(
                                      fontSize: 11,
                                      fontWeight: FontWeight.w700,
                                      color: Color(0xFF1F1F1F),
                                    ),
                                  ),
                                  const SizedBox(width: 3),
                                  Text(
                                    '₹${v['originalPrice']}',
                                    style: const TextStyle(
                                      fontSize: 9.5,
                                      color: Color(0xFF9CA3AF),
                                      decoration: TextDecoration.lineThrough,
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
                );
              }),
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildExpandableDetails() {
    return Padding(
      padding: const EdgeInsets.symmetric(horizontal: 16),
      child: Container(
        decoration: BoxDecoration(
          color: Colors.white,
          borderRadius: BorderRadius.circular(16),
          border: Border.all(color: const Color(0xFFF0EFEA)),
        ),
        child: Column(
          children: [
            // Product details
            GestureDetector(
              onTap: () {
                setState(() {
                  _isProductDetailsExpanded = !_isProductDetailsExpanded;
                });
              },
              behavior: HitTestBehavior.opaque,
              child: Padding(
                padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 14),
                child: Row(
                  mainAxisAlignment: MainAxisAlignment.spaceBetween,
                  children: [
                    const Text(
                      'Product details',
                      style: TextStyle(
                        fontSize: 15,
                        fontWeight: FontWeight.w700,
                        color: Color(0xFF1E1E1E),
                      ),
                    ),
                    Icon(
                      _isProductDetailsExpanded
                          ? Icons.keyboard_arrow_up
                          : Icons.keyboard_arrow_down,
                      color: const Color(0xFF6B7280),
                    ),
                  ],
                ),
              ),
            ),
            if (_isProductDetailsExpanded)
              const Padding(
                padding: EdgeInsets.only(left: 16, right: 16, bottom: 14),
                child: Text(
                  'Choose wholesome nutrition with fortune Unpolished Moong Dal, naturally processed to retain essential nutrients and deliver authentic taste in every bite.',
                  style: TextStyle(
                    fontSize: 12.5,
                    color: Color(0xFF6B7280),
                    height: 1.45,
                  ),
                ),
              ),

            const Divider(height: 1, color: Color(0xFFF0EFEA)),

            // Benefits
            GestureDetector(
              onTap: () {
                setState(() {
                  _isBenefitsExpanded = !_isBenefitsExpanded;
                });
              },
              behavior: HitTestBehavior.opaque,
              child: Padding(
                padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 14),
                child: Row(
                  mainAxisAlignment: MainAxisAlignment.spaceBetween,
                  children: [
                    const Text(
                      'Benefits',
                      style: TextStyle(
                        fontSize: 15,
                        fontWeight: FontWeight.w700,
                        color: Color(0xFF1E1E1E),
                      ),
                    ),
                    Icon(
                      _isBenefitsExpanded
                          ? Icons.keyboard_arrow_up
                          : Icons.keyboard_arrow_down,
                      color: const Color(0xFF6B7280),
                    ),
                  ],
                ),
              ),
            ),
            if (_isBenefitsExpanded)
              const Padding(
                padding: EdgeInsets.only(left: 16, right: 16, bottom: 14),
                child: Text(
                  '• High in dietary fiber and essential plant nutrients\n• Rich source of natural protein\n• Free from chemical polish and artificial colors',
                  style: TextStyle(
                    fontSize: 12.5,
                    color: Color(0xFF6B7280),
                    height: 1.45,
                  ),
                ),
              ),
          ],
        ),
      ),
    );
  }

  Widget _buildSellerDetails() {
    return Padding(
      padding: const EdgeInsets.symmetric(horizontal: 16),
      child: Container(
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
              'Seller Details',
              style: TextStyle(
                fontSize: 15,
                fontWeight: FontWeight.w700,
                color: Color(0xFF1E1E1E),
              ),
            ),
            const SizedBox(height: 8),
            Wrap(
              crossAxisAlignment: WrapCrossAlignment.center,
              children: const [
                Text(
                  'Seller Name: Fresh Mart Superstore',
                  style: TextStyle(
                    fontSize: 13,
                    fontWeight: FontWeight.w600,
                    color: Color(0xFF1F1F1F),
                  ),
                ),
                SizedBox(width: 6),
                Icon(Icons.verified, size: 16, color: Color(0xFF2563EB)),
              ],
            ),
            const SizedBox(height: 6),
            Row(
              children: [
                SvgPicture.asset(
                  'assets/svg/Lightning.svg',
                  width: 14,
                  height: 14,
                ),
                const SizedBox(width: 6),
                const Text(
                  '15-20 min • Free Delivery on ₹199',
                  style: TextStyle(
                    fontSize: 12,
                    color: Color(0xFF4B5563),
                  ),
                ),
              ],
            ),
            const SizedBox(height: 4),
            Row(
              children: [
                SvgPicture.asset(
                  'assets/svg/Star.svg',
                  width: 13,
                  height: 13,
                ),
                const SizedBox(width: 6),
                const Text(
                  '4.8  (2k reviews) • 12k+ Orders',
                  style: TextStyle(
                    fontSize: 12,
                    color: Color(0xFF6B7280),
                  ),
                ),
              ],
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildRelatedProducts() {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        const Padding(
          padding: EdgeInsets.symmetric(horizontal: 16),
          child: Text(
            'Related Products',
            style: TextStyle(
              fontSize: 16,
              fontWeight: FontWeight.w700,
              color: Color(0xFF1E1E1E),
            ),
          ),
        ),
        const SizedBox(height: 12),
        SizedBox(
          height: 255,
          child: ListView.separated(
            scrollDirection: Axis.horizontal,
            padding: const EdgeInsets.symmetric(horizontal: 16),
            physics: const BouncingScrollPhysics(),
            itemCount: _relatedProducts.length,
            separatorBuilder: (_, _) => const SizedBox(width: 12),
            itemBuilder: (context, index) {
              final product = _relatedProducts[index];
              return SizedBox(
                width: 145,
                child: ProductCard(
                  product: product,
                  onTap: () {
                    Navigator.of(context).push(
                      MaterialPageRoute<void>(
                        builder: (_) => ProductDetailsScreen(product: product),
                      ),
                    );
                  },
                  onAddToCart: () {
                    ScaffoldMessenger.of(context).showSnackBar(
                      SnackBar(
                        content: Text('${product.title} added to cart!'),
                        duration: const Duration(milliseconds: 700),
                      ),
                    );
                  },
                  onToggleFavorite: () {
                    setState(() {
                      _relatedProducts[index] = product.copyWith(
                        isFavorite: !product.isFavorite,
                      );
                    });
                  },
                ),
              );
            },
          ),
        ),
      ],
    );
  }

  Widget _buildAlsoAvailableAt() {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        const Padding(
          padding: EdgeInsets.symmetric(horizontal: 16),
          child: Text(
            'Also Available At',
            style: TextStyle(
              fontSize: 16,
              fontWeight: FontWeight.w700,
              color: Color(0xFF1E1E1E),
            ),
          ),
        ),
        const SizedBox(height: 12),
        SizedBox(
          height: 170,
          child: ListView(
            scrollDirection: Axis.horizontal,
            padding: const EdgeInsets.symmetric(horizontal: 16),
            physics: const BouncingScrollPhysics(),
            children: [
              _buildStoreMiniCard(
                'Organic Vegetable store',
                '10-15 min • Bengali Medical & Care',
                'assets/images/Nearby_store1.png',
                '1.8 km',
              ),
              const SizedBox(width: 12),
              _buildStoreMiniCard(
                'Grocery Hub 89',
                '10-15 min • Bengali Medical & Care',
                'assets/images/Nearby_store2.png',
                '1.5 km',
              ),
              const SizedBox(width: 12),
              _buildStoreMiniCard(
                'City Pharmacy',
                '10-15 min • Bengali Medical & Care',
                'assets/images/Nearby_store3.png',
                '2.0 km',
              ),
            ],
          ),
        ),
      ],
    );
  }

  Widget _buildStoreMiniCard(
    String name,
    String subtitle,
    String imagePath,
    String distance,
  ) {
    return GestureDetector(
      onTap: () {
        Navigator.of(context).push(
          MaterialPageRoute<void>(
            builder: (_) => StoreDetailsScreen(storeName: name),
          ),
        );
      },
      child: Container(
        width: 145,
        padding: const EdgeInsets.all(8),
        decoration: BoxDecoration(
          color: Colors.white,
          borderRadius: BorderRadius.circular(14),
          border: Border.all(color: const Color(0xFFF0EFEA)),
        ),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Stack(
              children: [
                ClipRRect(
                  borderRadius: BorderRadius.circular(10),
                  child: Image.asset(
                    imagePath,
                    width: double.infinity,
                    height: 82,
                    fit: BoxFit.cover,
                    errorBuilder: (_, _, _) => Container(
                      height: 82,
                      color: const Color(0xFFE5E7EB),
                    ),
                  ),
                ),
                Positioned(
                  top: 6,
                  right: 6,
                  child: Container(
                    padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 2),
                    decoration: BoxDecoration(
                      color: const Color(0xFF10B981),
                      borderRadius: BorderRadius.circular(6),
                    ),
                    child: Text(
                      distance,
                      style: const TextStyle(
                        fontSize: 9.5,
                        fontWeight: FontWeight.w700,
                        color: Colors.white,
                      ),
                    ),
                  ),
                ),
              ],
            ),
            const SizedBox(height: 8),
            Text(
              name,
              style: const TextStyle(
                fontSize: 12,
                fontWeight: FontWeight.w700,
                color: Color(0xFF1F1F1F),
                height: 1.2,
              ),
              maxLines: 2,
              overflow: TextOverflow.ellipsis,
            ),
            const SizedBox(height: 3),
            Text(
              subtitle,
              style: const TextStyle(
                fontSize: 9.5,
                color: Color(0xFF9CA3AF),
              ),
              maxLines: 2,
              overflow: TextOverflow.ellipsis,
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildBottomActionBar() {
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
            // Add to Cart Button
            Expanded(
              child: GestureDetector(
                onTap: _onAddToCart,
                behavior: HitTestBehavior.opaque,
                child: Container(
                  height: 50,
                  decoration: BoxDecoration(
                    color: Colors.white,
                    borderRadius: BorderRadius.circular(14),
                    border: Border.all(color: const Color(0xFFE5E7EB), width: 1.5),
                  ),
                  alignment: Alignment.center,
                  child: Row(
                    mainAxisAlignment: MainAxisAlignment.center,
                    children: [
                      const Text(
                        'Add to Cart',
                        style: TextStyle(
                          fontSize: 14.5,
                          fontWeight: FontWeight.w700,
                          color: Color(0xFF1F1F1F),
                        ),
                      ),
                      const SizedBox(width: 8),
                      SvgPicture.asset(
                        'assets/svg/proicons_cart.svg',
                        width: 18,
                        height: 18,
                        colorFilter: const ColorFilter.mode(
                          Color(0xFF1F1F1F),
                          BlendMode.srcIn,
                        ),
                      ),
                    ],
                  ),
                ),
              ),
            ),

            const SizedBox(width: 12),

            // Buy Now Button
            Expanded(
              child: GestureDetector(
                onTap: () {
                  if (_isSubscriptionEligible) {
                    Navigator.of(context).push(
                      MaterialPageRoute<void>(
                        builder: (_) => SubscriptionReviewScreen(
                          productTitle: widget.product.title,
                          unitLabel: widget.product.weight,
                          pricePerDelivery: widget.product.currentPrice.toInt(),
                          imagePath: widget.product.imagePath,
                          selectedDates: _customDeliveryDates,
                        ),
                      ),
                    );
                  } else {
                    _onBuyNow();
                  }
                },
                behavior: HitTestBehavior.opaque,
                child: Container(
                  height: 50,
                  decoration: BoxDecoration(
                    color: const Color(0xFFF5B014),
                    borderRadius: BorderRadius.circular(14),
                  ),
                  child: Row(
                    mainAxisAlignment: MainAxisAlignment.center,
                    children: [
                      const Text(
                        'Buy Now',
                        style: TextStyle(
                          fontSize: 15,
                          fontWeight: FontWeight.w700,
                          color: Colors.black,
                        ),
                      ),
                      const SizedBox(width: 8),
                      SvgPicture.asset(
                        'assets/svg/maki_arrow.svg',
                        width: 16,
                        height: 16,
                        colorFilter: const ColorFilter.mode(
                          Colors.black,
                          BlendMode.srcIn,
                        ),
                      ),
                    ],
                  ),
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildSubscriptionPlanSection() {
    final plans = [
      {'title': 'Daily', 'badge': '5% OFF'},
      {'title': 'Weekly', 'badge': '8% OFF'},
      {'title': 'Monthly', 'badge': '15% OFF'},
      {'title': 'Custom Date', 'badge': 'Choose dates'},
    ];

    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Container(
          padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 10),
          decoration: BoxDecoration(
            color: const Color(0xFFFEE2E2),
            borderRadius: BorderRadius.circular(12),
            border: Border.all(color: const Color(0xFFFCA5A5)),
          ),
          child: const Center(
            child: Text(
              'Subscribe & save 5% ⭐',
              style: TextStyle(
                fontSize: 13.5,
                fontWeight: FontWeight.w700,
                color: Color(0xFF7F1D1D),
              ),
            ),
          ),
        ),
        const SizedBox(height: 12),
        Container(
          padding: const EdgeInsets.all(14),
          decoration: BoxDecoration(
            color: Colors.white,
            borderRadius: BorderRadius.circular(16),
            border: Border.all(color: const Color(0xFFE5E7EB)),
          ),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              const Text(
                'Subscription Plan',
                style: TextStyle(
                  fontSize: 15.5,
                  fontWeight: FontWeight.w800,
                  color: Color(0xFF111827),
                ),
              ),
              const SizedBox(height: 4),
              const Text(
                'Get fresh milk delivered automatically at your preferred frequency.',
                style: TextStyle(
                  fontSize: 12,
                  color: Color(0xFF6B7280),
                  height: 1.35,
                ),
              ),
              const SizedBox(height: 12),
              GridView.builder(
                shrinkWrap: true,
                physics: const NeverScrollableScrollPhysics(),
                itemCount: plans.length,
                gridDelegate: const SliverGridDelegateWithFixedCrossAxisCount(
                  crossAxisCount: 2,
                  crossAxisSpacing: 10,
                  mainAxisSpacing: 10,
                  childAspectRatio: 2.25,
                ),
                itemBuilder: (context, index) {
                  final plan = plans[index];
                  final title = plan['title']!;
                  final badge = plan['badge']!;
                  final isSelected = _selectedSubscriptionPlan == title;
                  final isCustom = title == 'Custom Date';

                  return GestureDetector(
                    onTap: () async {
                      setState(() => _selectedSubscriptionPlan = title);
                      if (isCustom) {
                        final picked = await showChooseDeliveryDatesSheet(
                          context: context,
                          productTitle: widget.product.title,
                          unitLabel: widget.product.weight,
                          pricePerDelivery:
                              widget.product.currentPrice.toInt(),
                          imagePath: widget.product.imagePath,
                          initialDates: _customDeliveryDates,
                        );
                        if (picked != null && picked.isNotEmpty) {
                          if (!context.mounted) return;
                          setState(() => _customDeliveryDates = picked);
                          Navigator.of(context).push(
                            MaterialPageRoute<void>(
                              builder: (_) => SubscriptionReviewScreen(
                                productTitle: widget.product.title,
                                unitLabel: widget.product.weight,
                                pricePerDelivery:
                                    widget.product.currentPrice.toInt(),
                                imagePath: widget.product.imagePath,
                                selectedDates: picked,
                              ),
                            ),
                          );
                        }
                      }
                    },
                    child: Container(
                      padding: const EdgeInsets.symmetric(
                        horizontal: 10,
                        vertical: 8,
                      ),
                      decoration: BoxDecoration(
                        color: Colors.white,
                        borderRadius: BorderRadius.circular(12),
                        border: Border.all(
                          color: isSelected
                              ? const Color(0xFFF5B014)
                              : const Color(0xFFE5E7EB),
                          width: isSelected ? 1.6 : 1,
                        ),
                      ),
                      child: Row(
                        mainAxisAlignment: MainAxisAlignment.spaceBetween,
                        children: [
                          Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            mainAxisAlignment: MainAxisAlignment.center,
                            children: [
                              Text(
                                title,
                                style: const TextStyle(
                                  fontSize: 13,
                                  fontWeight: FontWeight.w700,
                                  color: Color(0xFF111827),
                                ),
                              ),
                              const SizedBox(height: 3),
                              Container(
                                padding: const EdgeInsets.symmetric(
                                  horizontal: 6,
                                  vertical: 2,
                                ),
                                decoration: BoxDecoration(
                                  color: isCustom
                                      ? Colors.transparent
                                      : const Color(0xFFDCFCE7),
                                  borderRadius: BorderRadius.circular(4),
                                ),
                                child: Text(
                                  badge,
                                  style: TextStyle(
                                    fontSize: 10,
                                    fontWeight: FontWeight.w700,
                                    color: isCustom
                                        ? const Color(0xFF6B7280)
                                        : const Color(0xFF15803D),
                                  ),
                                ),
                              ),
                            ],
                          ),
                          Icon(
                            isSelected
                                ? Icons.radio_button_checked
                                : Icons.radio_button_off,
                            size: 18,
                            color: isSelected
                                ? const Color(0xFFF5B014)
                                : const Color(0xFFD1D5DB),
                          ),
                        ],
                      ),
                    ),
                  );
                },
              ),
            ],
          ),
        ),
      ],
    );
  }
}
