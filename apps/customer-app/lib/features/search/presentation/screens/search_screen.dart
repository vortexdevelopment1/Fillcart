import 'package:fillcart_customer/features/shop/data/models/product_model.dart';
import 'package:fillcart_customer/features/shop/presentation/screens/cart_screen.dart';
import 'package:fillcart_customer/features/shop/presentation/screens/category_listing_screen.dart';
import 'package:fillcart_customer/features/shop/presentation/screens/product_details_screen.dart';
import 'package:fillcart_customer/features/shop/presentation/widgets/product_card.dart';
import 'package:fillcart_customer/features/shop/presentation/widgets/storefront_bottom_nav.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_svg/flutter_svg.dart';

/// Pixel-accurate Search Screen matching Figma reference.
class SearchScreen extends StatefulWidget {
  const SearchScreen({super.key});

  @override
  State<SearchScreen> createState() => _SearchScreenState();
}

class _SearchScreenState extends State<SearchScreen> {
  final TextEditingController _searchController = TextEditingController();
  String _searchQuery = '';

  final List<String> _recentSearches = [
    'Almond butter',
    'iPhone cable',
    'Face wash',
    'Highlighters',
  ];

  late List<ProductItem> _allProducts;
  late List<ProductItem> _trendingProducts;

  @override
  void initState() {
    super.initState();
    _allProducts = [
      const ProductItem(
        id: 'p_atta_1',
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
        id: 'p_atta_2',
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
        id: 'p_atta_3',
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
      const ProductItem(
        id: 'p_oil_1',
        title: 'Fortune Sunlite Refined Oil',
        weight: '1 L',
        optionsCount: '2 options',
        currentPrice: 142,
        originalPrice: 170,
        discountPercent: 16,
        rating: 4.8,
        reviewCount: '2.1K',
        imagePath: 'assets/products/Fortune_oil.png',
      ),
      const ProductItem(
        id: 'p_dal_1',
        title: 'Fortune Moong dal',
        weight: '1 kg',
        optionsCount: '4 options',
        currentPrice: 129,
        originalPrice: 160,
        discountPercent: 19,
        rating: 4.7,
        reviewCount: '2K',
        imagePath: 'assets/products/fortune_moong_dal.png',
      ),
      const ProductItem(
        id: 'p_rice_1',
        title: 'India Gate Basmati Rice',
        weight: '5 kg',
        optionsCount: '2 options',
        currentPrice: 399,
        originalPrice: 475,
        discountPercent: 18,
        rating: 4.8,
        reviewCount: '3.9K',
        imagePath: 'assets/products/Atta&Dal.png',
      ),
      const ProductItem(
        id: 'p_recent_1',
        title: 'Almond butter',
        weight: '350 g',
        optionsCount: '2 options',
        currentPrice: 299,
        originalPrice: 360,
        discountPercent: 17,
        rating: 4.9,
        reviewCount: '1.2K',
        imagePath: 'assets/products/DryFruits&Breakfast.png',
      ),
      const ProductItem(
        id: 'p_recent_2',
        title: 'iPhone cable',
        weight: '1 m',
        optionsCount: '2 options',
        currentPrice: 499,
        originalPrice: 899,
        discountPercent: 44,
        rating: 4.7,
        reviewCount: '850',
        imagePath: 'assets/products/Mobile_Acceciories.png',
      ),
      const ProductItem(
        id: 'p_recent_3',
        title: 'Face wash',
        weight: '150 ml',
        optionsCount: '2 options',
        currentPrice: 175,
        originalPrice: 225,
        discountPercent: 22,
        rating: 4.8,
        reviewCount: '2.4K',
        imagePath: 'assets/products/Skin_Care.png',
      ),
      const ProductItem(
        id: 'p_recent_4',
        title: 'Highlighters',
        weight: 'Pack of 5',
        optionsCount: '1 option',
        currentPrice: 95,
        originalPrice: 120,
        discountPercent: 20,
        rating: 4.6,
        reviewCount: '540',
        imagePath: 'assets/products/Pencils&Pens.png',
      ),
    ];

    _trendingProducts = _allProducts.take(3).toList();
  }

  @override
  void dispose() {
    _searchController.dispose();
    super.dispose();
  }

  List<ProductItem> get _filteredProducts {
    final q = _searchQuery.trim().toLowerCase();
    if (q.isEmpty) return [];
    return _allProducts.where((p) {
      return p.title.toLowerCase().contains(q) ||
          p.weight.toLowerCase().contains(q);
    }).toList();
  }

  void _onProductTap(ProductItem product) {
    Navigator.of(context).push(
      MaterialPageRoute<void>(
        builder: (_) => ProductDetailsScreen(product: product),
      ),
    );
  }

  void _onOpenCart() {
    Navigator.of(context).push(
      MaterialPageRoute<void>(builder: (_) => const CartScreen()),
    );
  }

  @override
  Widget build(BuildContext context) {
    final filtered = _filteredProducts;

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
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  _buildTopSearchBar(context),
                  Expanded(
                    child: _searchQuery.isNotEmpty
                        ? _buildSearchResults(filtered)
                        : _buildDefaultSearchView(),
                  ),
                ],
              ),
            ),
            const Positioned(
              left: 0,
              right: 0,
              bottom: 0,
              child: StorefrontBottomNav(currentIndex: 2),
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildTopSearchBar(BuildContext context) {
    return Container(
      decoration: const BoxDecoration(
        gradient: LinearGradient(
          begin: Alignment.topCenter,
          end: Alignment.bottomCenter,
          colors: [
            Color(0xFFF9BF15),
            Color(0xFFFBD145),
            Color(0xFFFDE88F),
            Color(0xFFFEF7D8),
            Color(0xFFFFFCF4),
          ],
          stops: [0.0, 0.45, 0.72, 0.90, 1.0],
        ),
      ),
      child: SafeArea(
        bottom: false,
        child: Padding(
          padding: const EdgeInsets.fromLTRB(16, 10, 16, 12),
          child: Container(
            height: 46,
            padding: const EdgeInsets.symmetric(horizontal: 12),
            decoration: BoxDecoration(
              color: Colors.white,
              borderRadius: BorderRadius.circular(14),
              boxShadow: [
                BoxShadow(
                  color: Colors.black.withValues(alpha: 0.06),
                  blurRadius: 8,
                  offset: const Offset(0, 2),
                ),
              ],
            ),
            child: Row(
              children: [
                GestureDetector(
                  onTap: () {
                    if (_searchQuery.isNotEmpty) {
                      _searchController.clear();
                      setState(() => _searchQuery = '');
                    } else {
                      Navigator.of(context).maybePop();
                    }
                  },
                  behavior: HitTestBehavior.opaque,
                  child: Padding(
                    padding: const EdgeInsets.all(4),
                    child: SvgPicture.asset(
                      'assets/svg/Back.svg',
                      width: 20,
                      height: 20,
                      colorFilter: const ColorFilter.mode(
                        Color(0xFF666666),
                        BlendMode.srcIn,
                      ),
                    ),
                  ),
                ),
                const SizedBox(width: 8),
                Expanded(
                  child: TextField(
                    controller: _searchController,
                    onChanged: (val) => setState(() => _searchQuery = val),
                    decoration: const InputDecoration(
                      hintText: "Search for 'Store'",
                      hintStyle: TextStyle(
                        fontSize: 13,
                        color: Color(0xFF818380),
                        fontWeight: FontWeight.w400,
                      ),
                      border: InputBorder.none,
                      isDense: true,
                      contentPadding: EdgeInsets.zero,
                    ),
                  ),
                ),
                if (_searchQuery.isNotEmpty)
                  GestureDetector(
                    onTap: () {
                      _searchController.clear();
                      setState(() => _searchQuery = '');
                    },
                    child: const Padding(
                      padding: EdgeInsets.symmetric(horizontal: 6),
                      child: Icon(Icons.close, size: 18, color: Color(0xFF6B7280)),
                    ),
                  ),
                Container(
                  height: 20,
                  width: 1,
                  color: const Color(0xFFE5E7EB),
                  margin: const EdgeInsets.symmetric(horizontal: 8),
                ),
                GestureDetector(
                  onTap: () {
                    ScaffoldMessenger.of(context).showSnackBar(
                      const SnackBar(
                        content: Text('Visual Search opened'),
                        duration: Duration(milliseconds: 600),
                      ),
                    );
                  },
                  child: SvgPicture.asset(
                    'assets/svg/camera.svg',
                    width: 19,
                    height: 19,
                    colorFilter: const ColorFilter.mode(
                      Color(0xFF1A1D18),
                      BlendMode.srcIn,
                    ),
                  ),
                ),
                const SizedBox(width: 10),
                GestureDetector(
                  onTap: () {
                    ScaffoldMessenger.of(context).showSnackBar(
                      const SnackBar(
                        content: Text('Voice Search opened'),
                        duration: Duration(milliseconds: 600),
                      ),
                    );
                  },
                  child: SvgPicture.asset(
                    'assets/svg/mic.svg',
                    width: 18,
                    height: 18,
                    colorFilter: const ColorFilter.mode(
                      Color(0xFF1A1D18),
                      BlendMode.srcIn,
                    ),
                  ),
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }

  Widget _buildDefaultSearchView() {
    return SingleChildScrollView(
      physics: const BouncingScrollPhysics(),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          if (_recentSearches.isNotEmpty) ...[
            Padding(
              padding: const EdgeInsets.fromLTRB(16, 12, 16, 10),
              child: Row(
                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                children: [
                  const Text(
                    'Recent',
                    style: TextStyle(
                      fontSize: 16,
                      fontWeight: FontWeight.w600,
                      color: Color(0xFF1A1D18),
                    ),
                  ),
                  GestureDetector(
                    onTap: () => setState(() => _recentSearches.clear()),
                    behavior: HitTestBehavior.opaque,
                    child: const Text(
                      'Clear all',
                      style: TextStyle(
                        fontSize: 12,
                        fontWeight: FontWeight.w600,
                        color: Color(0xFFF5B800),
                      ),
                    ),
                  ),
                ],
              ),
            ),
            Padding(
              padding: const EdgeInsets.symmetric(horizontal: 16),
              child: Wrap(
                spacing: 10,
                runSpacing: 10,
                children: _recentSearches.map((term) {
                  return GestureDetector(
                    onTap: () {
                      _searchController.text = term;
                      setState(() => _searchQuery = term);
                    },
                    child: Container(
                      padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 8),
                      decoration: BoxDecoration(
                        color: Colors.white,
                        borderRadius: BorderRadius.circular(20),
                        border: Border.all(color: const Color(0xFFF0EFEA)),
                        boxShadow: [
                          BoxShadow(
                            color: Colors.black.withValues(alpha: 0.02),
                            blurRadius: 4,
                            offset: const Offset(0, 1),
                          ),
                        ],
                      ),
                      child: Row(
                        mainAxisSize: MainAxisSize.min,
                        children: [
                          const Icon(
                            Icons.access_time_rounded,
                            size: 15,
                            color: Color(0xFF1A1D18),
                          ),
                          const SizedBox(width: 6),
                          Text(
                            term,
                            style: const TextStyle(
                              fontSize: 13,
                              fontWeight: FontWeight.w600,
                              color: Color(0xFF1A1D18),
                            ),
                          ),
                        ],
                      ),
                    ),
                  );
                }).toList(),
              ),
            ),
            const SizedBox(height: 18),
          ],

          // Fresh & Fast Dynamic Promo Banner
          Padding(
            padding: const EdgeInsets.symmetric(horizontal: 16),
            child: GestureDetector(
              onTap: () {
                Navigator.of(context).push(
                  MaterialPageRoute<void>(
                    builder: (_) => const CategoryListingScreen(
                      categoryTitle: 'Fruits & Veggies',
                    ),
                  ),
                );
              },
              child: Container(
                height: 124,
                clipBehavior: Clip.antiAlias,
                decoration: BoxDecoration(
                  borderRadius: BorderRadius.circular(18),
                  gradient: const LinearGradient(
                    begin: Alignment.centerLeft,
                    end: Alignment.centerRight,
                    colors: [
                      Color(0xFF00B14F),
                      Color(0xFF009A44),
                    ],
                  ),
                ),
                child: Stack(
                  children: [
                    // Soft bright green glow at bottom-left
                    Positioned(
                      left: -20,
                      bottom: -30,
                      child: Container(
                        width: 90,
                        height: 90,
                        decoration: BoxDecoration(
                          shape: BoxShape.circle,
                          color: const Color(0xFF4ADE80).withValues(alpha: 0.45),
                        ),
                      ),
                    ),
                    // Subtle circle accent at top-center-right
                    Positioned(
                      right: 110,
                      top: -18,
                      child: Container(
                        width: 56,
                        height: 56,
                        decoration: BoxDecoration(
                          shape: BoxShape.circle,
                          color: Colors.white.withValues(alpha: 0.12),
                        ),
                      ),
                    ),
                    // Right product/salad image
                    Positioned(
                      right: -4,
                      top: 4,
                      bottom: 4,
                      child: Image.asset(
                        'assets/products/Fruits_Veggies.png',
                        width: 126,
                        fit: BoxFit.contain,
                        errorBuilder: (_, _, _) => const SizedBox.shrink(),
                      ),
                    ),
                    // Left text & Shop now button
                    Padding(
                      padding: const EdgeInsets.fromLTRB(18, 16, 130, 14),
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        mainAxisAlignment: MainAxisAlignment.spaceBetween,
                        children: [
                          Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: const [
                              Text(
                                'Fresh & fast 🥬',
                                style: TextStyle(
                                  fontSize: 18,
                                  fontWeight: FontWeight.w800,
                                  color: Colors.white,
                                  letterSpacing: -0.3,
                                ),
                              ),
                              SizedBox(height: 3),
                              Text(
                                'Groceries at your door in 8 min',
                                style: TextStyle(
                                  fontSize: 11.5,
                                  fontWeight: FontWeight.w400,
                                  color: Colors.white,
                                ),
                              ),
                            ],
                          ),
                          Container(
                            padding: const EdgeInsets.symmetric(
                              horizontal: 14,
                              vertical: 7,
                            ),
                            decoration: BoxDecoration(
                              color: Colors.white,
                              borderRadius: BorderRadius.circular(10),
                            ),
                            child: Row(
                              mainAxisSize: MainAxisSize.min,
                              children: const [
                                Text(
                                  'Shop now',
                                  style: TextStyle(
                                    fontSize: 12,
                                    fontWeight: FontWeight.w700,
                                    color: Color(0xFF009A44),
                                  ),
                                ),
                                SizedBox(width: 4),
                                Icon(
                                  Icons.arrow_forward_rounded,
                                  size: 13,
                                  color: Color(0xFF009A44),
                                ),
                              ],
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

          const SizedBox(height: 20),

          // Trending Section
          const Padding(
            padding: EdgeInsets.symmetric(horizontal: 16),
            child: Text(
              '🔥 Trending',
              style: TextStyle(
                fontSize: 16,
                fontWeight: FontWeight.w800,
                color: Color(0xFF1E1E1E),
              ),
            ),
          ),
          const SizedBox(height: 12),
          _buildProductCarousel(_trendingProducts),

          const SizedBox(height: 20),

          // Popular Right Now Section
          Padding(
            padding: const EdgeInsets.symmetric(horizontal: 16),
            child: Row(
              mainAxisAlignment: MainAxisAlignment.spaceBetween,
              children: const [
                Text(
                  'Popular Right Now',
                  style: TextStyle(
                    fontSize: 16,
                    fontWeight: FontWeight.w800,
                    color: Color(0xFF1E1E1E),
                  ),
                ),
                Text(
                  'Updated 2 min ago',
                  style: TextStyle(
                    fontSize: 11.5,
                    color: Color(0xFF6B7280),
                    fontWeight: FontWeight.w500,
                  ),
                ),
              ],
            ),
          ),
          const SizedBox(height: 12),
          _buildProductCarousel(_trendingProducts),

          const SizedBox(height: 30),
        ],
      ),
    );
  }

  Widget _buildProductCarousel(List<ProductItem> products) {
    return SizedBox(
      height: 255,
      child: ListView.separated(
        scrollDirection: Axis.horizontal,
        padding: const EdgeInsets.symmetric(horizontal: 16),
        physics: const BouncingScrollPhysics(),
        itemCount: products.length,
        separatorBuilder: (_, _) => const SizedBox(width: 12),
        itemBuilder: (context, index) {
          final product = products[index];
          return SizedBox(
            width: 145,
            child: ProductCard(
              product: product,
              onTap: () => _onProductTap(product),
              onAddToCart: () {
                ScaffoldMessenger.of(context).showSnackBar(
                  SnackBar(
                    content: Text('${product.title} added to cart!'),
                    duration: const Duration(milliseconds: 700),
                    action: SnackBarAction(
                      label: 'VIEW CART',
                      textColor: const Color(0xFFF5B014),
                      onPressed: _onOpenCart,
                    ),
                  ),
                );
              },
              onToggleFavorite: () {
                setState(() {
                  final idx = _allProducts.indexWhere((p) => p.id == product.id);
                  if (idx != -1) {
                    _allProducts[idx] = product.copyWith(isFavorite: !product.isFavorite);
                    _trendingProducts = _allProducts.take(3).toList();
                  }
                });
              },
            ),
          );
        },
      ),
    );
  }

  Widget _buildSearchResults(List<ProductItem> results) {
    if (results.isEmpty) {
      return Center(
        child: Column(
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            const Icon(Icons.search_off_rounded, size: 64, color: Color(0xFFD1D5DB)),
            const SizedBox(height: 14),
            Text(
              'No results found for "$_searchQuery"',
              style: const TextStyle(
                fontSize: 15,
                fontWeight: FontWeight.w700,
                color: Color(0xFF4B5563),
              ),
            ),
            const SizedBox(height: 6),
            const Text(
              'Try searching for Atta, Oil, Dal, or Butter',
              style: TextStyle(fontSize: 13, color: Color(0xFF9CA3AF)),
            ),
          ],
        ),
      );
    }

    return GridView.builder(
      padding: const EdgeInsets.all(16),
      physics: const BouncingScrollPhysics(),
      itemCount: results.length,
      gridDelegate: const SliverGridDelegateWithFixedCrossAxisCount(
        crossAxisCount: 2,
        crossAxisSpacing: 12,
        mainAxisSpacing: 16,
        childAspectRatio: 0.60,
      ),
      itemBuilder: (context, index) {
        final product = results[index];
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
                  textColor: const Color(0xFFF5B014),
                  onPressed: _onOpenCart,
                ),
              ),
            );
          },
          onToggleFavorite: () {
            setState(() {
              final idx = _allProducts.indexWhere((p) => p.id == product.id);
              if (idx != -1) {
                _allProducts[idx] = product.copyWith(isFavorite: !product.isFavorite);
              }
            });
          },
        );
      },
    );
  }
}
