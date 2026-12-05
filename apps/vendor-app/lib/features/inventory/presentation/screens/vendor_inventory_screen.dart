import 'package:fillcart_vendor/core/network/vendor_api_service.dart';
import 'package:flutter/material.dart';
import 'package:flutter_svg/flutter_svg.dart';
import 'package:fillcart_vendor/core/constants/app_assets.dart';
import '../../models/inventory_metrics.dart';
import '../../models/inventory_product.dart';
import 'package:fillcart_vendor/features/navigation/presentation/screens/main_vendor_screen.dart';
import '../widgets/inventory_overview_card.dart';
import '../widgets/inventory_options_menu.dart';
import '../widgets/product_item_card.dart';
import '../widgets/quick_action_card.dart';
import '../widgets/segmented_tab_switch.dart';
import '../widgets/stock_availability_card.dart';
import '../widgets/add_product_bottom_sheet.dart';
import 'bulk_update_stock_screen.dart';
import 'inventory_product_selection_screen.dart';
import 'product_details_screen.dart';
import 'stock_alert_settings_screen.dart';
import 'stock_history_screen.dart';
import 'update_stock_screen.dart';

enum ProductFilter {
  all('All (324)'),
  inStock('In Stock (286)'),
  lowStock('Low Stock (24)');

  final String label;
  const ProductFilter(this.label);
}

/// The primary Products & Inventory screen for the Vendor App (Images 1 & 2).
///
/// Houses the dual-segmented toggle between:
/// 1. Products List (Image 1)
/// 2. Inventory Overview Dashboard (Image 2)
class VendorInventoryScreen extends StatefulWidget {
  final int initialTabIndex;
  final VoidCallback? onBackToHome;

  const VendorInventoryScreen({
    super.key,
    this.initialTabIndex = 0,
    this.onBackToHome,
  });

  @override
  State<VendorInventoryScreen> createState() => _VendorInventoryScreenState();
}

class _VendorInventoryScreenState extends State<VendorInventoryScreen> {
  late int _selectedTabIndex;
  ProductFilter _activeFilter = ProductFilter.all;
  final TextEditingController _searchController = TextEditingController();

  InventoryMetrics _metrics = const InventoryMetrics();
  List<InventoryProduct> _products = InventoryProduct.demoProducts;

  @override
  void initState() {
    super.initState();
    _selectedTabIndex = widget.initialTabIndex;
    _searchController.addListener(() => setState(() {}));
    _loadInventory();
  }

  Future<void> _loadInventory() async {
    try {
      final results = await Future.wait([
        VendorApiService.instance.getInventoryMetrics(),
        VendorApiService.instance.listProducts(limit: 50),
      ]);
      if (!mounted) return;
      final metricsJson = results[0];
      final productsJson = results[1];
      final rawProducts = productsJson['products'] as List<dynamic>? ?? const [];
      setState(() {
        _metrics = InventoryMetrics.fromJson(metricsJson);
        if (rawProducts.isNotEmpty) {
          _products = rawProducts
              .whereType<Map<String, dynamic>>()
              .map(InventoryProduct.fromJson)
              .toList();
        }
      });
    } catch (_) {
      // Keep demo fallback when offline or unauthenticated
    }
  }

  @override
  void dispose() {
    _searchController.dispose();
    super.dispose();
  }

  List<InventoryProduct> get _filteredProducts {
    final query = _searchController.text.trim().toLowerCase();
    return _products.where((product) {
      // Filter by chip
      if (_activeFilter == ProductFilter.inStock &&
          (product.isOutOfStock || product.isLowStock)) {
        return false;
      }
      if (_activeFilter == ProductFilter.lowStock && !product.isLowStock) {
        return false;
      }

      // Filter by search query
      if (query.isNotEmpty) {
        final matchesName = product.name.toLowerCase().contains(query);
        final matchesCat = product.category.toLowerCase().contains(query);
        final matchesSku = product.sku.toLowerCase().contains(query);
        if (!matchesName && !matchesCat && !matchesSku) {
          return false;
        }
      }

      return true;
    }).toList();
  }

  void _navigateToUpdateStock(InventoryProduct product) {
    Navigator.of(context).push(
      MaterialPageRoute<void>(
        builder: (_) => UpdateStockScreen(product: product),
      ),
    );
  }

  void _navigateToStockHistory(InventoryProduct product) {
    Navigator.of(context).push(
      MaterialPageRoute<void>(
        builder: (_) => StockHistoryScreen(product: product),
      ),
    );
  }

