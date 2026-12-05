import 'dart:io';

import 'package:fillcart_customer/features/home/presentation/screens/shop_by_brands_screen.dart';
import 'package:fillcart_customer/features/location/presentation/screens/confirm_location_screen.dart';
import 'package:fillcart_customer/features/profile/presentation/screens/account_screen.dart';
import 'package:fillcart_customer/features/shop/data/models/product_model.dart';
import 'package:fillcart_customer/features/shop/presentation/screens/cart_screen.dart';
import 'package:fillcart_customer/features/shop/presentation/screens/category_listing_screen.dart';
import 'package:fillcart_customer/features/shop/presentation/screens/product_details_screen.dart';
import 'package:fillcart_customer/features/shop/presentation/screens/store_details_screen.dart';
import 'package:fillcart_customer/features/shop/presentation/widgets/product_card.dart';
import 'package:fillcart_customer/features/shop/presentation/widgets/storefront_bottom_nav.dart';
import 'package:flutter/foundation.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_svg/flutter_svg.dart';

/// Full Customer Home Storefront Screen pixel-accurately matching the Figma reference.
class CustomerHomeScreen extends StatefulWidget {
  const CustomerHomeScreen({super.key});

  @override
  State<CustomerHomeScreen> createState() => _CustomerHomeScreenState();
}

class _CustomerHomeScreenState extends State<CustomerHomeScreen> {
  String _selectedTopCategory = 'All';

  late List<ProductItem> _recentlyBought;

  @override
  void initState() {
    super.initState();
    if (kDebugMode) {
      try {
        final file = File('${Directory.systemTemp.path}/fillcart_dev_tab.txt');
        if (file.existsSync()) {
          final saved = file.readAsStringSync().trim();
          if (saved.isNotEmpty) {
            _selectedTopCategory = saved;
          }
        }
      } catch (_) {}
    }
    _recentlyBought = [
      const ProductItem(
        id: 'p1',
        title: 'Fortune Atta',
        weight: '1 kg',
        optionsCount: '2 option',
        currentPrice: 59,
        originalPrice: 65,
        discountPercent: 17,
        rating: 4.8,
        reviewCount: '3.5K',
        imagePath: 'assets/products/fortune_atta.png',
      ),
      const ProductItem(
        id: 'p2',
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
        id: 'p3',
        title: 'Aashirvaad Wheat Atta',
        weight: '5 kg',
        optionsCount: '3 option',
        currentPrice: 230,
        originalPrice: 255,
        discountPercent: 10,
        rating: 4.7,
        reviewCount: '4K',
        imagePath: 'assets/products/aashirvaad_atta.png',
      ),
    ];
  }

  void _onCategoryTap(String categoryName) {
    Navigator.of(context).push(
      MaterialPageRoute<void>(
        builder: (_) => CategoryListingScreen(categoryTitle: categoryName),
      ),
    );
  }

  void _onProductTap(ProductItem product) {
    Navigator.of(context).push(
      MaterialPageRoute<void>(
        builder: (_) => ProductDetailsScreen(product: product),
      ),
    );
  }

