import 'package:fillcart_customer/features/location/presentation/screens/confirm_location_screen.dart';
import 'package:fillcart_customer/features/profile/presentation/screens/account_screen.dart';
import 'package:fillcart_customer/features/search/presentation/screens/search_screen.dart';
import 'package:fillcart_customer/features/shop/presentation/screens/category_listing_screen.dart';
import 'package:fillcart_customer/features/shop/presentation/screens/store_details_screen.dart';
import 'package:fillcart_customer/features/shop/presentation/widgets/storefront_bottom_nav.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_svg/flutter_svg.dart';

/// Categories Screen pixel-accurately matching the Figma reference.
class CategoriesScreen extends StatelessWidget {
  const CategoriesScreen({super.key});

  void _onCategoryTap(BuildContext context, String categoryTitle) {
    Navigator.of(context).push(
      MaterialPageRoute<void>(
        builder: (_) => CategoryListingScreen(categoryTitle: categoryTitle),
      ),
    );
  }

  void _onStoreTap(BuildContext context, String storeName) {
    Navigator.of(context).push(
      MaterialPageRoute<void>(
        builder: (_) => StoreDetailsScreen(storeName: storeName),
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
              child: SingleChildScrollView(
                physics: const BouncingScrollPhysics(),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    _buildTopHeader(context),
                    const SizedBox(height: 12),

                    // Shop by Stores Section
                    _buildShopByStores(context),
                    const SizedBox(height: 16),

                    // 1. Grocery
                    _buildCategorySection(
                      context,
                      title: 'Grocery',
                      items: [
                        _CategoryItem(
                          name: 'Atta, Dal &\nRice',
                          primaryImage: 'assets/products/Atta&Dal.png',
                          onTap: () => _onCategoryTap(context, 'Atta, Dal & Rice'),
                        ),
                        _CategoryItem(
                          name: 'Oil, Ghee\n& Masala',
                          primaryImage: 'assets/products/Oil&Ghee.png',
                          onTap: () => _onCategoryTap(context, 'Oil, Ghee & Masala'),
                        ),
                        _CategoryItem(
                          name: 'Dry Fruits &\nBreakfast',
                          primaryImage: 'assets/products/DryFruits&Breakfast.png',
                          secondaryImage: 'assets/products/DryFruits&Breakfast1.png',
                          onTap: () => _onCategoryTap(context, 'Dry Fruits & Breakfast'),
                        ),
                      ],
                    ),

                    // 2. Fresh
                    _buildCategorySection(
                      context,
                      title: 'Fresh',
                      items: [
                        _CategoryItem(
                          name: 'Fruits &\nVeggies',
                          primaryImage: 'assets/products/Fruits_Veggies.png',
                          secondaryImage: 'assets/products/Fruits_Veggies1.png',
                          onTap: () => _onCategoryTap(context, 'Fruits & Veggies'),
                        ),
                        _CategoryItem(
                          name: 'Dairy',
                          primaryImage: 'assets/products/Dairy.png',
                          onTap: () => _onCategoryTap(context, 'Dairy'),
                        ),
                        _CategoryItem(
                          name: 'Egg, Meat &\nFish',
                          primaryImage: 'assets/products/Non_veg.png',
                          onTap: () => _onCategoryTap(context, 'Egg, Meat & Fish'),
                        ),
                      ],
                    ),

                    // 3. Snacks & Beverages
                    _buildCategorySection(
                      context,
                      title: 'Snacks & Beverages',
                      items: [
                        _CategoryItem(
                          name: 'Hot & Cold\nBeverages',
                          primaryImage: 'assets/products/Hot&Cold_Beverage.png',
                          onTap: () => _onCategoryTap(context, 'Hot & Cold Beverages'),
                        ),
                        _CategoryItem(
                          name: 'Namkeen &\nChips',
                          primaryImage: 'assets/products/Namkeen&Chips.png',
                          onTap: () => _onCategoryTap(context, 'Namkeen & Chips'),
                        ),
                        _CategoryItem(
                          name: 'Biscuits,\nCookies',
                          primaryImage: 'assets/products/Biscuits_cookies.png',
                          secondaryImage: 'assets/products/Biscuits_cookies1.png',
                          onTap: () => _onCategoryTap(context, 'Biscuits, Cookies'),
                        ),
                        _CategoryItem(
                          name: 'Sweets &\nChocolates',
                          primaryImage: 'assets/products/Sweets&Choclates.png',
                          onTap: () => _onCategoryTap(context, 'Sweets & Chocolates'),
                        ),
                        _CategoryItem(
                          name: 'Instant &\nFrozen Food',
                          primaryImage: 'assets/products/Instant_Frozen_Foods.png',
                          onTap: () => _onCategoryTap(context, 'Instant & Frozen Food'),
                        ),
                        _CategoryItem(
                          name: 'Sauces &\nSpreads',
                          primaryImage: 'assets/products/Sauses&Spreads.png',
                          onTap: () => _onCategoryTap(context, 'Sauces & Spreads'),
                        ),
                      ],
                    ),

                    // 4. Beauty & Care
                    _buildCategorySection(
                      context,
                      title: 'Beauty & Care',
                      items: [
                        _CategoryItem(
                          name: 'Bath, Body\n& Oral Care',
                          primaryImage: 'assets/products/Bath&Oral_Essentails.png',
                          onTap: () => _onCategoryTap(context, 'Beauty & Care'),
                        ),
                        _CategoryItem(
                          name: 'Hair',
                          primaryImage: 'assets/products/Hair.png',
                          onTap: () => _onCategoryTap(context, 'Hair'),
                        ),
                        _CategoryItem(
                          name: 'Skin & Face',
                          primaryImage: 'assets/products/Skin_Care.png',
                          onTap: () => _onCategoryTap(context, 'Skin & Face'),
                        ),
                        _CategoryItem(
                          name: "Men's\nGrooming",
                          primaryImage: "assets/products/Men's_Grooming.png",
                          onTap: () => _onCategoryTap(context, "Men's Grooming"),
                        ),
                        _CategoryItem(
                          name: 'Sexual\nWellness',
                          primaryImage: 'assets/products/Sexual_Wellness.png',
                          onTap: () => _onCategoryTap(context, 'Sexual Wellness'),
                        ),
                        _CategoryItem(
                          name: 'Baby Care',
                          primaryImage: 'assets/products/Baby_care.png',
                          onTap: () => _onCategoryTap(context, 'Baby Care'),
                        ),
                      ],
                    ),

                    // 5. Stationery
                    _buildCategorySection(
                      context,
                      title: 'Stationery',
                      items: [
                        _CategoryItem(
                          name: 'Notebooks',
                          primaryImage: 'assets/products/Notebooks.png',
                          onTap: () => _onCategoryTap(context, 'Notebooks'),
                        ),
                        _CategoryItem(
                          name: 'Pen, Pencils\n& More',
                          primaryImage: 'assets/products/Pencils&Pens.png',
                          onTap: () => _onCategoryTap(context, 'Pen, Pencils & More'),
                        ),
                        _CategoryItem(
                          name: 'Files &\nFolder',
                          primaryImage: 'assets/products/Files&Folder.png',
                          onTap: () => _onCategoryTap(context, 'Files & Folder'),
                        ),
                      ],
                    ),

                    // 6. Essentials
                    _buildCategorySection(
                      context,
                      title: 'Essentials',
                      items: [
                        _CategoryItem(
                          name: 'Home\nCleaning',
                          primaryImage: 'assets/products/home_cleaning.png',
                          onTap: () => _onCategoryTap(context, 'Home Cleaning'),
                        ),
                        _CategoryItem(
                          name: 'Laundry\nEssentials',
                          primaryImage: 'assets/products/Laundary&Essentials.png',
                          onTap: () => _onCategoryTap(context, 'Laundry Essentials'),
                        ),
                        _CategoryItem(
                          name: 'Paper\nProducts',
                          primaryImage: 'assets/products/Paper_Product.png',
                          onTap: () => _onCategoryTap(context, 'Paper Products'),
                        ),
                      ],
                    ),

                    // 7. Electronics
                    _buildCategorySection(
                      context,
                      title: 'Electronics',
                      items: [
                        _CategoryItem(
                          name: 'Home\nElectronics',
                          primaryImage: 'assets/products/Electronics_Appliances.png',
                          onTap: () => _onCategoryTap(context, 'Home Electronics'),
                        ),
                        _CategoryItem(
                          name: 'Mobile &\nAccessories',
                          primaryImage: 'assets/products/Mobile_Acceciories.png',
                          onTap: () => _onCategoryTap(context, 'Mobile & Accessories'),
                        ),
                        _CategoryItem(
                          name: 'Computer &\nTech',
                          primaryImage: 'assets/products/Computer_tech.png',
                          onTap: () => _onCategoryTap(context, 'Computer & Tech'),
                        ),
                      ],
                    ),

                    const SizedBox(height: 30),
                  ],
                ),
              ),
            ),
            const Positioned(
              left: 0,
              right: 0,
              bottom: 0,
              child: StorefrontBottomNav(currentIndex: 1),
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildTopHeader(BuildContext context) {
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
        child: Column(
          children: [
            Padding(
              padding: const EdgeInsets.only(left: 16, right: 16, top: 8, bottom: 10),
              child: Row(
                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                children: [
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
                          children: const [
                            Text(
                              'Home',
                              style: TextStyle(
                                fontSize: 10.5,
                                fontWeight: FontWeight.w500,
                                color: Color(0xFF5A4900),
                              ),
                            ),
                            Text(
                              'Bengali, Indore',
                              style: TextStyle(
                                fontSize: 13.5,
                                fontWeight: FontWeight.w800,
                                color: Color(0xFF1E1E1E),
                              ),
                            ),
                          ],
                        ),
                      ],
                    ),
                  ),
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
                            color: Colors.white.withValues(alpha: 0.7),
                            borderRadius: BorderRadius.circular(12),
                          ),
                          alignment: Alignment.center,
                          child: SvgPicture.asset(
                            'assets/svg/Heart.svg',
                            width: 18,
                            height: 18,
                          ),
                        ),
                      ),
                      const SizedBox(width: 10),
                      GestureDetector(
                        onTap: () {
                          Navigator.of(context).push(
                            MaterialPageRoute<void>(builder: (_) => const AccountScreen()),
                          );
                        },
                        child: Container(
                          width: 36,
                          height: 36,
                          decoration: BoxDecoration(
                            shape: BoxShape.circle,
                            border: Border.all(color: Colors.white, width: 1.5),
                          ),
                          clipBehavior: Clip.antiAlias,
                          child: Image.asset(
                            'assets/images/Avtar.png',
                            fit: BoxFit.cover,
                            errorBuilder: (_, _, _) => const Icon(
                              Icons.person,
                              color: Color(0xFF3B82F6),
                              size: 22,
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
                onTap: () {
                  Navigator.of(context).push(
                    MaterialPageRoute<void>(builder: (_) => const SearchScreen()),
                  );
                },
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
                        width: 18,
                        height: 18,
                      ),
                      const SizedBox(width: 10),
                      const Expanded(
                        child: Text(
                          'Search stores, groceries, etc.',
                          style: TextStyle(
                            color: Color(0xFF9E9E9E),
                            fontSize: 12.5,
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
                      SvgPicture.asset(
                        'assets/svg/camera.svg',
                        width: 19,
                        height: 19,
                      ),
                      const SizedBox(width: 10),
                      SvgPicture.asset(
                        'assets/svg/mic.svg',
                        width: 18,
                        height: 18,
                      ),
                    ],
                  ),
                ),
              ),
            ),
            const SizedBox(height: 10),
          ],
        ),
      ),
    );
  }

  Widget _buildShopByStores(BuildContext context) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        const Padding(
          padding: EdgeInsets.symmetric(horizontal: 16),
          child: Text(
            'Shop by Stores',
            style: TextStyle(
              fontSize: 15.5,
              fontWeight: FontWeight.w800,
              color: Color(0xFF1E1E1E),
            ),
          ),
        ),
        const SizedBox(height: 10),
        SizedBox(
          height: 168,
          child: ListView(
            scrollDirection: Axis.horizontal,
            padding: const EdgeInsets.symmetric(horizontal: 16),
            physics: const BouncingScrollPhysics(),
            children: [
              _buildStoreCard(
                context,
                name: 'Organic Vegetable store',
                distance: '1.8 km',
                imagePath: 'assets/images/Nearby_store1.png',
              ),
              const SizedBox(width: 12),
              _buildStoreCard(
                context,
                name: 'Grocery Hub 89',
                distance: '1.5 km',
                imagePath: 'assets/images/Nearby_store2.png',
              ),
              const SizedBox(width: 12),
              _buildStoreCard(
                context,
                name: 'City Pharmacy',
                distance: '2.0 km',
                imagePath: 'assets/images/Nearby_store3.png',
              ),
            ],
          ),
        ),
        const SizedBox(height: 10),
        Padding(
          padding: const EdgeInsets.symmetric(horizontal: 16),
          child: GestureDetector(
            onTap: () => _onCategoryTap(context, 'All Stores'),
            child: Container(
              height: 36,
              decoration: BoxDecoration(
                color: Colors.white,
                borderRadius: BorderRadius.circular(12),
                border: Border.all(color: const Color(0xFFF1EEE6)),
              ),
              alignment: Alignment.center,
              child: const Text(
                'See all >',
                style: TextStyle(
                  fontSize: 12.5,
                  fontWeight: FontWeight.w600,
                  color: Color(0xFFF5B014),
                ),
              ),
            ),
          ),
        ),
      ],
    );
  }

  Widget _buildStoreCard(
    BuildContext context, {
    required String name,
    required String distance,
    required String imagePath,
  }) {
    return GestureDetector(
      onTap: () => _onStoreTap(context, name),
      child: Container(
        width: 145,
        padding: const EdgeInsets.all(8),
        decoration: BoxDecoration(
          color: Colors.white,
          borderRadius: BorderRadius.circular(14),
          border: Border.all(color: const Color(0xFFF0EFEA)),
          boxShadow: [
            BoxShadow(
              color: Colors.black.withValues(alpha: 0.02),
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
                  child: Image.asset(
                    imagePath,
                    height: 82,
                    width: double.infinity,
                    fit: BoxFit.cover,
                    errorBuilder: (_, _, _) => Container(
                      height: 82,
                      color: const Color(0xFFE5E7EB),
                      child: const Icon(Icons.store, size: 28),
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
            const Text(
              '10-15 min • Bengali Medical & Care',
              style: TextStyle(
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

  Widget _buildCategorySection(
    BuildContext context, {
    required String title,
    required List<_CategoryItem> items,
  }) {
    return Padding(
      padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 8),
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
          child: Padding(
            padding: const EdgeInsets.fromLTRB(9, 8, 6, 4),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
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
                const SizedBox(height: 4),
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
                                errorBuilder: (_, _, _) => const SizedBox.shrink(),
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