  void _navigateToAlertSettings(InventoryProduct product) {
    Navigator.of(context).push(
      MaterialPageRoute<void>(
        builder: (_) => StockAlertSettingsScreen(product: product),
      ),
    );
  }

  void _onQuickActionUpdateStock() {
    Navigator.of(context).push(
      MaterialPageRoute<void>(
        builder: (_) => InventoryProductSelectionScreen(
          title: 'Update Stock',
          onProductSelected: (product) {
            Navigator.of(context).pushReplacement(
              MaterialPageRoute<void>(
                builder: (_) => UpdateStockScreen(product: product),
              ),
            );
          },
        ),
      ),
    );
  }

  void _onQuickActionStockHistory() {
    Navigator.of(context).push(
      MaterialPageRoute<void>(
        builder: (_) => InventoryProductSelectionScreen(
          title: 'Stock History',
          onProductSelected: (product) {
            Navigator.of(context).pushReplacement(
              MaterialPageRoute<void>(
                builder: (_) => StockHistoryScreen(product: product),
              ),
            );
          },
        ),
      ),
    );
  }

  void _onQuickActionBulkUpdate() {
    Navigator.of(context).push(
      MaterialPageRoute<void>(
        builder: (_) => const BulkUpdateStockScreen(),
      ),
    );
  }

  void _onQuickActionAlertSettings() {
    _navigateToAlertSettings(_products.first);
  }