  void _onOpenCart() {
    Navigator.of(
      context,
    ).push(MaterialPageRoute<void>(builder: (_) => const CartScreen()));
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
            // Scrollable Content
            Positioned.fill(
              bottom: 68,
              child: SingleChildScrollView(
                physics: const BouncingScrollPhysics(),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    // Top Gradient Header: Location, Search, and Category Filter Bar
                    _buildTopHeader(),

                    AnimatedSwitcher(
                      duration: const Duration(milliseconds: 350),
                      switchInCurve: Curves.easeOutCubic,
                      switchOutCurve: Curves.easeInCubic,
                      transitionBuilder: (child, animation) {
                        return FadeTransition(
                          opacity: animation,
                          child: SlideTransition(
                            position: Tween<Offset>(
                              begin: const Offset(0, 0.03),
                              end: Offset.zero,
                            ).animate(animation),
                            child: child,
                          ),
                        );
                      },
                      child: _selectedTopCategory == 'Fresh'
                          ? _buildFreshTabContent()
                          : _selectedTopCategory == 'Electronics'
                          ? _buildElectronicsTabContent()
                          : _selectedTopCategory == 'Paan Corner'
                          ? _buildPaanCornerTabContent()
                          : _selectedTopCategory == 'Beauty'
                          ? _buildBeautyTabContent()
                          : _selectedTopCategory == 'Stationery'
                          ? _buildStationeryTabContent()
                          : _selectedTopCategory == 'Essentials'
                          ? _buildEssentialsTabContent()
                          : Column(
                              key: const ValueKey<String>('all_tab'),
                              crossAxisAlignment: CrossAxisAlignment.stretch,
                              children: [
                                // ₹100 OFF Hero Promo Banner
                                _buildHeroOfferBanner(),

                                const SizedBox(height: 16),

                                // 1. Grocery Category
                                _buildCategorySection(
                                  title: 'Grocery',
                                  items: [
                                    _CategoryItem(
                                      name: 'Atta, Dal &\nRice',
                                      primaryImage:
                                          'assets/products/Atta&Dal.png',
                                      onTap: () =>
                                          _onCategoryTap('Atta, Dal & Rice'),
                                    ),
                                    _CategoryItem(
                                      name: 'Oil, Ghee &\nMasala',
                                      primaryImage:
                                          'assets/products/Oil&Ghee.png',
                                      onTap: () =>
                                          _onCategoryTap('Oil, Ghee & Masala'),
                                    ),
                                    _CategoryItem(
                                      name: 'Dry Fruits &\nCereals',
                                      primaryImage:
                                          'assets/products/DryFruits&Breakfast.png',
                                      secondaryImage:
                                          'assets/products/DryFruits&Breakfast1.png',
                                      onTap: () => _onCategoryTap(
                                        'Dry Fruits & Cereals',
                                      ),
                                    ),
                                  ],
                                ),

                                // 2. Fresh Category
                                _buildCategorySection(
                                  title: 'Fresh',
                                  items: [
                                    _CategoryItem(
                                      name: 'Fruits &\nVeggies',
                                      primaryImage:
                                          'assets/products/Fruits_Veggies.png',
                                      secondaryImage:
                                          'assets/products/Fruits_Veggies1.png',
                                      onTap: () =>
                                          _onCategoryTap('Fruits & Veggies'),
                                    ),
                                    _CategoryItem(
                                      name: 'Dairy',
                                      primaryImage: 'assets/products/Dairy.png',
                                      onTap: () => _onCategoryTap('Dairy'),
                                    ),
                                    _CategoryItem(
                                      name: 'Eggs, Meat &\nFish',
                                      primaryImage:
                                          'assets/products/Non_veg.png',
                                      onTap: () =>
                                          _onCategoryTap('Eggs, Meat & Fish'),
                                    ),
                                  ],
                                ),

                                // 3. Snacks & Beverages Category
                                _buildCategorySection(
                                  title: 'Snacks & Beverages',
                                  items: [
                                    _CategoryItem(
                                      name: 'Hot & Cold\nBeverages',
                                      primaryImage:
                                          'assets/products/Hot&Cold_Beverage.png',
                                      onTap: () => _onCategoryTap(
                                        'Hot & Cold Beverages',
                                      ),
                                    ),
                                    _CategoryItem(
                                      name: 'Namkeen &\nChips',
                                      primaryImage:
                                          'assets/products/Namkeen&Chips.png',
                                      onTap: () =>
                                          _onCategoryTap('Namkeen & Chips'),
                                    ),
                                    _CategoryItem(
                                      name: 'Biscuits &\nCookies',
                                      primaryImage:
                                          'assets/products/Biscuits_cookies.png',
                                      secondaryImage:
                                          'assets/products/Biscuits_cookies1.png',
                                      onTap: () =>
                                          _onCategoryTap('Biscuits & Cookies'),
                                    ),
                                    _CategoryItem(
                                      name: 'Sweets &\nChocolates',
                                      primaryImage:
                                          'assets/products/Sweets&Choclates.png',
                                      onTap: () =>
                                          _onCategoryTap('Sweets & Chocolates'),
                                    ),
                                    _CategoryItem(
                                      name: 'Instant &\nFrozen Food',
                                      primaryImage:
                                          'assets/products/Instant_Frozen_Foods.png',
                                      onTap: () => _onCategoryTap(
                                        'Instant & Frozen Food',
                                      ),
                                    ),
                                    _CategoryItem(
                                      name: 'Sauces &\nSpreads',
                                      primaryImage:
                                          'assets/products/Sauses&Spreads.png',
                                      onTap: () =>
                                          _onCategoryTap('Sauces & Spreads'),
                                    ),
                                  ],
                                ),

                                // 4. Beauty & Care Category
                                _buildCategorySection(
                                  title: 'Beauty & Care',
                                  items: [
                                    _CategoryItem(
                                      name: 'Bath, Body\n& Oral Care',
                                      primaryImage:
                                          'assets/products/Bath&Oral_Essentails.png',
                                      onTap: () =>
                                          _onCategoryTap('Beauty & Care'),
                                    ),
                                    _CategoryItem(
                                      name: 'Hair',
                                      primaryImage: 'assets/products/Hair.png',
                                      onTap: () => _onCategoryTap('Hair Care'),
                                    ),
                                    _CategoryItem(
                                      name: 'Skin & Face',
                                      primaryImage:
                                          'assets/products/Skin_Care.png',
                                      onTap: () =>
                                          _onCategoryTap('Skin & Face'),
                                    ),
                                    _CategoryItem(
                                      name: "Men's\nGrooming",
                                      primaryImage:
                                          "assets/products/Men's_Grooming.png",
                                      onTap: () =>
                                          _onCategoryTap("Men's Grooming"),
                                    ),
                                    _CategoryItem(
                                      name: 'Sexual\nWellness',
                                      primaryImage:
                                          'assets/products/Sexual_Wellness.png',
                                      onTap: () =>
                                          _onCategoryTap('Sexual Wellness'),
                                    ),
                                    _CategoryItem(
                                      name: 'Baby Care',
                                      primaryImage:
                                          'assets/products/Baby_care.png',
                                      onTap: () => _onCategoryTap('Baby Care'),
                                    ),
                                  ],
                                ),

                                // 5. Stationery Category
                                _buildCategorySection(
                                  title: 'Stationery',
                                  items: [
                                    _CategoryItem(
                                      name: 'Notebooks',
                                      primaryImage:
                                          'assets/products/Notebooks.png',
                                      onTap: () => _onCategoryTap('Notebooks'),
                                    ),
                                    _CategoryItem(
                                      name: 'Pens, Pencils\n& Glue',
                                      primaryImage:
                                          'assets/products/Pencils&Pens.png',
                                      onTap: () =>
                                          _onCategoryTap('Pens & Pencils'),
                                    ),
                                    _CategoryItem(
                                      name: 'Files &\nFolders',
                                      primaryImage:
                                          'assets/products/Files&Folder.png',
                                      onTap: () =>
                                          _onCategoryTap('Files & Folders'),
                                    ),
                                  ],
                                ),

                                // 6. Essentials Category
                                _buildCategorySection(
                                  title: 'Essentials',
                                  items: [
                                    _CategoryItem(
                                      name: 'Home\nCleaning',
                                      primaryImage:
                                          'assets/products/home_cleaning.png',
                                      onTap: () =>
                                          _onCategoryTap('Home Cleaning'),
                                    ),
                                    _CategoryItem(
                                      name: 'Laundry\nEssentials',
                                      primaryImage:
                                          'assets/products/Laundary&Essentials.png',
                                      onTap: () =>
                                          _onCategoryTap('Laundry Essentials'),
                                    ),
                                    _CategoryItem(
                                      name: 'Paper\nProducts',
                                      primaryImage:
                                          'assets/products/Paper_Product.png',
                                      onTap: () =>
                                          _onCategoryTap('Paper Products'),
                                    ),
                                  ],
                                ),

                                // 7. Electronics Category
                                _buildCategorySection(
                                  title: 'Electronics',
                                  items: [
                                    _CategoryItem(
                                      name: 'Home\nElectronics',
                                      primaryImage:
                                          'assets/products/Electronics_Appliances.png',
                                      onTap: () =>
                                          _onCategoryTap('Home Electronics'),
                                    ),
                                    _CategoryItem(
                                      name: 'Mobile &\nAccessories',
                                      primaryImage:
                                          'assets/products/Mobile_Acceciories.png',
                                      onTap: () => _onCategoryTap(
                                        'Mobile & Accessories',
                                      ),
                                    ),
                                    _CategoryItem(
                                      name: 'Computer &\nTech',
                                      primaryImage:
                                          'assets/products/Computer_tech.png',
                                      onTap: () =>
                                          _onCategoryTap('Computer & Tech'),
                                    ),
                                  ],
                                ),

                                const SizedBox(height: 16),

                                // Spider-Man Merch Promo Banner Carousel
                                _buildPromoCarouselBanner(),

                                const SizedBox(height: 20),

                                // Featured Stores Section
                                _buildSectionHeader('Featured Stores'),
                                const SizedBox(height: 12),
                                _buildFeaturedStores(),
                                _buildSeeAllButton(
                                  () => _onCategoryTap('Featured Stores'),
                                ),

                                const SizedBox(height: 20),

                                // Nearby Stores Section
                                _buildSectionHeader('Nearby Stores'),
                                const SizedBox(height: 12),
                                _buildNearbyStores(),
                                _buildSeeAllButton(
                                  () => _onCategoryTap('Nearby Stores'),
                                ),

                                const SizedBox(height: 20),

                                // Top Picks Section
                                _buildSectionHeader('Top Picks'),
                                const SizedBox(height: 12),
                                _buildTopPicks(),
                                _buildSeeAllButton(
                                  () => _onCategoryTap('Top Picks'),
                                ),

                                const SizedBox(height: 20),

                                // Recently Bought Section
                                _buildSectionHeader('Recently Bought'),
                                const SizedBox(height: 12),
                                _buildRecentlyBought(),

                                const SizedBox(height: 30),
                              ],
                            ),
                    ),
                  ],
                ),
              ),
            ),

            // Bottom Navigation Bar
            const Positioned(
              left: 0,
              right: 0,
              bottom: 0,
              child: StorefrontBottomNav(currentIndex: 0),
            ),
          ],
        ),
      ),
    );
  }

  // --- UI Components ---

  Widget _buildTopHeader() {
    final isFresh = _selectedTopCategory == 'Fresh';
    final isElectronics = _selectedTopCategory == 'Electronics';
    final isPaan = _selectedTopCategory == 'Paan Corner';
    final isBeauty = _selectedTopCategory == 'Beauty';
    final isStationery = _selectedTopCategory == 'Stationery';
    final isEssentials = _selectedTopCategory == 'Essentials';
    return AnimatedContainer(
      duration: const Duration(milliseconds: 350),
      curve: Curves.easeInOut,
      decoration: BoxDecoration(
        gradient: LinearGradient(
          begin: Alignment.topCenter,
          end: Alignment.bottomCenter,
          colors: isFresh
              ? const [Color(0xFF00BCF5), Color(0xFFF2FCFF)]
              : isElectronics
              ? const [Color(0xFFEEDEFB), Color(0xFFF2FCFF)]
              : isPaan
              ? const [Color(0xFF958399), Color(0xFFFFFFFF)]
              : isBeauty
              ? const [Color(0xFFF7AFB0), Color(0xFFFFFFFF)]
              : isStationery
              ? const [Color(0xFFA469FF), Color(0xFFF2FCFF)]
              : isEssentials
              ? const [Color(0xFF9AB794), Color(0xFFFFFFFF)]
              : const [Color(0xFFF5B800), Color(0xFFFFF3B0)],
          stops: const [0.0, 1.0],
        ),
      ),
      child: SafeArea(
        bottom: false,
        child: Column(
          mainAxisAlignment: MainAxisAlignment.end,
          children: [
            // Top Row: Location, Wishlist, Profile
            Padding(
              padding: const EdgeInsets.only(
                left: 16,
                right: 16,
                top: 8,
                bottom: 10,
              ),
              child: Row(
                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                children: [
                  // Location Address
                  GestureDetector(
                    onTap: () {
                      Navigator.of(context).push(
                        MaterialPageRoute<void>(
                          builder: (_) => const ConfirmLocationScreen(),
                        ),
                      );
                    },
                    behavior: HitTestBehavior.opaque,
                    child: Row(
                      children: [
                        SvgPicture.asset(
                          'assets/svg/location.svg',
                          width: 22,
                          height: 26,
                        ),
                        const SizedBox(width: 8),
                        Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            const Text(
                              'Delivering to',
                              style: TextStyle(
                                fontSize: 10.5,
                                fontWeight: FontWeight.w500,
                                color: Color(0xFF5A4900),
                              ),
                            ),
                            Row(
                              children: const [
                                Text(
                                  'Bengali Indore',
                                  style: TextStyle(
                                    fontSize: 13.5,
                                    fontWeight: FontWeight.w800,
                                    color: Color(0xFF1E1E1E),
                                  ),
                                ),
                                SizedBox(width: 4),
                                Icon(
                                  Icons.keyboard_arrow_down_rounded,
                                  size: 18,
                                  color: Color(0xFF1E1E1E),
                                ),
                              ],
                            ),
                          ],
                        ),
                      ],
                    ),
                  ),

                  // Right Action Buttons: Wishlist & Profile
                  Row(
                    children: [
                      GestureDetector(
                        onTap: () {
                          ScaffoldMessenger.of(context).showSnackBar(
                            const SnackBar(
                              content: Text('Wishlist opened'),
                              duration: Duration(milliseconds: 600),
                            ),
                          );
                        },
                        child: Container(
                          width: 36,
                          height: 36,
                          padding: const EdgeInsets.symmetric(horizontal: 8),
                          decoration: BoxDecoration(
                            color: Colors.white,
                            borderRadius: BorderRadius.circular(12),
                            boxShadow: [
                              BoxShadow(
                                color: Colors.black.withValues(alpha: 0.08),
                                blurRadius: 12,
                                offset: const Offset(0, 2),
                              ),
                            ],
                          ),
                          alignment: Alignment.center,
                          child: SvgPicture.asset(
                            'assets/svg/Heart.svg',
                            width: 20,
                            height: 20,
                          ),
                        ),
                      ),
                      const SizedBox(width: 10),
                      GestureDetector(
                        onTap: () {
                          Navigator.of(context).push(
                            MaterialPageRoute<void>(
                              builder: (_) => const AccountScreen(),
                            ),
                          );
                        },
                        child: Container(
                          width: 36,
                          height: 36,
                          decoration: BoxDecoration(
                            shape: BoxShape.circle,
                            border: Border.all(color: Colors.white, width: 1.5),
                            boxShadow: [
                              BoxShadow(
                                color: Colors.black.withValues(alpha: 0.08),
                                blurRadius: 4,
                                offset: const Offset(0, 1),
                              ),
                            ],
                          ),
                          clipBehavior: Clip.antiAlias,
                          child: Image.asset(
                            'assets/images/Avtar.png',
                            fit: BoxFit.cover,
                            errorBuilder: (_, _, _) => const Icon(
                              Icons.person,
                              color: Color(0xFF3B82F6),
                              size: 24,
                            ),
                          ),
                        ),
                      ),
                    ],
                  ),
                ],
              ),
            ),

            // Search Bar
            Padding(
              padding: const EdgeInsets.symmetric(horizontal: 16),
              child: GestureDetector(
                onTap: () => _onCategoryTap('Search'),
                behavior: HitTestBehavior.opaque,
                child: Container(
                  height: 46,
                  padding: const EdgeInsets.symmetric(horizontal: 14),
                  decoration: BoxDecoration(
                    color: Colors.white,
                    borderRadius: BorderRadius.circular(14),
                    boxShadow: [
                      BoxShadow(
                        color: Colors.black.withValues(alpha: 0.05),
                        blurRadius: 8,
                        offset: const Offset(0, 2),
                      ),
                    ],
                  ),
                  child: Row(
                    children: [
                      SvgPicture.asset(
                        'assets/svg/search.svg',
                        width: 25,
                        height: 25,
                      ),
                      const SizedBox(width: 10),
                      const Expanded(
                        child: Text(
                          'Search "Fortune oil, chocolate, milk..."',
                          style: TextStyle(
                            color: Color(0xFF818380),
                            fontSize: 14,
                            fontWeight: FontWeight.w400,
                          ),
                          maxLines: 1,
                          overflow: TextOverflow.ellipsis,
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
                          width: 20,
                          height: 20,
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
                          width: 20,
                          height: 20,
                        ),
                      ),
                    ],
                  ),
                ),
              ),
            ),

            const SizedBox(height: 12),

            // Filter Bar (Accurately matching Figma: clean tabs with active underline, no pill capsules)
            _buildFilterBar(),
          ],
        ),
      ),
    );
  }

  Widget _buildFilterBar() {
    final tabs = [
      {'name': 'All', 'icon': 'assets/card_icons/All.png'},
      {'name': 'Fresh', 'icon': 'assets/card_icons/Fresh.png'},
      {'name': 'Essentials', 'icon': 'assets/card_icons/Essential.png'},
      {'name': 'Stationery', 'icon': 'assets/card_icons/Stationery.png'},
      {'name': 'Electronics', 'icon': 'assets/card_icons/headphones.png'},
      {'name': 'Beauty', 'icon': 'assets/card_icons/Beauty.png'},
      {'name': 'Paan Corner', 'icon': 'assets/card_icons/Pan_corner.png'},
    ];

    return SingleChildScrollView(
      scrollDirection: Axis.horizontal,
      physics: const BouncingScrollPhysics(),
      padding: const EdgeInsets.symmetric(horizontal: 16),
      child: Row(
        children: tabs.map((tab) {
          final isSelected = _selectedTopCategory == tab['name'];
          return GestureDetector(
            onTap: () {
              setState(() {
                _selectedTopCategory = tab['name']!;
              });
              if (kDebugMode) {
                try {
                  File(
                    '${Directory.systemTemp.path}/fillcart_dev_tab.txt',
                  ).writeAsStringSync(_selectedTopCategory);
                } catch (_) {}
              }
            },
            behavior: HitTestBehavior.opaque,
            child: Container(
              padding: const EdgeInsets.fromLTRB(10, 4, 10, 0),
              margin: const EdgeInsets.only(right: 6),
              child: Column(
                mainAxisSize: MainAxisSize.min,
                children: [
                  Row(
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      Transform.scale(
                        scale: tab['name'] == 'All' ? 1.35 : 1.0,
                        child: Image.asset(
                          tab['icon']!,
                          width: 20,
                          height: 20,
                          fit: BoxFit.contain,
                          errorBuilder: (_, _, _) => const Icon(
                            Icons.category_outlined,
                            size: 16,
                            color: Color(0xFF1F1F1F),
                          ),
                        ),
                      ),
                      const SizedBox(width: 6),
                      Text(
                        tab['name']!,
                        style: TextStyle(
                          fontSize: 12,
                          fontWeight: isSelected
                              ? FontWeight.w800
                              : FontWeight.w600,
                          color: const Color(0xFF1F1F1F),
                          letterSpacing: 0.2,
                        ),
                      ),
                    ],
                  ),
                  const SizedBox(height: 4),
                  // Active underline indicator
                  Container(
                    height: 2.5,
                    width: isSelected ? 36 : 0,
                    decoration: BoxDecoration(
                      color: isSelected
                          ? const Color(0xFFEAB308)
                          : Colors.transparent,
                      borderRadius: BorderRadius.circular(2),
                    ),
                  ),
                ],
              ),
            ),
          );
        }).toList(),
      ),
    );
  }

  Widget _buildPaanCornerTabContent() {
    final popularProducts = [
      const ProductItem(
        id: 'pc_1',
        title: 'Happydent White Xylitol',
        weight: '28 g Pack',
        optionsCount: '1 option',
        currentPrice: 35,
        originalPrice: 40,
        discountPercent: 12,
        rating: 4.8,
        reviewCount: '3.5K',
        imagePath: 'assets/products/pancorner/Happydent.png',
      ),
      const ProductItem(
        id: 'pc_2',
        title: 'Pulse Kachcha Aam',
        weight: '190 g Pouch',
        optionsCount: '1 option',
        currentPrice: 175,
        originalPrice: 210,
        discountPercent: 17,
        rating: 4.9,
        reviewCount: '5.2K',
        imagePath: 'assets/products/pancorner/Pulse.png',
      ),
      const ProductItem(
        id: 'pc_3',
        title: 'Orbit Spearmint',
        weight: '22 g Pack',
        optionsCount: '1 option',
        currentPrice: 189,
        originalPrice: 210,
        discountPercent: 10,
        rating: 4.7,
        reviewCount: '4K',
        imagePath: 'assets/products/pancorner/Saunf.png',
      ),
    ];

    final newArrivals = [
      const ProductItem(
        id: 'pn_1',
        title: 'Calcutta Meetha Paan',
        weight: '6 Pcs Box',
        optionsCount: '1 option',
        currentPrice: 160,
        originalPrice: 190,
        discountPercent: 15,
        rating: 4.8,
        reviewCount: '1.2K',
        imagePath: 'assets/products/pancorner/Pan.png',
      ),
      const ProductItem(
        id: 'pn_2',
        title: 'Rose Petal Mukhwas',
        weight: '120 g Jar',
        optionsCount: '1 option',
        currentPrice: 99,
        originalPrice: 120,
        discountPercent: 18,
        rating: 4.7,
        reviewCount: '900',
        imagePath: 'assets/products/pancorner/Gulkand.png',
      ),
      const ProductItem(
        id: 'pn_3',
        title: 'Imli Candy Bites',
        weight: '150 g Pack',
        optionsCount: '1 option',
        currentPrice: 60,
        originalPrice: 75,
        discountPercent: 20,
        rating: 4.6,
        reviewCount: '650',
        imagePath: 'assets/products/pancorner/Pulse.png',
      ),
    ];

    return Column(
      key: const ValueKey<String>('paan_corner_tab'),
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        // Paan Corner Hero Banner
        GestureDetector(
          onTap: () => _onCategoryTap('Paan Corner'),
          child: SizedBox(
            width: double.infinity,
            height: 180,
            child: Stack(
              fit: StackFit.expand,
              children: [
                Image.asset(
                  'assets/products/pancorner/Banner.jpg',
                  fit: BoxFit.cover,
                  errorBuilder: (_, _, _) =>
                      Container(color: const Color(0xFF14532D)),
                ),
                Container(
                  decoration: BoxDecoration(
                    gradient: LinearGradient(
                      begin: Alignment.centerLeft,
                      end: Alignment.centerRight,
                      colors: [
                        const Color(0xFF14291E).withValues(alpha: 0.92),
                        const Color(0xFF14291E).withValues(alpha: 0.55),
                        Colors.transparent,
                      ],
                      stops: const [0.0, 0.48, 0.85],
                    ),
                  ),
                ),
                Padding(
                  padding: const EdgeInsets.fromLTRB(18, 20, 16, 18),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    mainAxisAlignment: MainAxisAlignment.center,
                    children: [
                      RichText(
                        text: const TextSpan(
                          style: TextStyle(
                            fontSize: 22,
                            fontWeight: FontWeight.w800,
                            height: 1.15,
                          ),
                          children: [
                            TextSpan(
                              text: 'Paan ',
                              style: TextStyle(color: Colors.white),
                            ),
                            TextSpan(
                              text: 'Corner',
                              style: TextStyle(color: Color(0xFFDC2626)),
                            ),
                          ],
                        ),
                      ),
                      const SizedBox(height: 6),
                      const Text(
                        'Meetha, Sada & more.\nA little leaf. A lot of flavour.',
                        style: TextStyle(
                          fontSize: 11,
                          color: Colors.white,
                          height: 1.35,
                        ),
                      ),
                      const SizedBox(height: 14),
                      Container(
                        padding: const EdgeInsets.symmetric(
                          horizontal: 14,
                          vertical: 7,
                        ),
                        decoration: BoxDecoration(
                          color: const Color(0xFFFCD34D),
                          borderRadius: BorderRadius.circular(20),
                        ),
                        child: const Row(
                          mainAxisSize: MainAxisSize.min,
                          children: [
                            Text(
                              'Shop Now',
                              style: TextStyle(
                                fontSize: 11,
                                fontWeight: FontWeight.w700,
                                color: Color(0xFF111827),
                              ),
                            ),
                            SizedBox(width: 4),
                            Icon(
                              Icons.arrow_forward_rounded,
                              size: 13,
                              color: Color(0xFF111827),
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

        const SizedBox(height: 18),

        // Nearby Stores
        _buildSectionHeader('Nearby Stores'),
        const SizedBox(height: 12),
        SizedBox(
          height: 160,
          child: ListView(
            scrollDirection: Axis.horizontal,
            padding: const EdgeInsets.symmetric(horizontal: 16),
            physics: const BouncingScrollPhysics(),
            children: [
              _buildCompactStoreCard(
                'Rasila Paan',
                '0.8 km',
                'assets/products/pancorner/Shop1.jpg',
              ),
              const SizedBox(width: 12),
              _buildCompactStoreCard(
                'Paan Corner',
                '1.2 km',
                'assets/products/pancorner/Shop2.jpg',
              ),
              const SizedBox(width: 12),
              _buildCompactStoreCard(
                'Pooja Refreshments',
                '1.5 km',
                'assets/products/pancorner/Shop1.jpg',
              ),
            ],
          ),
        ),
        _buildSeeAllButton(() => _onCategoryTap('Nearby Stores')),

        const SizedBox(height: 18),

        // Shop by Category
        _buildCategorySection(
          title: 'Shop by Category',
          items: [
            _CategoryItem(
              name: 'Mouth\nFresheners',
              primaryImage: 'assets/products/pancorner/Saunf.png',
              onTap: () => _onCategoryTap('Mouth Fresheners'),
            ),
            _CategoryItem(
              name: 'Paan\nIngredients',
              primaryImage: 'assets/products/pancorner/Gulkand.png',
              onTap: () => _onCategoryTap('Paan Ingredients'),
            ),
            _CategoryItem(
              name: 'Ciggerate',
              primaryImage: 'assets/products/Paper_Product.png',
              onTap: () => _onCategoryTap('Ciggerate'),
            ),
          ],
        ),

        const SizedBox(height: 18),

        // Popular Products
        _buildSectionHeader('Popular Products'),
        const SizedBox(height: 12),
        _buildProductHorizontalList(popularProducts),
        _buildSeeAllButton(() => _onCategoryTap('Popular Products')),

        const SizedBox(height: 18),

        // Traditional Paan Collection
        Padding(
          padding: const EdgeInsets.symmetric(horizontal: 16),
          child: Container(
            padding: const EdgeInsets.all(14),
            decoration: BoxDecoration(
              color: const Color(0xFFDCFCE7),
              borderRadius: BorderRadius.circular(18),
            ),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                const Text(
                  'AUTHENTIC HERITAGE',
                  style: TextStyle(
                    fontSize: 9.5,
                    fontWeight: FontWeight.w700,
                    color: Color(0xFF15803D),
                    letterSpacing: 0.6,
                  ),
                ),
                const SizedBox(height: 2),
                const Text(
                  'Traditional Paan Collection',
                  style: TextStyle(
                    fontSize: 15.5,
                    fontWeight: FontWeight.w800,
                    color: Color(0xFF1E1E1E),
                  ),
                ),
                const SizedBox(height: 12),
                GridView.count(
                  shrinkWrap: true,
                  physics: const NeverScrollableScrollPhysics(),
                  crossAxisCount: 2,
                  crossAxisSpacing: 10,
                  mainAxisSpacing: 10,
                  childAspectRatio: 0.78,
                  children: [
                    _buildHeritageCard(
                      title: 'Kashmiri\nGulkand',
                      weight: '250 g Jar',
                      price: '₹145',
                      badge: 'Classic',
                      badgeColor: const Color(0xFFDC2626),
                      imagePath: 'assets/products/pancorner/Gulkand.png',
                    ),
                    _buildHeritageCard(
                      title: 'Roasted Saunf\nMix',
                      weight: '150 g Pack',
                      price: '₹85',
                      imagePath: 'assets/products/pancorner/Saunf.png',
                    ),
                    _buildHeritageCard(
                      title: 'Meetha Paan\nBites',
                      weight: '100 g Box',
                      price: '₹120',
                      badge: 'Fresh',
                      badgeColor: const Color(0xFF16A34A),
                      imagePath: 'assets/products/pancorner/Sweet_pan.png',
                    ),
                    _buildHeritageCard(
                      title: 'Cardamom\nElaichi Whole',
                      weight: '50 g Pouch',
                      price: '₹110',
                      imagePath: 'assets/products/pancorner/Elachi.png',
                    ),
                  ],
                ),
              ],
            ),
          ),
        ),

        const SizedBox(height: 18),

        // More Choices, More Refreshment Banner
        Padding(
          padding: const EdgeInsets.symmetric(horizontal: 16),
          child: ClipRRect(
            borderRadius: BorderRadius.circular(16),
            child: SizedBox(
              height: 155,
              width: double.infinity,
              child: Stack(
                fit: StackFit.expand,
                children: [
                  Image.asset(
                    'assets/products/pancorner/Refreshment_banner.jpg',
                    fit: BoxFit.cover,
                  ),
                  Container(
                    decoration: BoxDecoration(
                      gradient: LinearGradient(
                        begin: Alignment.centerLeft,
                        end: Alignment.centerRight,
                        colors: [
                          Colors.black.withValues(alpha: 0.72),
                          Colors.black.withValues(alpha: 0.35),
                          Colors.transparent,
                        ],
                        stops: const [0.0, 0.55, 0.9],
                      ),
                    ),
                  ),
                  Padding(
                    padding: const EdgeInsets.all(16),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      mainAxisAlignment: MainAxisAlignment.center,
                      children: [
                        const Text(
                          'More Choices, More\nRefreshment',
                          style: TextStyle(
                            fontSize: 16,
                            fontWeight: FontWeight.w800,
                            color: Colors.white,
                            height: 1.2,
                          ),
                        ),
                        const SizedBox(height: 4),
                        const Text(
                          'Explore our latest collection.',
                          style: TextStyle(fontSize: 11, color: Colors.white),
                        ),
                        const SizedBox(height: 12),
                        GestureDetector(
                          onTap: () => _onCategoryTap('Paan Corner'),
                          child: Container(
                            padding: const EdgeInsets.symmetric(
                              horizontal: 14,
                              vertical: 7,
                            ),
                            decoration: BoxDecoration(
                              color: const Color(0xFFF5B800),
                              borderRadius: BorderRadius.circular(10),
                            ),
                            child: const Text(
                              'Shop Collection',
                              style: TextStyle(
                                fontSize: 11.5,
                                fontWeight: FontWeight.w700,
                                color: Color(0xFF1E1E1E),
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
          ),
        ),

        const SizedBox(height: 20),

        // New Arrival
        _buildSectionHeader('New Arrival'),
        const SizedBox(height: 12),
        _buildProductHorizontalList(newArrivals),
        _buildSeeAllButton(() => _onCategoryTap('New Arrival')),

        const SizedBox(height: 30),
      ],
    );
  }

  Widget _buildHeritageCard({
    required String title,
    required String weight,
    required String price,
    required String imagePath,
    String? badge,
    Color? badgeColor,
  }) {
    return Container(
      padding: const EdgeInsets.all(10),
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(14),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Expanded(
            child: Stack(
              children: [
                Center(
                  child: Image.asset(
                    imagePath,
                    fit: BoxFit.contain,
                    errorBuilder: (_, _, _) =>
                        const Icon(Icons.image, size: 40),
                  ),
                ),
                if (badge != null)
                  Positioned(
                    top: 0,
                    left: 0,
                    child: Container(
                      padding: const EdgeInsets.symmetric(
                        horizontal: 6,
                        vertical: 2,
                      ),
                      decoration: BoxDecoration(
                        color: badgeColor ?? const Color(0xFF16A34A),
                        borderRadius: BorderRadius.circular(6),
                      ),
                      child: Text(
                        badge,
                        style: const TextStyle(
                          fontSize: 9,
                          fontWeight: FontWeight.w700,
                          color: Colors.white,
                        ),
                      ),
                    ),
                  ),
              ],
            ),
          ),
          const SizedBox(height: 6),
          Text(
            title,
            style: const TextStyle(
              fontSize: 12,
              fontWeight: FontWeight.w700,
              color: Color(0xFF1E1E1E),
              height: 1.15,
            ),
            maxLines: 2,
            overflow: TextOverflow.ellipsis,
          ),
          const SizedBox(height: 2),
          Text(
            weight,
            style: const TextStyle(fontSize: 10, color: Color(0xFF6B7280)),
          ),
          const SizedBox(height: 4),
          Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              Text(
                price,
                style: const TextStyle(
                  fontSize: 13,
                  fontWeight: FontWeight.w800,
                  color: Color(0xFF1E1E1E),
                ),
              ),
              GestureDetector(
                onTap: () {
                  ScaffoldMessenger.of(context).showSnackBar(
                    SnackBar(
                      content: Text('$title added to cart!'),
                      duration: const Duration(milliseconds: 700),
                    ),
                  );
                },
                child: Container(
                  width: 24,
                  height: 24,
                  decoration: BoxDecoration(
                    color: const Color(0xFFF5B800),
                    borderRadius: BorderRadius.circular(6),
                  ),
                  child: const Icon(Icons.add, size: 16, color: Colors.black),
                ),
              ),
            ],
          ),
        ],
      ),
    );
  }

  Widget _buildElectronicsTabContent() {
    final topDeals = [
      const ProductItem(
        id: 'el_1',
        title: 'Samsung Galaxy S25 | 256gb',
        weight: '256 GB',
        optionsCount: '3 options',
        currentPrice: 55499,
        originalPrice: 59999,
        discountPercent: 8,
        rating: 4.8,
        reviewCount: '3.5K',
        imagePath: "assets/products/electronics/Mobile's.png",
      ),
      const ProductItem(
        id: 'el_2',
        title: 'Oneplus Buds 5',
        weight: 'ANC',
        optionsCount: '2 options',
        currentPrice: 2999,
        originalPrice: 3599,
        discountPercent: 20,
        rating: 4.9,
        reviewCount: '5.2K',
        imagePath: 'assets/products/electronics/Earphones.png',
      ),
      const ProductItem(
        id: 'el_3',
        title: 'FireBolt SmartWatch',
        weight: 'AMOLED',
        optionsCount: '3 options',
        currentPrice: 1899,
        originalPrice: 4999,
        discountPercent: 65,
        rating: 4.7,
        reviewCount: '4K',
        imagePath: 'assets/products/electronics/Watch.png',
      ),
    ];

    final brandLogos = [
      'assets/products/electronics/Samaung.png',
      'assets/products/electronics/Apple.png',
      'assets/products/electronics/MI.png',
      'assets/products/electronics/Boat.png',
      'assets/products/electronics/Oneplus.png',
    ];

    return Column(
      key: const ValueKey<String>('electronics_tab'),
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        // Latest Electronics Hero Banner
        GestureDetector(
          onTap: () => _onCategoryTap('Electronics'),
          child: SizedBox(
            width: double.infinity,
            height: 180,
            child: Image.asset(
              'assets/images/electronics_banner.jpg',
              height: 180,
              width: double.infinity,
              fit: BoxFit.cover,
              errorBuilder: (_, _, _) => Container(
                height: 180,
                decoration: const BoxDecoration(
                  gradient: LinearGradient(
                    colors: [Color(0xFF4C1D95), Color(0xFF7C3AED)],
                  ),
                ),
              ),
            ),
          ),
        ),

        const SizedBox(height: 18),

        // Nearby Stores
        _buildSectionHeader('Nearby Stores'),
        const SizedBox(height: 12),
        SizedBox(
          height: 140,
          child: ListView(
            scrollDirection: Axis.horizontal,
            padding: const EdgeInsets.symmetric(horizontal: 16),
            physics: const BouncingScrollPhysics(),
            children: [
              _buildCompactStoreCard(
                'TechZone',
                '1.8 km',
                'assets/images/Nearby_store1.png',
              ),
              const SizedBox(width: 12),
              _buildCompactStoreCard(
                'ElectroMart',
                '1.5 km',
                'assets/images/Nearby_store2.png',
              ),
              const SizedBox(width: 12),
              _buildCompactStoreCard(
                'Gadget Hub',
                '2.0 km',
                'assets/images/Nearby_store3.png',
              ),
            ],
          ),
        ),
        _buildSeeAllButton(() => _onCategoryTap('Nearby Stores')),

        const SizedBox(height: 18),

        // Shop by Category
        _buildCategorySection(
          title: 'Shop by Category',
          items: [
            _CategoryItem(
              name: 'Home\nElectronics',
              primaryImage: 'assets/products/Electronics_Appliances.png',
              onTap: () => _onCategoryTap('Home Electronics'),
            ),
            _CategoryItem(
              name: 'Mobile &\nAccessories',
              primaryImage: 'assets/products/Mobile_Acceciories.png',
              onTap: () => _onCategoryTap('Mobile & Accessories'),
            ),
            _CategoryItem(
              name: 'Computer &\nTech',
              primaryImage: 'assets/products/Computer_tech.png',
              onTap: () => _onCategoryTap('Computer & Tech'),
            ),
            _CategoryItem(
              name: 'Smartwatches',
              primaryImage: 'assets/products/electronics/Watch.png',
              onTap: () => _onCategoryTap('Smartwatches'),
            ),
            _CategoryItem(
              name: 'TV &\nEntertainment',
              primaryImage: 'assets/products/electronics/Earphones.png',
              onTap: () => _onCategoryTap('TV & Entertainment'),
            ),
            _CategoryItem(
              name: 'Personal\nCare',
              primaryImage: 'assets/products/Computer_tech.png',
              onTap: () => _onCategoryTap('Personal Care'),
            ),
          ],
        ),

        const SizedBox(height: 16),

        // Home & Lifestyle Electronics Banner
        Padding(
          padding: const EdgeInsets.symmetric(horizontal: 16),
          child: Container(
            padding: const EdgeInsets.all(16),
            decoration: BoxDecoration(
              borderRadius: BorderRadius.circular(18),
              gradient: const LinearGradient(
                begin: Alignment.centerLeft,
                end: Alignment.centerRight,
                colors: [Color(0xFFFEF3C7), Color(0xFFE0F2FE)],
              ),
            ),
            child: Row(
              children: [
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      const Text(
                        'Home & Lifestyle\nElectronics',
                        style: TextStyle(
                          fontSize: 15.5,
                          fontWeight: FontWeight.w800,
                          color: Color(0xFF1E1E1E),
                          height: 1.15,
                        ),
                      ),
                      const SizedBox(height: 4),
                      const Text(
                        'Upgrade your home with smart &\nreliable tech',
                        style: TextStyle(
                          fontSize: 10.5,
                          color: Color(0xFF4B5563),
                        ),
                      ),
                      const SizedBox(height: 10),
                      Container(
                        padding: const EdgeInsets.symmetric(
                          horizontal: 12,
                          vertical: 6,
                        ),
                        decoration: BoxDecoration(
                          color: const Color(0xFF0F2D52),
                          borderRadius: BorderRadius.circular(16),
                        ),
                        child: const Text(
                          'Explore Deals →',
                          style: TextStyle(
                            fontSize: 11,
                            fontWeight: FontWeight.w700,
                            color: Colors.white,
                          ),
                        ),
                      ),
                    ],
                  ),
                ),
                Container(
                  width: 56,
                  height: 56,
                  decoration: const BoxDecoration(
                    color: Color(0xFFFACC15),
                    shape: BoxShape.circle,
                  ),
                  alignment: Alignment.center,
                  child: const Text(
                    'UP TO\n50%\nOFF',
                    textAlign: TextAlign.center,
                    style: TextStyle(
                      fontSize: 9.5,
                      fontWeight: FontWeight.w900,
                      color: Color(0xFF1E1E1E),
                      height: 1.1,
                    ),
                  ),
                ),
              ],
            ),
          ),
        ),

        const SizedBox(height: 20),

        // Top Deals for You
        _buildSectionHeader('Top Deals for You'),
        const SizedBox(height: 12),
        _buildProductHorizontalList(topDeals),

        const SizedBox(height: 20),

        // Shop by Brands
        _buildSectionHeader('Shop by Brands'),
        const SizedBox(height: 12),
        SizedBox(
          height: 52,
          child: ListView.separated(
            scrollDirection: Axis.horizontal,
            padding: const EdgeInsets.symmetric(horizontal: 16),
            itemCount: brandLogos.length,
            separatorBuilder: (_, _) => const SizedBox(width: 10),
            itemBuilder: (context, index) {
              return GestureDetector(
                onTap: () {
                  Navigator.of(context).push(
                    MaterialPageRoute<void>(
                      builder: (_) => const ShopByBrandsScreen(),
                    ),
                  );
                },
                child: Container(
                  width: 72,
                  padding: const EdgeInsets.all(8),
                  decoration: BoxDecoration(
                    color: Colors.white,
                    borderRadius: BorderRadius.circular(12),
                    border: Border.all(color: const Color(0xFFF0EFEA)),
                  ),
                  child: Image.asset(
                    brandLogos[index],
                    fit: BoxFit.contain,
                    errorBuilder: (_, _, _) =>
                        const Icon(Icons.devices, size: 20),
                  ),
                ),
              );
            },
          ),
        ),
        _buildSeeAllButton(() {
          Navigator.of(context).push(
            MaterialPageRoute<void>(builder: (_) => const ShopByBrandsScreen()),
          );
        }),

        const SizedBox(height: 30),
      ],
    );
  }

  Widget _buildFreshTabContent() {
    final freshPicks = [
      const ProductItem(
        id: 'fp_1',
        title: 'Fresh Tomatoes',
        weight: '1 kg',
        optionsCount: '2 options',
        currentPrice: 59,
        originalPrice: 160,
        discountPercent: 17,
        rating: 4.8,
        reviewCount: '3.5K',
        imagePath: 'assets/products/fresh_tomato.png',
      ),
      const ProductItem(
        id: 'fp_2',
        title: 'Fresh Bananas',
        weight: '1 dozen',
        optionsCount: '1 option',
        currentPrice: 48,
        originalPrice: 65,
        discountPercent: 15,
        rating: 4.9,
        reviewCount: '5.2K',
        imagePath: 'assets/products/fresh_banana.png',
      ),
      const ProductItem(
        id: 'fp_3',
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

    final rupeeOneProducts = [
      const ProductItem(
        id: 'r1_1',
        title: 'Fresh Tomatoes',
        weight: '500 g',
        optionsCount: '2 options',
        currentPrice: 1,
        originalPrice: 160,
        discountPercent: 99,
        rating: 4.8,
        reviewCount: '3.5K',
        imagePath: 'assets/products/fresh_tomato.png',
      ),
      const ProductItem(
        id: 'r1_2',
        title: 'Fresh Bananas',
        weight: '6 pcs',
        optionsCount: '1 option',
        currentPrice: 1,
        originalPrice: 65,
        discountPercent: 98,
        rating: 4.9,
        reviewCount: '5.2K',
        imagePath: 'assets/products/fresh_banana.png',
      ),
      const ProductItem(
        id: 'r1_3',
        title: 'Fortune Atta',
        weight: '1 kg',
        optionsCount: '2 options',
        currentPrice: 1,
        originalPrice: 160,
        discountPercent: 99,
        rating: 4.8,
        reviewCount: '3.5K',
        imagePath: 'assets/products/fortune_atta.png',
      ),
    ];

    return Column(
      key: const ValueKey<String>('fresh_tab'),
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        // Fresh Essentials Hero Banner
        GestureDetector(
          onTap: () => _onCategoryTap('Fruits & Veggies'),
          child: SizedBox(
            width: double.infinity,
            height: 180,
            child: Image.asset(
              'assets/images/fresh_banner.jpg',
              height: 180,
              width: double.infinity,
              fit: BoxFit.cover,
              errorBuilder: (_, _, _) => Container(
                height: 180,
                decoration: const BoxDecoration(
                  gradient: LinearGradient(
                    colors: [Color(0xFF60A5FA), Color(0xFF93C5FD)],
                  ),
                ),
              ),
            ),
          ),
        ),

        const SizedBox(height: 18),

        // Nearby Stores
        _buildSectionHeader('Nearby Stores'),
        const SizedBox(height: 12),
        SizedBox(
          height: 160,
          child: ListView(
            scrollDirection: Axis.horizontal,
            padding: const EdgeInsets.symmetric(horizontal: 16),
            physics: const BouncingScrollPhysics(),
            children: [
              _buildCompactStoreCard(
                'Green Valley Fresh Mart',
                '1.8 km',
                'assets/images/Nearby_store1.png',
              ),
              const SizedBox(width: 12),
              _buildCompactStoreCard(
                'City Meat House',
                '1.5 km',
                'assets/images/Nearby_store2.png',
              ),
              const SizedBox(width: 12),
              _buildCompactStoreCard(
                'Daily Fresh Super...',
                '2.0 km',
                'assets/images/Nearby_store3.png',
              ),
            ],
          ),
        ),
        _buildSeeAllButton(() => _onCategoryTap('Nearby Stores')),

        const SizedBox(height: 18),

        // Fresh Category Grid
        _buildCategorySection(
          title: 'Fresh',
          items: [
            _CategoryItem(
              name: 'Fruits &\nVeggies',
              primaryImage: 'assets/products/Fruits_Veggies.png',
              secondaryImage: 'assets/products/Fruits_Veggies1.png',
              onTap: () => _onCategoryTap('Fruits & Veggies'),
            ),
            _CategoryItem(
              name: 'Dairy',
              primaryImage: 'assets/products/Dairy.png',
              onTap: () => _onCategoryTap('Dairy'),
            ),
            _CategoryItem(
              name: 'Egg, Meat &\nFish',
              primaryImage: 'assets/products/Non_veg.png',
              onTap: () => _onCategoryTap('Egg, Meat & Fish'),
            ),
          ],
        ),

        const SizedBox(height: 18),

        // Fresh Picks for You
        _buildSectionHeader('Fresh Picks for You'),
        const SizedBox(height: 12),
        _buildProductHorizontalList(freshPicks),

        const SizedBox(height: 20),

        // Product at ₹1
        _buildSectionHeader('Product at ₹1'),
        const SizedBox(height: 12),
        _buildProductHorizontalList(rupeeOneProducts),

        const SizedBox(height: 20),

        // Recently Bought
        _buildSectionHeader('Recently Bought'),
        const SizedBox(height: 12),
        _buildRecentlyBought(),

        const SizedBox(height: 30),
      ],
    );
  }

  Widget _buildProductHorizontalList(List<ProductItem> products) {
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
                      textColor: const Color(0xFFF5B800),
                      onPressed: _onOpenCart,
                    ),
                  ),
                );
              },
            ),
          );
        },
      ),
    );
  }

  Widget _buildHeroOfferBanner() {
    return GestureDetector(
      onTap: () => _onCategoryTap('Atta, Dal & Rice'),
      child: SizedBox(
        width: double.infinity,
        height: 180,
        child: Image.asset(
          'assets/images/Banner.png',
          fit: BoxFit.fill,
          width: double.infinity,
          errorBuilder: (_, _, _) => Container(
            decoration: const BoxDecoration(
              gradient: LinearGradient(
                colors: [Color(0xFFF5B014), Color(0xFFFFD54F)],
              ),
            ),
          ),
        ),
      ),
    );
  }

  Widget _buildCategorySection({
    required String title,
    required List<_CategoryItem> items,
  }) {
    return Padding(
      padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 6),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(
            title,
            style: const TextStyle(
              fontSize: 15,
              fontWeight: FontWeight.w800,
              color: Color(0xFF1E1E1E),
              letterSpacing: -0.2,
            ),
          ),
          const SizedBox(height: 8),
          GridView.builder(
            shrinkWrap: true,
            physics: const NeverScrollableScrollPhysics(),
            itemCount: items.length,
            gridDelegate: const SliverGridDelegateWithFixedCrossAxisCount(
              crossAxisCount: 3,
              crossAxisSpacing: 10,
              mainAxisSpacing: 10,
              childAspectRatio: 0.98,
            ),
            itemBuilder: (context, index) {
              final item = items[index];
              return _buildCategoryCard(item);
            },
          ),
        ],
      ),
    );
  }

  Widget _buildCategoryCard(_CategoryItem item) {
    return GestureDetector(
      onTap: item.onTap,
      behavior: HitTestBehavior.opaque,
      child: Container(
        decoration: BoxDecoration(
          color: Colors.white,
          borderRadius: BorderRadius.circular(16),
          border: Border.all(color: const Color(0xFFF1EEE6), width: 1.2),
          boxShadow: [
            BoxShadow(
              color: Colors.black.withValues(alpha: 0.025),
              blurRadius: 4,
              offset: const Offset(0, 1.5),
            ),
          ],
        ),
        child: ClipRRect(
          borderRadius: BorderRadius.circular(16),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Padding(
                padding: const EdgeInsets.fromLTRB(9, 8, 8, 0),
                child: Text(
                  item.name,
                  style: const TextStyle(
                    fontSize: 11.5,
                    fontWeight: FontWeight.w700,
                    color: Color(0xFF1F1F1F),
                    height: 1.15,
                  ),
                  maxLines: 2,
                  overflow: TextOverflow.ellipsis,
                ),
              ),
              const SizedBox(height: 2),
              Expanded(
                child: Align(
                  alignment: Alignment.bottomRight,
                  child: Row(
                    mainAxisSize: MainAxisSize.min,
                    crossAxisAlignment: CrossAxisAlignment.end,
                    children: [
                      if (item.secondaryImage != null)
                        Flexible(
                          child: Padding(
                            padding: const EdgeInsets.only(right: 2),
                            child: Image.asset(
                              item.secondaryImage!,
                              fit: BoxFit.contain,
                              errorBuilder: (_, _, _) =>
                                  const SizedBox.shrink(),
                            ),
                          ),
                        ),
                      if (item.primaryImage != null)
                        Flexible(
                          child: Image.asset(
                            item.primaryImage!,
                            fit: BoxFit.contain,
                            errorBuilder: (_, _, _) => const Icon(
                              Icons.category_outlined,
                              size: 32,
                              color: Color(0xFF9E9E9E),
                            ),
                          ),
                        ),
                    ],
                  ),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }

  Widget _buildPromoCarouselBanner() {
    return SizedBox(
      height: 165,
      child: ListView(
        scrollDirection: Axis.horizontal,
        padding: const EdgeInsets.symmetric(horizontal: 16),
        physics: const BouncingScrollPhysics(),
        children: [
          _buildPromoBannerCard('assets/images/Offer_card2.png'),
          const SizedBox(width: 12),
          _buildPromoBannerCard('assets/images/Offer_Card3.png'),
        ],
      ),
    );
  }

  Widget _buildPromoBannerCard(String imagePath) {
    return GestureDetector(
      onTap: () => _onCategoryTap('Special Offers'),
      child: ClipRRect(
        borderRadius: BorderRadius.circular(16),
        child: AspectRatio(
          aspectRatio: 560 / 392,
          child: Image.asset(
            imagePath,
            fit: BoxFit.cover,
            errorBuilder: (_, _, _) =>
                Container(width: 236, color: const Color(0xFF0F1E36)),
          ),
        ),
      ),
    );
  }

  Widget _buildSectionHeader(String title) {
    return Padding(
      padding: const EdgeInsets.symmetric(horizontal: 16),
      child: Text(
        title,
        style: const TextStyle(
          fontSize: 16,
          fontWeight: FontWeight.w800,
          color: Color(0xFF1E1E1E),
        ),
      ),
    );
  }

  Widget _buildSeeAllButton(VoidCallback onTap) {
    return Padding(
      padding: const EdgeInsets.fromLTRB(16, 12, 16, 0),
      child: GestureDetector(
        onTap: onTap,
        behavior: HitTestBehavior.opaque,
        child: Container(
          height: 36,
          decoration: BoxDecoration(
            color: const Color(0xFFF3F4F6),
            borderRadius: BorderRadius.circular(8),
          ),
          alignment: Alignment.center,
          child: Row(
            mainAxisSize: MainAxisSize.min,
            children: [
              const Text(
                'See all',
                style: TextStyle(
                  fontSize: 13,
                  fontWeight: FontWeight.w600,
                  color: Color(0xFFF5B014),
                ),
              ),
              const SizedBox(width: 10),
              SvgPicture.asset(
                'assets/svg/right_arrow.svg',
                width: 10,
                height: 10,
                colorFilter: const ColorFilter.mode(
                  Color(0xFFF5B014),
                  BlendMode.srcIn,
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }

  Widget _buildFeaturedStores() {
    return SizedBox(
      height: 205,
      child: ListView(
        scrollDirection: Axis.horizontal,
        padding: const EdgeInsets.symmetric(horizontal: 16),
        physics: const BouncingScrollPhysics(),
        children: [
          _buildStoreCard(
            title: 'Fresh Mart',
            subtitle: '★ 4.8 • Grocery • Vegetables',
            distanceTime: '1.2 Km • Vijay Nagar • 12-15 min',
            imagePath: 'assets/images/features_store1.png',
            onTap: () {
              Navigator.of(context).push(
                MaterialPageRoute<void>(
                  builder: (_) =>
                      const StoreDetailsScreen(storeName: 'Fresh Mart'),
                ),
              );
            },
          ),
          const SizedBox(width: 12),
          _buildStoreCard(
            title: 'Digital Electronics',
            subtitle: '★ 4.6 • Electronics & Tech',
            distanceTime: '1.7 Km • Palasia • 20-25 min',
            imagePath: 'assets/images/features_store2.png',
          ),
        ],
      ),
    );
  }

  Widget _buildStoreCard({
    required String title,
    required String subtitle,
    required String distanceTime,
    required String imagePath,
    VoidCallback? onTap,
  }) {
    return GestureDetector(
      onTap: onTap ?? () => _onCategoryTap(title),
      behavior: HitTestBehavior.opaque,
      child: Container(
        width: 240,
        decoration: BoxDecoration(
          color: Colors.white,
          borderRadius: BorderRadius.circular(16),
          border: Border.all(color: const Color(0xFFF0EFEA)),
          boxShadow: [
            BoxShadow(
              color: Colors.black.withValues(alpha: 0.03),
              blurRadius: 6,
              offset: const Offset(0, 2),
            ),
          ],
        ),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            ClipRRect(
              borderRadius: const BorderRadius.vertical(
                top: Radius.circular(16),
              ),
              child: Image.asset(
                imagePath,
                height: 110,
                width: double.infinity,
                fit: BoxFit.cover,
                errorBuilder: (_, _, _) => Container(
                  height: 110,
                  color: const Color(0xFFE5E7EB),
                  child: const Icon(
                    Icons.store,
                    size: 40,
                    color: Color(0xFF9CA3AF),
                  ),
                ),
              ),
            ),
            Padding(
              padding: const EdgeInsets.all(10),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Row(
                    mainAxisAlignment: MainAxisAlignment.spaceBetween,
                    children: [
                      Expanded(
                        child: Text(
                          title,
                          style: const TextStyle(
                            fontSize: 13.5,
                            fontWeight: FontWeight.w700,
                            color: Color(0xFF1F1F1F),
                          ),
                          maxLines: 1,
                          overflow: TextOverflow.ellipsis,
                        ),
                      ),
                      SvgPicture.asset(
                        'assets/svg/Heart.svg',
                        width: 16,
                        height: 14,
                        colorFilter: const ColorFilter.mode(
                          Color(0xFF9CA3AF),
                          BlendMode.srcIn,
                        ),
                      ),
                    ],
                  ),
                  const SizedBox(height: 2),
                  Text(
                    subtitle,
                    style: const TextStyle(
                      fontSize: 11,
                      color: Color(0xFF6B7280),
                    ),
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                  ),
                  const SizedBox(height: 2),
                  Text(
                    distanceTime,
                    style: const TextStyle(
                      fontSize: 10.5,
                      color: Color(0xFF9CA3AF),
                    ),
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                  ),
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildNearbyStores() {
    return SizedBox(
      height: 160,
      child: ListView(
        scrollDirection: Axis.horizontal,
        padding: const EdgeInsets.symmetric(horizontal: 16),
        physics: const BouncingScrollPhysics(),
        children: [
          _buildCompactStoreCard(
            'Organic Vegetable store',
            '1.8 km',
            'assets/images/Nearby_store1.png',
          ),
          const SizedBox(width: 12),
          _buildCompactStoreCard(
            'Grocery Hub 89',
            '1.5 km',
            'assets/images/Nearby_store2.png',
          ),
          const SizedBox(width: 12),
          _buildCompactStoreCard(
            'City Pharmacy',
            '2.0 km',
            'assets/images/Nearby_store3.png',
          ),
        ],
      ),
    );
  }

  Widget _buildCompactStoreCard(
    String name,
    String distance,
    String? imagePath,
  ) {
    return GestureDetector(
      onTap: () => _onCategoryTap(name),
      behavior: HitTestBehavior.opaque,
      child: Container(
        width: 135,
        padding: const EdgeInsets.only(bottom: 8),
        decoration: BoxDecoration(
          color: Colors.white,
          borderRadius: BorderRadius.circular(16),
          border: Border.all(color: const Color(0xFFF0EFEA)),
          boxShadow: [
            BoxShadow(
              color: Colors.black.withValues(alpha: 0.025),
              blurRadius: 4,
              offset: const Offset(0, 1),
            ),
          ],
        ),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Stack(
              children: [
                ClipRRect(
                  borderRadius: BorderRadius.circular(10),
                  child: imagePath != null
                      ? Image.asset(
                          imagePath,
                          height: 72,
                          width: double.infinity,
                          fit: BoxFit.cover,
                          errorBuilder: (_, _, _) => Container(
                            height: 72,
                            color: const Color(0xFFE5E7EB),
                            child: const Icon(Icons.store, size: 28),
                          ),
                        )
                      : Container(
                          height: 72,
                          width: double.infinity,
                          decoration: BoxDecoration(
                            color: const Color(0xFFF3F4F6),
                            borderRadius: BorderRadius.circular(10),
                          ),
                          child: const Icon(
                            Icons.storefront_outlined,
                            size: 26,
                            color: Color(0xFF9CA3AF),
                          ),
                        ),
                ),
                Positioned(
                  top: 4,
                  right: 4,
                  child: Container(
                    padding: const EdgeInsets.symmetric(
                      horizontal: 6,
                      vertical: 2,
                    ),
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
            Padding(
              padding: const EdgeInsets.fromLTRB(8, 8, 8, 0),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    name,
                    style: const TextStyle(
                      fontSize: 14,
                      fontWeight: FontWeight.w700,
                      color: Color(0xFF1F1F1F),
                      height: 1.2,
                    ),
                    maxLines: 2,
                    overflow: TextOverflow.ellipsis,
                  ),
                  const SizedBox(height: 4),
                  const Text(
                    '10-15 min • Indore',
                    style: TextStyle(
                      fontSize: 10,
                      color: Color(0xFF6B7280),
                      height: 1.25,
                    ),
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                  ),
                  const Text(
                    'Groceries & Essentials',
                    style: TextStyle(
                      fontSize: 10,
                      color: Color(0xFF6B7280),
                      height: 1.25,
                    ),
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                  ),
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildTopPicks() {
    return SizedBox(
      height: 195,
      child: ListView(
        scrollDirection: Axis.horizontal,
        padding: const EdgeInsets.symmetric(horizontal: 16),
        physics: const BouncingScrollPhysics(),
        children: [
          _buildTopPickCard(
            'Solanki Kirana',
            '★ 4.6 | 2.5k orders',
            '15-20 min • 1.1 Km',
            'assets/images/Kirana_store.png',
          ),
          const SizedBox(width: 12),
          _buildTopPickCard(
            'Solanki Kirana',
            '★ 4.6 | 2.5k orders',
            '15-20 min • 1.1 Km',
            'assets/images/Kirana_store.png',
          ),
        ],
      ),
    );
  }

  Widget _buildTopPickCard(
    String title,
    String rating,
    String details,
    String imagePath,
  ) {
    return GestureDetector(
      onTap: () => _onCategoryTap(title),
      behavior: HitTestBehavior.opaque,
      child: Container(
        width: 200,
        decoration: BoxDecoration(
          color: Colors.white,
          borderRadius: BorderRadius.circular(14),
          border: Border.all(color: const Color(0xFFF0EFEA)),
          boxShadow: [
            BoxShadow(
              color: Colors.black.withValues(alpha: 0.025),
              blurRadius: 4,
              offset: const Offset(0, 1),
            ),
          ],
        ),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Stack(
              children: [
                ClipRRect(
                  borderRadius: const BorderRadius.vertical(
                    top: Radius.circular(14),
                  ),
                  child: Image.asset(
                    imagePath,
                    height: 95,
                    width: double.infinity,
                    fit: BoxFit.cover,
                    errorBuilder: (_, _, _) => Container(
                      height: 95,
                      color: const Color(0xFFE5E7EB),
                      child: const Icon(Icons.store, size: 30),
                    ),
                  ),
                ),
                Positioned(
                  top: 6,
                  left: 6,
                  child: Container(
                    padding: const EdgeInsets.symmetric(
                      horizontal: 6,
                      vertical: 2,
                    ),
                    decoration: BoxDecoration(
                      color: Colors.red.shade600,
                      borderRadius: BorderRadius.circular(6),
                    ),
                    child: const Text(
                      '🔥 Trending',
                      style: TextStyle(
                        fontSize: 9,
                        fontWeight: FontWeight.w700,
                        color: Colors.white,
                      ),
                    ),
                  ),
                ),
                Positioned(
                  top: 6,
                  right: 6,
                  child: Container(
                    width: 24,
                    height: 24,
                    decoration: BoxDecoration(
                      color: Colors.white.withValues(alpha: 0.85),
                      shape: BoxShape.circle,
                    ),
                    alignment: Alignment.center,
                    child: SvgPicture.asset(
                      'assets/svg/Heart.svg',
                      width: 13,
                      height: 12,
                      colorFilter: const ColorFilter.mode(
                        Color(0xFF6B7280),
                        BlendMode.srcIn,
                      ),
                    ),
                  ),
                ),
              ],
            ),
            Padding(
              padding: const EdgeInsets.all(8),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    title,
                    style: const TextStyle(
                      fontSize: 12.5,
                      fontWeight: FontWeight.w700,
                      color: Color(0xFF1F1F1F),
                    ),
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                  ),
                  const SizedBox(height: 2),
                  const Text(
                    'Grocery • Vegetables',
                    style: TextStyle(fontSize: 10.5, color: Color(0xFF6B7280)),
                  ),
                  const SizedBox(height: 2),
                  Row(
                    children: [
                      Text(
                        rating,
                        style: const TextStyle(
                          fontSize: 10.5,
                          color: Color(0xFF6B7280),
                        ),
                      ),
                    ],
                  ),
                  const SizedBox(height: 2),
                  Text(
                    details,
                    style: const TextStyle(
                      fontSize: 10,
                      color: Color(0xFF9CA3AF),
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

  Widget _buildRecentlyBought() {
    return SizedBox(
      height: 255,
      child: ListView.separated(
        scrollDirection: Axis.horizontal,
        padding: const EdgeInsets.symmetric(horizontal: 16),
        physics: const BouncingScrollPhysics(),
        itemCount: _recentlyBought.length,
        separatorBuilder: (_, _) => const SizedBox(width: 12),
        itemBuilder: (context, index) {
          final product = _recentlyBought[index];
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
                  _recentlyBought[index] = product.copyWith(
                    isFavorite: !product.isFavorite,
                  );
                });
              },
            ),
          );
        },
      ),
    );
  }

  Widget _buildBeautyTabContent() {
    final categories = [
      {
        'title': 'Bath, Body\n& Oral Care',
        'img': 'assets/products/Beauty/Sampoo.png',
      },
      {'title': 'Hair care', 'img': 'assets/products/Beauty/Hair_Oil.png'},
      {'title': 'Skin & Face', 'img': 'assets/products/Beauty/Face_Wash.png'},
      {'title': 'Fragrances', 'img': 'assets/products/Beauty/Perfume.png'},
      {'title': 'Serums', 'img': 'assets/products/Beauty/Serium.png'},
      {
        'title': 'Beauty\nTools',
        'img': 'assets/products/Beauty/Beauty_tool.png',
      },
      {
        'title': "Men's\nGrooming",
        'img': 'assets/products/Beauty/Hair_Oil.png',
      },
      {
        'title': 'Sexual\nWellness',
        'img': 'assets/products/Beauty/Face_Wash.png',
      },
      {'title': 'Baby Care', 'img': 'assets/products/Beauty/cetaphil.png'},
    ];

    final lovedBrands = [
      {'name': 'DOT & KEY', 'img': 'assets/products/Beauty/Dot_key.png'},
      {'name': 'Cetaphil', 'img': 'assets/products/Beauty/cetaphil.png'},
      {'name': 'M caffeine', 'img': 'assets/products/Beauty/M_Caffeine.png'},
      {'name': 'Foxtale', 'img': 'assets/products/Beauty/Foxtale.png'},
    ];

    return Column(
      key: const ValueKey<String>('beauty_tab'),
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        // 1. Beauty Hero Banner
        GestureDetector(
          onTap: () => _onCategoryTap('Beauty'),
          child: Container(
            width: double.infinity,
            height: 180,
            decoration: const BoxDecoration(
              gradient: LinearGradient(
                begin: Alignment.topLeft,
                end: Alignment.bottomRight,
                colors: [
                  Color(0xFF7A011A),
                  Color(0xFFD6010B),
                  Color(0xFFFF241F),
                ],
              ),
            ),
            child: Stack(
              fit: StackFit.expand,
              children: [
                Opacity(
                  opacity: 0.35,
                  child: Image.asset(
                    'assets/products/Beauty/Banner_bg.png',
                    fit: BoxFit.cover,
                  ),
                ),
                Positioned(
                  right: -6,
                  bottom: 0,
                  top: 12,
                  width: 240,
                  child: Image.asset(
                    'assets/products/Beauty/Banner_fg.png',
                    fit: BoxFit.contain,
                    alignment: Alignment.bottomRight,
                  ),
                ),
                Padding(
                  padding: const EdgeInsets.fromLTRB(18, 20, 16, 18),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    mainAxisAlignment: MainAxisAlignment.center,
                    children: [
                      const Text(
                        'A Little\nMore Glow',
                        style: TextStyle(
                          fontSize: 24,
                          fontWeight: FontWeight.w800,
                          color: Colors.white,
                          height: 1.12,
                          fontFamily: 'Georgia',
                        ),
                      ),
                      const SizedBox(height: 8),
                      const SizedBox(
                        width: 170,
                        child: Text(
                          'Discover beauty essentials that add a touch of glow, care and confidence to your everyday routine.',
                          maxLines: 4,
                          overflow: TextOverflow.ellipsis,
                          style: TextStyle(
                            fontSize: 9.5,
                            color: Colors.white,
                            height: 1.32,
                          ),
                        ),
                      ),
                      const SizedBox(height: 12),
                      Container(
                        padding: const EdgeInsets.symmetric(
                          horizontal: 14,
                          vertical: 7,
                        ),
                        decoration: BoxDecoration(
                          color: const Color(0xFFFFFBEB),
                          borderRadius: BorderRadius.circular(20),
                        ),
                        child: const Row(
                          mainAxisSize: MainAxisSize.min,
                          children: [
                            Text(
                              'Explore Beauty',
                              style: TextStyle(
                                fontSize: 10,
                                fontWeight: FontWeight.w700,
                                color: Color(0xFF1F2937),
                              ),
                            ),
                            SizedBox(width: 4),
                            Icon(
                              Icons.arrow_forward_rounded,
                              size: 12,
                              color: Color(0xFF1F2937),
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

        const SizedBox(height: 18),

        // 2. Nearby Stores
        _buildSectionHeader('Nearby Stores'),
        const SizedBox(height: 12),
        SizedBox(
          height: 160,
          child: ListView(
            scrollDirection: Axis.horizontal,
            padding: const EdgeInsets.symmetric(horizontal: 16),
            physics: const BouncingScrollPhysics(),
            children: [
              _buildCompactStoreCard(
                'Rasila Paan',
                '0.6 km',
                'assets/products/pancorner/Shop1.jpg',
              ),
              const SizedBox(width: 12),
              _buildCompactStoreCard(
                'Paan Corner',
                '1.2 km',
                'assets/products/pancorner/Shop2.jpg',
              ),
              const SizedBox(width: 12),
              _buildCompactStoreCard(
                'Pooja Refreshments',
                '1.5 km',
                'assets/products/pancorner/Shop1.jpg',
              ),
            ],
          ),
        ),
        const SizedBox(height: 12),
        _buildSeeAllButton(() => _onCategoryTap('Nearby Stores')),

        const SizedBox(height: 22),

        // 3. Shop by Category (3x3 Grid)
        _buildSectionHeader('Shop by Category'),
        const SizedBox(height: 12),
        Padding(
          padding: const EdgeInsets.symmetric(horizontal: 16),
          child: GridView.builder(
            shrinkWrap: true,
            physics: const NeverScrollableScrollPhysics(),
            itemCount: categories.length,
            gridDelegate: const SliverGridDelegateWithFixedCrossAxisCount(
              crossAxisCount: 3,
              crossAxisSpacing: 10,
              mainAxisSpacing: 10,
              childAspectRatio: 101.33 / 104.5,
            ),
            itemBuilder: (context, index) {
              final cat = categories[index];
              return GestureDetector(
                onTap: () =>
                    _onCategoryTap(cat['title']!.replaceAll('\n', ' ')),
                child: Container(
                  decoration: BoxDecoration(
                    color: Colors.white,
                    borderRadius: BorderRadius.circular(12),
                    border: Border.all(
                      color: const Color(0xFFB0B0B0),
                      width: 1,
                    ),
                  ),
                  clipBehavior: Clip.hardEdge,
                  child: Stack(
                    children: [
                      Positioned(
                        top: 34,
                        left: 34,
                        width: 78,
                        height: 74,
                        child: Image.asset(cat['img']!, fit: BoxFit.contain),
                      ),
                      Padding(
                        padding: const EdgeInsets.fromLTRB(8, 8, 8, 0),
                        child: Text(
                          cat['title']!,
                          maxLines: 2,
                          overflow: TextOverflow.ellipsis,
                          style: const TextStyle(
                            fontSize: 11.5,
                            fontWeight: FontWeight.w600,
                            color: Color(0xFF1F2937),
                            height: 1.2,
                          ),
                        ),
                      ),
                    ],
                  ),
                ),
              );
            },
          ),
        ),

        const SizedBox(height: 20),

        // 4. Deals of the Day
        Container(
          margin: const EdgeInsets.symmetric(horizontal: 16),
          padding: const EdgeInsets.fromLTRB(12, 14, 12, 14),
          decoration: BoxDecoration(
            color: const Color(0xFFFDF2F4),
            borderRadius: BorderRadius.circular(16),
            border: Border.all(color: const Color(0xFFFBCFE8)),
          ),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Row(
                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                children: [
                  Container(
                    padding: const EdgeInsets.symmetric(
                      horizontal: 10,
                      vertical: 5,
                    ),
                    decoration: BoxDecoration(
                      color: const Color(0xFFDC2626),
                      borderRadius: BorderRadius.circular(20),
                    ),
                    child: const Row(
                      mainAxisSize: MainAxisSize.min,
                      children: [
                        Icon(
                          Icons.local_offer_rounded,
                          color: Colors.white,
                          size: 13,
                        ),
                        SizedBox(width: 5),
                        Text(
                          'Deals of the Day',
                          style: TextStyle(
                            color: Colors.white,
                            fontSize: 12,
                            fontWeight: FontWeight.w700,
                          ),
                        ),
                      ],
                    ),
                  ),
                  Row(
                    children: [
                      const Text(
                        'Ends in ',
                        style: TextStyle(
                          fontSize: 11,
                          fontWeight: FontWeight.w500,
                          color: Color(0xFF4B5563),
                        ),
                      ),
                      _buildTimerBox('07'),
                      const Text(
                        ' : ',
                        style: TextStyle(
                          fontWeight: FontWeight.w700,
                          fontSize: 11,
                        ),
                      ),
                      _buildTimerBox('45'),
                      const Text(
                        ' : ',
                        style: TextStyle(
                          fontWeight: FontWeight.w700,
                          fontSize: 11,
                        ),
                      ),
                      _buildTimerBox('21'),
                    ],
                  ),
                ],
              ),
              const SizedBox(height: 6),
              const Text(
                'Lowest price guaranteed',
                style: TextStyle(fontSize: 11, color: Color(0xFF6B7280)),
              ),
              const SizedBox(height: 12),
              Row(
                children: [
                  Expanded(
                    child: _buildBeautyDealCard(
                      title: 'Exo Dishwash',
                      price: 220,
                      mrp: 280,
                      img: 'assets/products/Beauty/Face_Wash.png',
                    ),
                  ),
                  const SizedBox(width: 8),
                  Expanded(
                    child: _buildBeautyDealCard(
                      title: 'Harpic Cleaner',
                      price: 220,
                      mrp: 280,
                      img: 'assets/products/Beauty/Serium.png',
                    ),
                  ),
                  const SizedBox(width: 8),
                  Expanded(
                    child: _buildBeautyDealCard(
                      title: 'Surf excel',
                      price: 220,
                      mrp: 280,
                      img: 'assets/products/Beauty/Sampoo.png',
                    ),
                  ),
                ],
              ),
            ],
          ),
        ),

        const SizedBox(height: 22),

        // 5. Bestsellers
        _buildSectionHeader('Bestsellers'),
        const SizedBox(height: 12),
        _buildProductHorizontalList([
          const ProductItem(
            id: 'beauty_best_1',
            title: 'Mamaearth Vitamin C Face Wash',
            weight: '100ml Pack',
            optionsCount: '1 option',
            currentPrice: 35,
            originalPrice: 45,
            discountPercent: 22,
            rating: 4.8,
            reviewCount: '3.5K',
            imagePath: 'assets/products/Beauty/Face_Wash.png',
          ),
          const ProductItem(
            id: 'beauty_best_2',
            title: 'Plum Rose Water Toner',
            weight: '150 ml • Pouch',
            optionsCount: '1 option',
            currentPrice: 175,
            originalPrice: 210,
            discountPercent: 17,
            rating: 4.8,
            reviewCount: '2.1K',
            imagePath: 'assets/products/Beauty/Serium.png',
          ),
          const ProductItem(
            id: 'beauty_best_3',
            title: "L'Oréal Paris Hair Serum",
            weight: '100ml',
            optionsCount: '1 option',
            currentPrice: 189,
            originalPrice: 239,
            discountPercent: 21,
            rating: 4.8,
            reviewCount: '1.8K',
            imagePath: 'assets/products/Beauty/Hair_Oil.png',
          ),
        ]),
        const SizedBox(height: 12),
        _buildSeeAllButton(() => _onCategoryTap('Bestsellers')),

        const SizedBox(height: 22),

        // 6. Most-Loved Brands
        Container(
          margin: const EdgeInsets.symmetric(horizontal: 16),
          padding: const EdgeInsets.fromLTRB(14, 18, 14, 18),
          decoration: BoxDecoration(
            gradient: const LinearGradient(
              begin: Alignment.topCenter,
              end: Alignment.bottomCenter,
              colors: [Color(0xFFFBCFE8), Color(0xFFFDF2F8), Colors.white],
            ),
            borderRadius: BorderRadius.circular(18),
            border: Border.all(color: const Color(0xFFFCE7F3)),
          ),
          child: Column(
            children: [
              const Text(
                'Most-Loved Brands',
                style: TextStyle(
                  fontSize: 20,
                  fontWeight: FontWeight.w800,
                  color: Color(0xFF1F2937),
                  fontFamily: 'Georgia',
                ),
              ),
              const SizedBox(height: 4),
              const Text(
                'Millions of Happy Discoveries Start Here',
                style: TextStyle(fontSize: 11, color: Color(0xFF4B5563)),
              ),
              const SizedBox(height: 14),
              GridView.builder(
                shrinkWrap: true,
                physics: const NeverScrollableScrollPhysics(),
                itemCount: lovedBrands.length,
                gridDelegate: const SliverGridDelegateWithFixedCrossAxisCount(
                  crossAxisCount: 2,
                  crossAxisSpacing: 12,
                  mainAxisSpacing: 14,
                  childAspectRatio: 1.05,
                ),
                itemBuilder: (context, index) {
                  final brand = lovedBrands[index];
                  final bgColors = [
                    const Color(0xFFFDA4AF),
                    const Color(0xFFFEFCE8),
                    Colors.white,
                    const Color(0xFFFEF9C3),
                  ];
                  return GestureDetector(
                    onTap: () => _onCategoryTap(brand['name']!),
                    child: Column(
                      children: [
                        Expanded(
                          child: Container(
                            width: double.infinity,
                            decoration: BoxDecoration(
                              color: bgColors[index % bgColors.length],
                              borderRadius: BorderRadius.circular(12),
                            ),
                            clipBehavior: Clip.antiAlias,
                            child: Image.asset(
                              brand['img']!,
                              fit: index == 0 ? BoxFit.cover : BoxFit.contain,
                            ),
                          ),
                        ),
                        const SizedBox(height: 6),
                        Text(
                          brand['name']!,
                          style: const TextStyle(
                            fontSize: 13,
                            fontWeight: FontWeight.w600,
                            color: Color(0xFF111827),
                          ),
                        ),
                      ],
                    ),
                  );
                },
              ),
            ],
          ),
        ),

        const SizedBox(height: 22),

        // 7. Travel- Size Essentials
        _buildSectionHeader('Travel- Size Essentials'),
        const SizedBox(height: 12),
        _buildProductHorizontalList([
          const ProductItem(
            id: 'beauty_travel_1',
            title: "L'ORÉAL PARIS Mini Shampoo",
            weight: '90 ml',
            optionsCount: '1 option',
            currentPrice: 175,
            originalPrice: 210,
            discountPercent: 17,
            rating: 4.4,
            reviewCount: '1.2K',
            imagePath: 'assets/products/Beauty/Sampoo.png',
          ),
          const ProductItem(
            id: 'beauty_travel_2',
            title: 'MAMAEARTH Face Wash',
            weight: '100 ml',
            optionsCount: '2 options',
            currentPrice: 59,
            originalPrice: 160,
            discountPercent: 17,
            rating: 4.8,
            reviewCount: '3.5K',
            imagePath: 'assets/products/Beauty/Face_Wash.png',
          ),
          const ProductItem(
            id: 'beauty_travel_3',
            title: "L'Oréal Paris Hair Oil",
            weight: '100ml',
            optionsCount: '1 option',
            currentPrice: 189,
            originalPrice: 239,
            discountPercent: 17,
            rating: 4.4,
            reviewCount: '1.1K',
            imagePath: 'assets/products/Beauty/Hair_Oil.png',
          ),
        ]),
        const SizedBox(height: 12),
        _buildSeeAllButton(() => _onCategoryTap('Travel- Size Essentials')),

        const SizedBox(height: 24),
      ],
    );
  }

  Widget _buildStationeryTabContent() {
    final categories = [
      {
        'title': 'Notebooks\n& Diaries',
        'img': 'assets/products/Stationery/notebook.png',
      },
      {'title': 'Pens &\nWriting', 'img': 'assets/products/Stationery/Pen.png'},
      {
        'title': 'Art & Craft',
        'img': 'assets/products/Stationery/color_Pencil.png',
      },
    ];

    return Column(
      key: const ValueKey<String>('stationery_tab'),
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        // 1. Stationery Hero Banner
        GestureDetector(
          onTap: () => _onCategoryTap('Stationery'),
          child: Container(
            width: double.infinity,
            height: 180,
            decoration: const BoxDecoration(
              gradient: LinearGradient(
                begin: Alignment.topLeft,
                end: Alignment.bottomRight,
                colors: [
                  Color(0xFF4C1D95),
                  Color(0xFF6D28D9),
                  Color(0xFF7C3AED),
                ],
              ),
            ),
            child: Stack(
              fit: StackFit.expand,
              children: [
                Positioned(
                  right: 8,
                  bottom: 6,
                  top: 16,
                  width: 165,
                  child: Image.asset(
                    'assets/products/Stationery/notebook.png',
                    fit: BoxFit.contain,
                  ),
                ),
                Padding(
                  padding: const EdgeInsets.fromLTRB(18, 20, 16, 18),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    mainAxisAlignment: MainAxisAlignment.center,
                    children: [
                      const Text(
                        'Organize Your Desk',
                        style: TextStyle(
                          fontSize: 20,
                          fontWeight: FontWeight.w800,
                          color: Color(0xFFFDE047),
                          height: 1.15,
                        ),
                      ),
                      const SizedBox(height: 6),
                      const SizedBox(
                        width: 175,
                        child: Text(
                          'Get notebooks, pens, and art supplies designed to inspire.',
                          maxLines: 3,
                          overflow: TextOverflow.ellipsis,
                          style: TextStyle(
                            fontSize: 10.5,
                            color: Colors.white,
                            height: 1.35,
                          ),
                        ),
                      ),
                      const SizedBox(height: 14),
                      Container(
                        padding: const EdgeInsets.symmetric(
                          horizontal: 14,
                          vertical: 7,
                        ),
                        decoration: BoxDecoration(
                          color: Colors.white,
                          borderRadius: BorderRadius.circular(20),
                        ),
                        child: const Row(
                          mainAxisSize: MainAxisSize.min,
                          children: [
                            Text(
                              'Shop Now',
                              style: TextStyle(
                                fontSize: 10.5,
                                fontWeight: FontWeight.w700,
                                color: Color(0xFF1F2937),
                              ),
                            ),
                            SizedBox(width: 4),
                            Icon(
                              Icons.arrow_forward_rounded,
                              size: 12,
                              color: Color(0xFF1F2937),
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

        const SizedBox(height: 18),

        // 2. Nearby Stores
        _buildSectionHeader('Nearby Stores'),
        const SizedBox(height: 12),
        SizedBox(
          height: 160,
          child: ListView(
            scrollDirection: Axis.horizontal,
            padding: const EdgeInsets.symmetric(horizontal: 16),
            physics: const BouncingScrollPhysics(),
            children: [
              _buildCompactStoreCard(
                'The Paper & Ink Hub',
                '0.8 km',
                'assets/products/Stationery/Store1.png',
              ),
              const SizedBox(width: 10),
              _buildCompactStoreCard(
                'Art & Craft Corner',
                '1.2 km',
                'assets/products/Stationery/Store2.png',
              ),
              const SizedBox(width: 10),
              _buildCompactStoreCard(
                'The Office Store',
                '1.5 km',
                'assets/products/Stationery/Store3.png',
              ),
            ],
          ),
        ),
        const SizedBox(height: 12),
        _buildSeeAllButton(() => _onCategoryTap('Nearby Stores')),

        const SizedBox(height: 22),

        // 3. Shop by Category
        _buildSectionHeader('Shop by Category'),
        const SizedBox(height: 12),
        Padding(
          padding: const EdgeInsets.symmetric(horizontal: 16),
          child: Row(
            children: categories.map((cat) {
              return Expanded(
                child: Padding(
                  padding: EdgeInsets.only(
                    right: cat == categories.last ? 0 : 10,
                  ),
                  child: GestureDetector(
                    onTap: () =>
                        _onCategoryTap(cat['title']!.replaceAll('\n', ' ')),
                    child: Container(
                      height: 105,
                      decoration: BoxDecoration(
                        color: Colors.white,
                        borderRadius: BorderRadius.circular(12),
                        border: Border.all(color: const Color(0xFFB0B0B0)),
                      ),
                      clipBehavior: Clip.hardEdge,
                      child: Stack(
                        children: [
                          Positioned(
                            top: 34,
                            left: 30,
                            width: 74,
                            height: 70,
                            child: Image.asset(
                              cat['img']!,
                              fit: BoxFit.contain,
                            ),
                          ),
                          Padding(
                            padding: const EdgeInsets.fromLTRB(8, 8, 8, 0),
                            child: Text(
                              cat['title']!,
                              maxLines: 2,
                              overflow: TextOverflow.ellipsis,
                              style: const TextStyle(
                                fontSize: 11,
                                fontWeight: FontWeight.w600,
                                color: Color(0xFF1F2937),
                                height: 1.2,
                              ),
                            ),
                          ),
                        ],
                      ),
                    ),
                  ),
                ),
              );
            }).toList(),
          ),
        ),

        const SizedBox(height: 22),

        // 4. Stationery Essentials
        _buildSectionHeader('Stationery Essentials'),
        const SizedBox(height: 12),
        _buildProductHorizontalList([
          const ProductItem(
            id: 'stat_1',
            title: 'Classmate A4 Spiral Notebook',
            weight: '180 Pages • Single Line',
            optionsCount: '1 option',
            currentPrice: 108,
            originalPrice: 135,
            discountPercent: 17,
            rating: 4.8,
            reviewCount: '3.5K',
            imagePath: 'assets/products/Stationery/notebook.png',
          ),
          const ProductItem(
            id: 'stat_2',
            title: 'Camel Watercolor Set',
            weight: '12 Shades • With Brush',
            optionsCount: '1 option',
            currentPrice: 189,
            originalPrice: 210,
            discountPercent: 16,
            rating: 4.8,
            reviewCount: '2.5K',
            imagePath: 'assets/products/Stationery/water-color.png',
          ),
          const ProductItem(
            id: 'stat_3',
            title: 'Camlin Pencil Box',
            weight: '1 Box • With Scale',
            optionsCount: '1 option',
            currentPrice: 175,
            originalPrice: 210,
            discountPercent: 17,
            rating: 4.8,
            reviewCount: '1.5K',
            imagePath: 'assets/products/Stationery/Doms_Box.png',
          ),
        ]),

        const SizedBox(height: 22),

        // 5. Study & Desk Steals
        Container(
          margin: const EdgeInsets.symmetric(horizontal: 16),
          padding: const EdgeInsets.fromLTRB(12, 14, 12, 14),
          decoration: BoxDecoration(
            color: const Color(0xFF166534),
            borderRadius: BorderRadius.circular(16),
          ),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              const Text(
                'Study & Desk Steals',
                style: TextStyle(
                  fontSize: 15,
                  fontWeight: FontWeight.w800,
                  color: Colors.white,
                ),
              ),
              const SizedBox(height: 2),
              const Text(
                'Best prices on everyday essentials',
                style: TextStyle(fontSize: 11, color: Colors.white70),
              ),
              const SizedBox(height: 12),
              Row(
                children: [
                  Expanded(
                    child: _buildBeautyDealCard(
                      title: 'Apsara Pencil',
                      price: 220,
                      mrp: 280,
                      img: 'assets/products/Stationery/Pencil.png',
                    ),
                  ),
                  const SizedBox(width: 8),
                  Expanded(
                    child: _buildBeautyDealCard(
                      title: 'Fevicol',
                      price: 220,
                      mrp: 280,
                      img: 'assets/products/Stationery/Glue.png',
                    ),
                  ),
                  const SizedBox(width: 8),
                  Expanded(
                    child: _buildBeautyDealCard(
                      title: 'Stapler',
                      price: 220,
                      mrp: 280,
                      img: 'assets/products/Stationery/Staplier.png',
                    ),
                  ),
                ],
              ),
            ],
          ),
        ),

        const SizedBox(height: 22),

        // 6. Study & Desk Staples
        _buildSectionHeader('Study & Desk Staples'),
        const SizedBox(height: 12),
        _buildProductHorizontalList([
          const ProductItem(
            id: 'stat_staple_1',
            title: 'Faber-Castell Watercolor Set',
            weight: '12 Shades',
            optionsCount: '1 option',
            currentPrice: 209,
            originalPrice: 320,
            discountPercent: 15,
            rating: 4.8,
            reviewCount: '3.5K',
            imagePath: 'assets/products/Stationery/water-color.png',
          ),
          const ProductItem(
            id: 'stat_staple_2',
            title: 'Gala Clothes Clips',
            weight: 'Pack of 12',
            optionsCount: '1 option',
            currentPrice: 175,
            originalPrice: 210,
            discountPercent: 17,
            rating: 4.8,
            reviewCount: '2.5K',
            imagePath: 'assets/products/Stationery/Clothes_clips.png',
          ),
          const ProductItem(
            id: 'stat_staple_3',
            title: 'Doms Geometry Box',
            weight: 'Box Of 1',
            optionsCount: '1 option',
            currentPrice: 140,
            originalPrice: 160,
            discountPercent: 12,
            rating: 4.8,
            reviewCount: '1.5K',
            imagePath: 'assets/products/Stationery/Doms_Box.png',
          ),
        ]),

        const SizedBox(height: 24),
      ],
    );
  }

  Widget _buildEssentialsTabContent() {
    final categories = [
      {
        'title': 'Home\nCleaning',
        'img': 'assets/products/essentials/Toothpaste.png',
      },
      {
        'title': 'Laundry\nEssentials',
        'img': 'assets/products/essentials/Dove_Soap.png',
      },
      {
        'title': 'Paper\nProducts',
        'img': 'assets/products/essentials/storage_product.png',
      },
    ];

    return Column(
      key: const ValueKey<String>('essentials_tab'),
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        // 1. Essentials Hero Banner
        GestureDetector(
          onTap: () => _onCategoryTap('Essentials'),
          child: SizedBox(
            width: double.infinity,
            height: 180,
            child: Stack(
              fit: StackFit.expand,
              children: [
                Image.asset(
                  'assets/products/essentials/Banner.png',
                  fit: BoxFit.cover,
                ),
                Padding(
                  padding: const EdgeInsets.fromLTRB(18, 20, 16, 18),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    mainAxisAlignment: MainAxisAlignment.center,
                    children: [
                      const Text(
                        'Make Room for\nMore',
                        style: TextStyle(
                          fontSize: 21,
                          fontWeight: FontWeight.w800,
                          color: Color(0xFF1F2937),
                          height: 1.15,
                        ),
                      ),
                      const SizedBox(height: 6),
                      const SizedBox(
                        width: 175,
                        child: Text(
                          'Bring home the essentials you love with a little extra.',
                          maxLines: 3,
                          overflow: TextOverflow.ellipsis,
                          style: TextStyle(
                            fontSize: 10.5,
                            color: Color(0xFF374151),
                            height: 1.3,
                          ),
                        ),
                      ),
                      const SizedBox(height: 12),
                      Container(
                        padding: const EdgeInsets.symmetric(
                          horizontal: 14,
                          vertical: 7,
                        ),
                        decoration: BoxDecoration(
                          color: Colors.white,
                          borderRadius: BorderRadius.circular(20),
                        ),
                        child: const Row(
                          mainAxisSize: MainAxisSize.min,
                          children: [
                            Text(
                              'Shop the Home',
                              style: TextStyle(
                                fontSize: 10.5,
                                fontWeight: FontWeight.w700,
                                color: Color(0xFF1F2937),
                              ),
                            ),
                            SizedBox(width: 4),
                            Icon(
                              Icons.arrow_forward_rounded,
                              size: 12,
                              color: Color(0xFF1F2937),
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

        const SizedBox(height: 18),

        // 2. Nearby Stores
        _buildSectionHeader('Nearby Stores'),
        const SizedBox(height: 12),
        SizedBox(
          height: 160,
          child: ListView(
            scrollDirection: Axis.horizontal,
            padding: const EdgeInsets.symmetric(horizontal: 16),
            physics: const BouncingScrollPhysics(),
            children: [
              _buildCompactStoreCard(
                'Essentials Hub',
                '0.8 km',
                'assets/products/essentials/Stote1.png',
              ),
              const SizedBox(width: 10),
              _buildCompactStoreCard(
                'Care Corner',
                '1.2 km',
                'assets/products/essentials/Store2.png',
              ),
              const SizedBox(width: 10),
              _buildCompactStoreCard(
                'Home Care',
                '1.5 km',
                'assets/products/essentials/Store3.jpg',
              ),
            ],
          ),
        ),
        const SizedBox(height: 12),
        _buildSeeAllButton(() => _onCategoryTap('Nearby Stores')),

        const SizedBox(height: 22),

        // 3. Shop by Category
        _buildSectionHeader('Shop by Category'),
        const SizedBox(height: 12),
        Padding(
          padding: const EdgeInsets.symmetric(horizontal: 16),
          child: Row(
            children: categories.map((cat) {
              return Expanded(
                child: Padding(
                  padding: EdgeInsets.only(
                    right: cat == categories.last ? 0 : 10,
                  ),
                  child: GestureDetector(
                    onTap: () =>
                        _onCategoryTap(cat['title']!.replaceAll('\n', ' ')),
                    child: Container(
                      height: 105,
                      decoration: BoxDecoration(
                        color: Colors.white,
                        borderRadius: BorderRadius.circular(12),
                        border: Border.all(color: const Color(0xFFB0B0B0)),
                      ),
                      clipBehavior: Clip.hardEdge,
                      child: Stack(
                        children: [
                          Positioned(
                            top: 34,
                            left: 30,
                            width: 74,
                            height: 70,
                            child: Image.asset(
                              cat['img']!,
                              fit: BoxFit.contain,
                            ),
                          ),
                          Padding(
                            padding: const EdgeInsets.fromLTRB(8, 8, 8, 0),
                            child: Text(
                              cat['title']!,
                              maxLines: 2,
                              overflow: TextOverflow.ellipsis,
                              style: const TextStyle(
                                fontSize: 11,
                                fontWeight: FontWeight.w600,
                                color: Color(0xFF1F2937),
                                height: 1.2,
                              ),
                            ),
                          ),
                        ],
                      ),
                    ),
                  ),
                ),
              );
            }).toList(),
          ),
        ),

        const SizedBox(height: 22),

        // 4. Daily Essentials
        _buildSectionHeader('Daily Essentials'),
        const SizedBox(height: 12),
        _buildProductHorizontalList([
          const ProductItem(
            id: 'ess_1',
            title: 'Colgate Strong Teeth toothpaste',
            weight: '200 g',
            optionsCount: '2 options',
            currentPrice: 108,
            originalPrice: 135,
            discountPercent: 17,
            rating: 4.8,
            reviewCount: '3.5K',
            imagePath: 'assets/products/essentials/Toothpaste.png',
          ),
          const ProductItem(
            id: 'ess_2',
            title: 'Dove Cream beauty bar',
            weight: '2 x 200 g',
            optionsCount: '1 option',
            currentPrice: 175,
            originalPrice: 210,
            discountPercent: 17,
            rating: 4.8,
            reviewCount: '2.5K',
            imagePath: 'assets/products/essentials/Dove_Soap.png',
          ),
          const ProductItem(
            id: 'ess_3',
            title: 'Clinic Plus Strong & Long shampoo',
            weight: '340 ml',
            optionsCount: '1 option',
            currentPrice: 189,
            originalPrice: 210,
            discountPercent: 16,
            rating: 4.8,
            reviewCount: '1.8K',
            imagePath:
                'assets/products/essentials/Strong & Long shampoo product photo.png',
          ),
        ]),

        const SizedBox(height: 22),

        // 5. Deals of the Day (Purple)
        Container(
          margin: const EdgeInsets.symmetric(horizontal: 16),
          padding: const EdgeInsets.fromLTRB(12, 14, 12, 14),
          decoration: BoxDecoration(
            color: const Color(0xFFEDE9FE),
            borderRadius: BorderRadius.circular(16),
            border: Border.all(color: const Color(0xFFDDD6FE)),
          ),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Row(
                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                children: [
                  Container(
                    padding: const EdgeInsets.symmetric(
                      horizontal: 10,
                      vertical: 5,
                    ),
                    decoration: BoxDecoration(
                      color: const Color(0xFF6D28D9),
                      borderRadius: BorderRadius.circular(20),
                    ),
                    child: const Row(
                      mainAxisSize: MainAxisSize.min,
                      children: [
                        Icon(
                          Icons.local_offer_rounded,
                          color: Colors.white,
                          size: 13,
                        ),
                        SizedBox(width: 5),
                        Text(
                          'Deals of the Day',
                          style: TextStyle(
                            color: Colors.white,
                            fontSize: 12,
                            fontWeight: FontWeight.w700,
                          ),
                        ),
                      ],
                    ),
                  ),
                  Row(
                    children: [
                      const Text(
                        'Ends in ',
                        style: TextStyle(
                          fontSize: 11,
                          fontWeight: FontWeight.w500,
                          color: Color(0xFF4B5563),
                        ),
                      ),
                      _buildTimerBox('07'),
                      const Text(
                        ' : ',
                        style: TextStyle(
                          fontWeight: FontWeight.w700,
                          fontSize: 11,
                        ),
                      ),
                      _buildTimerBox('45'),
                      const Text(
                        ' : ',
                        style: TextStyle(
                          fontWeight: FontWeight.w700,
                          fontSize: 11,
                        ),
                      ),
                      _buildTimerBox('21'),
                    ],
                  ),
                ],
              ),
              const SizedBox(height: 6),
              const Text(
                'Lowest price guarantee',
                style: TextStyle(fontSize: 11, color: Color(0xFF6B7280)),
              ),
              const SizedBox(height: 12),
              Row(
                children: [
                  Expanded(
                    child: _buildBeautyDealCard(
                      title: 'Exo Dishwash',
                      price: 220,
                      mrp: 280,
                      img: 'assets/products/essentials/Toothpaste.png',
                    ),
                  ),
                  const SizedBox(width: 8),
                  Expanded(
                    child: _buildBeautyDealCard(
                      title: 'Harpic Cleaner',
                      price: 220,
                      mrp: 280,
                      img: 'assets/products/essentials/Dove_Soap.png',
                    ),
                  ),
                  const SizedBox(width: 8),
                  Expanded(
                    child: _buildBeautyDealCard(
                      title: 'Surf excel',
                      price: 220,
                      mrp: 280,
                      img: 'assets/products/essentials/storage_product.png',
                    ),
                  ),
                ],
              ),
            ],
          ),
        ),

        const SizedBox(height: 22),

        // 6. Household Essentials
        _buildSectionHeader('Household Essentials'),
        const SizedBox(height: 12),
        _buildProductHorizontalList([
          const ProductItem(
            id: 'ess_house_1',
            title: 'Milton Fresh Storage containers',
            weight: 'Set of 3',
            optionsCount: '2 options',
            currentPrice: 108,
            originalPrice: 135,
            discountPercent: 17,
            rating: 4.8,
            reviewCount: '3.5K',
            imagePath: 'assets/products/essentials/storage_product.png',
          ),
          const ProductItem(
            id: 'ess_house_2',
            title: 'Duracell Alkaline AA batteries',
            weight: 'Pack of 2',
            optionsCount: '1 option',
            currentPrice: 99,
            originalPrice: 210,
            discountPercent: 17,
            rating: 4.8,
            reviewCount: '2.5K',
            imagePath: 'assets/products/essentials/batteries.png',
          ),
          const ProductItem(
            id: 'ess_house_3',
            title: 'Philips LED light',
            weight: '200 g',
            optionsCount: '1 option',
            currentPrice: 189,
            originalPrice: 210,
            discountPercent: 16,
            rating: 4.8,
            reviewCount: '1.8K',
            imagePath:
                'assets/products/essentials/LED light bulb product photo.png',
          ),
        ]),

        const SizedBox(height: 24),

        // 7. Footer
        const Padding(
          padding: EdgeInsets.symmetric(horizontal: 16),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(
                'A little care, for every day.',
                style: TextStyle(
                  fontSize: 20,
                  fontWeight: FontWeight.w800,
                  color: Color(0xFF6B7280),
                ),
              ),
              SizedBox(height: 4),
              Text(
                'Only non-food essentials. Always FillCarts.',
                style: TextStyle(fontSize: 11, color: Color(0xFF9CA3AF)),
              ),
            ],
          ),
        ),

        const SizedBox(height: 24),
      ],
    );
  }

  Widget _buildTimerBox(String value) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 5, vertical: 2),
      decoration: BoxDecoration(
        color: const Color(0xFF1F2937),
        borderRadius: BorderRadius.circular(4),
      ),
      child: Text(
        value,
        style: const TextStyle(
          color: Colors.white,
          fontSize: 10,
          fontWeight: FontWeight.w700,
        ),
      ),
    );
  }

  Widget _buildBeautyDealCard({
    required String title,
    required double price,
    required double mrp,
    required String img,
  }) {
    return Container(
      padding: const EdgeInsets.all(8),
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(12),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Container(
            padding: const EdgeInsets.symmetric(horizontal: 5, vertical: 2),
            decoration: BoxDecoration(
              color: const Color(0xFFDCFCE7),
              borderRadius: BorderRadius.circular(4),
            ),
            child: const Text(
              '20% off',
              style: TextStyle(
                color: Color(0xFF15803D),
                fontSize: 9,
                fontWeight: FontWeight.w700,
              ),
            ),
          ),
          const SizedBox(height: 6),
          Center(child: Image.asset(img, height: 60, fit: BoxFit.contain)),
          const SizedBox(height: 6),
          Text(
            title,
            maxLines: 1,
            overflow: TextOverflow.ellipsis,
            style: const TextStyle(
              fontSize: 11,
              fontWeight: FontWeight.w600,
              color: Color(0xFF1F2937),
            ),
          ),
          const SizedBox(height: 6),
          Row(
            children: [
              Container(
                padding: const EdgeInsets.symmetric(horizontal: 5, vertical: 2),
                decoration: BoxDecoration(
                  color: const Color(0xFFFDE047),
                  borderRadius: BorderRadius.circular(5),
                ),
                child: Text(
                  '₹${price.toInt()}',
                  style: const TextStyle(
                    fontSize: 10,
                    fontWeight: FontWeight.w800,
                    color: Color(0xFF111827),
                  ),
                ),
              ),
              const SizedBox(width: 3),
              Flexible(
                child: Text(
                  '₹${mrp.toInt()}',
                  overflow: TextOverflow.ellipsis,
                  style: const TextStyle(
                    fontSize: 8.5,
                    color: Color(0xFF9CA3AF),
                    decoration: TextDecoration.lineThrough,
                  ),
                ),
              ),
              const SizedBox(width: 2),
              Container(
                width: 20,
                height: 20,
                decoration: BoxDecoration(
                  color: const Color(0xFFFDE047),
                  borderRadius: BorderRadius.circular(5),
                ),
                child: const Icon(
                  Icons.add,
                  size: 14,
                  color: Color(0xFF111827),
                ),
              ),
            ],
          ),
        ],
      ),
    );
  }
}

class _CategoryItem {
  final String name;
  final String? primaryImage;
  final String? secondaryImage;
  final VoidCallback onTap;

  const _CategoryItem({
    required this.name,
    this.primaryImage,
    this.secondaryImage,
    required this.onTap,
  });
}
