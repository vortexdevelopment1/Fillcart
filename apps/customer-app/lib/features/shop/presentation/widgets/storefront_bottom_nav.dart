import 'package:fillcart_customer/features/categories/presentation/screens/categories_screen.dart';
import 'package:fillcart_customer/features/home/presentation/screens/customer_home_screen.dart';
import 'package:fillcart_customer/features/orders/presentation/screens/orders_screen.dart';
import 'package:fillcart_customer/features/search/presentation/screens/search_screen.dart';
import 'package:flutter/material.dart';
import 'package:flutter_svg/flutter_svg.dart';

/// Authoritative bottom navigation bar for storefront screens matching Figma designs.
class StorefrontBottomNav extends StatelessWidget {
  final int currentIndex;
  final ValueChanged<int>? onTabSelected;

  const StorefrontBottomNav({
    super.key,
    required this.currentIndex,
    this.onTabSelected,
  });

  void _handleTap(BuildContext context, int index) {
    if (index == currentIndex) return;

    if (onTabSelected != null) {
      onTabSelected!(index);
      return;
    }

    Widget targetScreen;
    switch (index) {
      case 0:
        targetScreen = const CustomerHomeScreen();
        break;
      case 1:
        targetScreen = const CategoriesScreen();
        break;
      case 2:
        targetScreen = const SearchScreen();
        break;
      case 3:
      default:
        targetScreen = const OrdersScreen();
        break;
    }

    Navigator.of(context).pushReplacement(
      PageRouteBuilder<void>(
        pageBuilder: (context, _, _) => targetScreen,
        transitionDuration: Duration.zero,
        reverseTransitionDuration: Duration.zero,
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    return Container(
      height: 64,
      decoration: BoxDecoration(
        color: const Color(0xFFFFF4D8),
        borderRadius: const BorderRadius.vertical(top: Radius.circular(24)),
        boxShadow: [
          BoxShadow(
            color: Colors.black.withValues(alpha: 0.04),
            blurRadius: 10,
            offset: const Offset(0, -2),
          ),
        ],
      ),
      child: Row(
        mainAxisAlignment: MainAxisAlignment.spaceAround,
        children: [
          _buildItem(
            context: context,
            index: 0,
            label: 'Home',
            svgPath: 'assets/bottomnavigation/home.svg',
            filledSvgPath: 'assets/bottomnavigation/home_fillded.svg',
          ),
          _buildItem(
            context: context,
            index: 1,
            label: 'Categories',
            svgPath: 'assets/bottomnavigation/Categories.svg',
            filledSvgPath: 'assets/bottomnavigation/Categories_fillded.svg',
          ),
          _buildItem(
            context: context,
            index: 2,
            label: 'Search',
            svgPath: 'assets/bottomnavigation/Search.svg',
            filledSvgPath: 'assets/bottomnavigation/Search_fillded.svg',
          ),
          _buildItem(
            context: context,
            index: 3,
            label: 'Order',
            svgPath: 'assets/bottomnavigation/Order.svg',
            filledSvgPath: 'assets/bottomnavigation/Order_fillded.svg',
          ),
        ],
      ),
    );
  }

  Widget _buildItem({
    required BuildContext context,
    required int index,
    required String label,
    required String svgPath,
    required String filledSvgPath,
  }) {
    final isSelected = currentIndex == index;

    if (isSelected) {
      return GestureDetector(
        onTap: () => _handleTap(context, index),
        behavior: HitTestBehavior.opaque,
        child: Container(
          padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 8),
          decoration: BoxDecoration(
            color: Colors.white,
            borderRadius: BorderRadius.circular(20),
            boxShadow: [
              BoxShadow(
                color: Colors.black.withValues(alpha: 0.04),
                blurRadius: 4,
                offset: const Offset(0, 1),
              ),
            ],
          ),
          child: Row(
            mainAxisSize: MainAxisSize.min,
            children: [
              SvgPicture.asset(
                filledSvgPath,
                width: 18,
                height: 18,
              ),
              const SizedBox(width: 6),
              Text(
                label,
                style: const TextStyle(
                  fontSize: 12.5,
                  fontWeight: FontWeight.w700,
                  color: Color(0xFF1F1F1F),
                ),
              ),
            ],
          ),
        ),
      );
    }

    return GestureDetector(
      onTap: () => _handleTap(context, index),
      behavior: HitTestBehavior.opaque,
      child: Container(
        padding: const EdgeInsets.all(10),
        child: SvgPicture.asset(
          svgPath,
          width: 21,
          height: 21,
        ),
      ),
    );
  }
}