  void _handleBack() {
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
        centerTitle: false,
        titleSpacing: 12,
        leading: Padding(
          padding: const EdgeInsets.only(left: 16),
          child: Center(
            child: SizedBox(
              width: 36,
              height: 36,
              child: IconButton(
                key: const Key('inventory_back_button'),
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
                onPressed: _handleBack,
              ),
            ),
          ),
        ),
        title: const Text(
          'Products & Inventory',
          style: TextStyle(
            fontFamily: 'Inter',
            fontSize: 20,
            fontWeight: FontWeight.w600,
            color: Color(0xFF111827),
            height: 28 / 20,
            letterSpacing: -0.2,
          ),
        ),
        actions: [
          Padding(
            padding: const EdgeInsets.only(right: 16),
            child: Center(
              child: InventoryHeaderOptionsMenuButton(
                offset: const Offset(0, 48),
                onManageCategories: () {
                  ScaffoldMessenger.of(context).showSnackBar(
                    const SnackBar(
                      content: Text(
                        'Manage Categories',
                        style: TextStyle(fontFamily: 'Inter'),
                      ),
                      backgroundColor: Color(0xFF111827),
                    ),
                  );
                },
                onBulkUpload: _onQuickActionBulkUpdate,
                onExportList: () {
                  ScaffoldMessenger.of(context).showSnackBar(
                    const SnackBar(
                      content: Text(
                        'Exporting product list...',
                        style: TextStyle(fontFamily: 'Inter'),
                      ),
                      backgroundColor: Color(0xFF111827),
                    ),
                  );
                },
                onInventorySettings: () =>
                    _navigateToAlertSettings(_products.first),
                customTrigger: Container(
                  width: 36,
                  height: 36,
                  decoration: BoxDecoration(
                    color: const Color.fromRGBO(255, 255, 255, 0.36),
                    borderRadius: BorderRadius.circular(12),
                    boxShadow: const [
                      BoxShadow(
                        offset: Offset(0, 1),
                        blurRadius: 2,
                        spreadRadius: 0,
                        color: Color(0x1A000000),
                      ),
                    ],
                  ),
                  child: const Icon(
                    Icons.more_vert,
                    color: Color(0xFF111827),
                    size: 20,
                  ),
                ),
              ),
            ),
          ),
        ],
      ),
      floatingActionButton: _selectedTabIndex == 0
          ? Padding(
              padding: const EdgeInsets.only(bottom: 76),
              child: FloatingActionButton.extended(
                onPressed: () => AddProductBottomSheet.show(context),
                backgroundColor: const Color(0xFF000000),
                foregroundColor: Colors.white,
                elevation: 3,
                icon: const Icon(
                  Icons.add_circle_outline_rounded,
                  size: 21,
                  color: Colors.white,
                ),
                label: const Text(
                  'Add Product',
                  style: TextStyle(
                    fontFamily: 'Inter',
                    fontSize: 15,
                    fontWeight: FontWeight.w600,
                    color: Colors.white,
                  ),
                ),
                shape: const StadiumBorder(),
              ),
            )
          : null,
      body: PopScope(
        canPop: widget.onBackToHome != null,
        onPopInvokedWithResult: (didPop, result) {
          if (didPop) return;
          _handleBack();
        },
        child: SafeArea(
          child: Column(
            children: [
              // Top Dual-Tab Switcher
              Padding(
                padding: const EdgeInsets.fromLTRB(16, 8, 16, 6),
                child: SegmentedTabSwitch(
                  selectedIndex: _selectedTabIndex,
                  onTabChanged: (index) {
                    setState(() {
                      _selectedTabIndex = index;
                    });
                  },
                ),
              ),

              // Tab View Content
              Expanded(
                child: _selectedTabIndex == 0
                    ? _buildProductsTabView()
                    : _buildInventoryOverviewTabView(),
              ),
            ],
          ),
        ),
      ),
    );
  }

  /// Tab 1: Products List View (Image 1)
  Widget _buildProductsTabView() {
    final filtered = _filteredProducts;

    return Column(
      children: [
        // Filter Chips Row
        SingleChildScrollView(
          scrollDirection: Axis.horizontal,
          padding: const EdgeInsets.fromLTRB(16, 6, 16, 10),
          child: Row(
            children: ProductFilter.values.map((filter) {
              final isSelected = filter == _activeFilter;
              return GestureDetector(
                onTap: () => setState(() => _activeFilter = filter),
                child: Container(
                  margin: const EdgeInsets.only(right: 8),
                  padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 8),
                  decoration: BoxDecoration(
                    color: isSelected ? const Color(0xFFC8F169) : Colors.white,
                    borderRadius: BorderRadius.circular(20),
                    border: isSelected
                        ? null
                        : Border.all(
                            color: const Color(0xFFE5E7EB),
                            width: 1,
                          ),
                    boxShadow: [
                      BoxShadow(
                        color: Colors.black.withValues(alpha: 0.03),
                        blurRadius: 6,
                        offset: const Offset(0, 1),
                      ),
                    ],
                  ),
                  child: Row(
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      if (filter == ProductFilter.lowStock) ...[
                        Container(
                          width: 7,
                          height: 7,
                          margin: const EdgeInsets.only(right: 6),
                          decoration: const BoxDecoration(
                            color: Color(0xFFF59E0B),
                            shape: BoxShape.circle,
                          ),
                        ),
                      ],
                      Text(
                        filter.label,
                        style: TextStyle(
                          fontFamily: 'Inter',
                          fontSize: 13.5,
                          fontWeight: isSelected ? FontWeight.w600 : FontWeight.w500,
                          color: isSelected
                              ? const Color(0xFF111827)
                              : const Color(0xFF4B5563),
                        ),
                      ),
                    ],
                  ),
                ),
              );
            }).toList(),
          ),
        ),

        // Search Bar with Camera Icon and Realtime Filtering
        Padding(
          padding: const EdgeInsets.fromLTRB(16, 0, 16, 12),
          child: Container(
            height: 48,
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
            padding: const EdgeInsets.symmetric(horizontal: 16),
            child: Row(
              crossAxisAlignment: CrossAxisAlignment.center,
              children: [
                SvgPicture.asset(
                  AppAssets.svgSearch,
                  width: 20,
                  height: 20,
                  colorFilter: const ColorFilter.mode(
                    Color(0xFF6B7280),
                    BlendMode.srcIn,
                  ),
                ),
                const SizedBox(width: 12),
                Expanded(
                  child: Theme(
                    data: Theme.of(context).copyWith(
                      inputDecorationTheme: const InputDecorationTheme(
                        filled: false,
                        fillColor: Colors.transparent,
                        border: InputBorder.none,
                        enabledBorder: InputBorder.none,
                        focusedBorder: InputBorder.none,
                        disabledBorder: InputBorder.none,
                        errorBorder: InputBorder.none,
                        focusedErrorBorder: InputBorder.none,
                      ),
                    ),
                    child: TextField(
                      controller: _searchController,
                      textAlignVertical: TextAlignVertical.center,
                      style: const TextStyle(
                        fontFamily: 'Inter',
                        fontSize: 14.5,
                        color: Color(0xFF111827),
                        fontWeight: FontWeight.w400,
                      ),
                      onChanged: (val) {
                        setState(() {});
                      },
                      decoration: const InputDecoration(
                        hintText: 'Search products...',
                        hintStyle: TextStyle(
                          fontFamily: 'Inter',
                          color: Color(0xFF9CA3AF),
                          fontSize: 14.5,
                          fontWeight: FontWeight.w400,
                        ),
                        border: InputBorder.none,
                        enabledBorder: InputBorder.none,
                        focusedBorder: InputBorder.none,
                        disabledBorder: InputBorder.none,
                        errorBorder: InputBorder.none,
                        focusedErrorBorder: InputBorder.none,
                        isCollapsed: true,
                        filled: false,
                        fillColor: Colors.transparent,
                      ),
                    ),
                  ),
                ),
                if (_searchController.text.isNotEmpty)
                  GestureDetector(
                    onTap: () {
                      _searchController.clear();
                      setState(() {});
                    },
                    child: const Padding(
                      padding: EdgeInsets.symmetric(horizontal: 6),
                      child: Icon(
                        Icons.close,
                        size: 18,
                        color: Color(0xFF9CA3AF),
                      ),
                    ),
                  ),
                const SizedBox(width: 4),
                GestureDetector(
                  onTap: () {
                    ScaffoldMessenger.of(context).showSnackBar(
                      const SnackBar(
                        content: Text('Barcode scanner active.'),
                        backgroundColor: Color(0xFF111827),
                      ),
                    );
                  },
                  child: Padding(
                    padding: const EdgeInsets.all(4),
                    child: SvgPicture.asset(
                      AppAssets.svgCamera,
                      width: 20,
                      height: 20,
                      colorFilter: const ColorFilter.mode(
                        Color(0xFF6B7280),
                        BlendMode.srcIn,
                      ),
                    ),
                  ),
                ),
              ],
            ),
          ),
        ),

        // Product Cards List
        Expanded(
          child: filtered.isEmpty
              ? const Center(
                  child: Text(
                    'No products match your filter criteria.',
                    style: TextStyle(
                      fontFamily: 'Inter',
                      color: Color(0xFF6B7280),
                      fontSize: 15,
                    ),
                  ),
                )
              : ListView.builder(
                  padding: const EdgeInsets.fromLTRB(16, 4, 16, 96),
                  itemCount: filtered.length,
                  itemBuilder: (context, index) {
                    final product = filtered[index];
                    return ProductItemCard(
                      product: product,
                      onTap: () => _navigateToUpdateStock(product),
                      onMoreOptionsTap: () => _showProductActionsModal(product),
                      onEditProduct: () {
                        Navigator.of(context).push(
                          MaterialPageRoute<void>(
                            builder: (_) => ProductDetailsScreen(
                              initialProductName: product.name,
                              initialCategory: product.category,
                            ),
                          ),
                        );
                      },
                      onUpdateStock: () => _navigateToUpdateStock(product),
                      onDeactivateProduct: () {
                        ScaffoldMessenger.of(context).showSnackBar(
                          SnackBar(
                            content: Text(
                              '${product.name} deactivated',
                              style: const TextStyle(fontFamily: 'Inter'),
                            ),
                            backgroundColor: const Color(0xFF111827),
                          ),
                        );
                      },
                      onDeleteProduct: () {
                        ScaffoldMessenger.of(context).showSnackBar(
                          SnackBar(
                            content: Text(
                              '${product.name} deleted',
                              style: const TextStyle(fontFamily: 'Inter'),
                            ),
                            backgroundColor: const Color(0xFFEF4444),
                          ),
                        );
                      },
                    );
                  },
                ),
        ),
      ],
    );
  }

  /// Tab 2: Inventory Overview Dashboard (Image 2)
  Widget _buildInventoryOverviewTabView() {
    return SingleChildScrollView(
      padding: const EdgeInsets.fromLTRB(16, 8, 16, 96),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          // Section Title: Inventory Overview
          const Text(
            'Inventory Overview',
            style: TextStyle(
              fontFamily: 'Inter',
              fontSize: 17,
              fontWeight: FontWeight.w700,
              color: Color(0xFF111827),
            ),
          ),
          const SizedBox(height: 12),

          // 2x2 Metric Summary Cards Grid
          Row(
            children: [
              Expanded(
                child: InventoryOverviewCard(
                  svgPath: 'assets/svg/diagonal_box.svg',
                  count: '${_metrics.totalProducts}',
                  backgroundColor: Colors.white,
                  countColor: const Color(0xFF111827),
                ),
              ),
              const SizedBox(width: 12),
              Expanded(
                child: InventoryOverviewCard(
                  svgPath: 'assets/svg/low_stock.svg',
                  title: 'Low Stock',
                  count: '${_metrics.lowStockCount}',
                  backgroundColor: Colors.white,
                  countColor: const Color(0xFFD97706),
                  titleColor: const Color(0xFF111827),
                ),
              ),
            ],
          ),
          const SizedBox(height: 12),
          Row(
            children: [
              Expanded(
                child: InventoryOverviewCard(
                  svgPath: 'assets/svg/Ban Icon.svg',
                  title: 'Out of Stock',
                  count: '${_metrics.outOfStockCount}',
                  backgroundColor: Colors.white,
                  countColor: const Color(0xFFDC2626),
                  titleColor: const Color(0xFF111827),
                ),
              ),
              const SizedBox(width: 12),
              Expanded(
                child: InventoryOverviewCard(
                  svgPath: 'assets/svg/expiring_soon.svg',
                  title: 'Expiring Soon',
                  count: '${_metrics.expiringSoonCount}',
                  backgroundColor: Colors.white,
                  countColor: const Color(0xFF2563EB),
                  titleColor: const Color(0xFF111827),
                ),
              ),
            ],
          ),
          const SizedBox(height: 18),

          // Stock Availability Card
          StockAvailabilityCard(
            metrics: _metrics,
            onTap: () {
              setState(() {
                _selectedTabIndex = 0;
              });
            },
          ),
          const SizedBox(height: 24),

          // Section Title: Quick Actions
          const Text(
            'Quick Actions',
            style: TextStyle(
              fontFamily: 'Inter',
              fontSize: 17,
              fontWeight: FontWeight.w700,
              color: Color(0xFF111827),
            ),
          ),
          const SizedBox(height: 12),

          // 2x2 Grid of Quick Actions
          Row(
            children: [
              Expanded(
                child: QuickActionCard(
                  svgPath: 'assets/svg/update_stock.svg',
                  title: 'Update Stock',
                  onTap: _onQuickActionUpdateStock,
                ),
              ),
              const SizedBox(width: 12),
              Expanded(
                child: QuickActionCard(
                  svgPath: 'assets/svg/stock_history.svg',
                  title: 'Stock History',
                  onTap: _onQuickActionStockHistory,
                ),
              ),
            ],
          ),
          const SizedBox(height: 12),
          Row(
            children: [
              Expanded(
                child: QuickActionCard(
                  svgPath: 'assets/svg/bulk_update.svg',
                  title: 'Bulk Update',
                  onTap: _onQuickActionBulkUpdate,
                ),
              ),
              const SizedBox(width: 12),
              Expanded(
                child: QuickActionCard(
                  svgPath: 'assets/svg/alert_settings.svg',
                  title: 'Alert Settings',
                  onTap: _onQuickActionAlertSettings,
                ),
              ),
            ],
          ),
        ],
      ),
    );
  }

  void _showProductActionsModal(InventoryProduct product) {
    showModalBottomSheet<void>(
      context: context,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(24)),
      ),
      backgroundColor: Colors.white,
      builder: (ctx) {
        return SafeArea(
          child: Padding(
            padding: const EdgeInsets.symmetric(vertical: 16),
            child: Column(
              mainAxisSize: MainAxisSize.min,
              children: [
                ListTile(
                  leading: SvgPicture.asset(
                    AppAssets.svgUpdateStock,
                    width: 22,
                    height: 22,
                    colorFilter: const ColorFilter.mode(
                      Color(0xFF111827),
                      BlendMode.srcIn,
                    ),
                  ),
                  title: const Text('Update Stock'),
                  onTap: () {
                    Navigator.pop(ctx);
                    _navigateToUpdateStock(product);
                  },
                ),
                ListTile(
                  leading: SvgPicture.asset(
                    AppAssets.svgStockHistory,
                    width: 22,
                    height: 22,
                    colorFilter: const ColorFilter.mode(
                      Color(0xFF111827),
                      BlendMode.srcIn,
                    ),
                  ),
                  title: const Text('View Stock History'),
                  onTap: () {
                    Navigator.pop(ctx);
                    _navigateToStockHistory(product);
                  },
                ),
                ListTile(
                  leading: SvgPicture.asset(
                    AppAssets.svgAlertSettings,
                    width: 22,
                    height: 22,
                    colorFilter: const ColorFilter.mode(
                      Color(0xFF111827),
                      BlendMode.srcIn,
                    ),
                  ),
                  title: const Text('Stock Alert Settings'),
                  onTap: () {
                    Navigator.pop(ctx);
                    _navigateToAlertSettings(product);
                  },
                ),
              ],
            ),
          ),
        );
      },
    );
  }
}
