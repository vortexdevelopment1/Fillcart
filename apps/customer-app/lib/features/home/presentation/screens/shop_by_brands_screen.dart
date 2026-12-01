import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

/// Shop by Brands filter screen matching Figma reference.
class ShopByBrandsScreen extends StatefulWidget {
  const ShopByBrandsScreen({super.key});

  @override
  State<ShopByBrandsScreen> createState() => _ShopByBrandsScreenState();
}

class _ShopByBrandsScreenState extends State<ShopByBrandsScreen> {
  int _selectedCategoryIndex = 0;
  final Set<String> _selectedBrands = {'Samsung'};

  final List<String> _categories = [
    'Mobiles',
    'Laptops',
    'TVs &\nEntertainment',
    'Home\nAppliances',
    'Audio',
    'Wearables',
    'Accessories',
  ];

  final List<Map<String, String>> _brands = [
    {'name': 'Apple', 'image': 'assets/products/electronics/Apple.png'},
    {'name': 'Samsung', 'image': 'assets/products/electronics/Samaung.png'},
    {'name': 'Xiaomi', 'image': 'assets/products/electronics/MI.png'},
    {'name': 'OnePlus', 'image': 'assets/products/electronics/Oneplus.png'},
    {'name': 'realme', 'image': 'assets/products/electronics/realme.png'},
    {'name': 'vivo', 'image': 'assets/products/electronics/Vivo.png'},
    {'name': 'OPPO', 'image': 'assets/products/electronics/Oppo.png'},
    {'name': 'Motorola', 'image': 'assets/products/electronics/Motorola.png'},
  ];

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
          leadingWidth: 56,
          leading: Padding(
            padding: const EdgeInsets.only(left: 16),
            child: Center(
              child: GestureDetector(
                onTap: () => Navigator.of(context).maybePop(),
                child: Container(
                  width: 38,
                  height: 38,
                  decoration: BoxDecoration(
                    color: Colors.white,
                    shape: BoxShape.circle,
                    border: Border.all(color: const Color(0xFFE5E7EB)),
                  ),
                  child: const Icon(Icons.close, size: 18, color: Color(0xFF1E1E1E)),
                ),
              ),
            ),
          ),
          title: const Text(
            'Shop by Brands',
            style: TextStyle(
              fontSize: 18,
              fontWeight: FontWeight.w800,
              color: Color(0xFF1E1E1E),
            ),
          ),
          actions: [
            Center(
              child: GestureDetector(
                onTap: () => setState(() => _selectedBrands.clear()),
                child: Container(
                  padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 7),
                  margin: const EdgeInsets.only(right: 16),
                  decoration: BoxDecoration(
                    color: Colors.white,
                    borderRadius: BorderRadius.circular(18),
                    border: Border.all(color: const Color(0xFFE5E7EB)),
                  ),
                  child: const Text(
                    'Clear All',
                    style: TextStyle(
                      fontSize: 12.5,
                      fontWeight: FontWeight.w600,
                      color: Color(0xFF2563EB),
                    ),
                  ),
                ),
              ),
            ),
          ],
        ),
        body: Column(
          children: [
            Expanded(
              child: Row(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  // Left Category Sidebar
                  Container(
                    width: 118,
                    decoration: const BoxDecoration(
                      border: Border(right: BorderSide(color: Color(0xFFF0EFEA))),
                    ),
                    child: ListView.builder(
                      padding: const EdgeInsets.symmetric(vertical: 12, horizontal: 8),
                      itemCount: _categories.length,
                      itemBuilder: (context, index) {
                        final isSelected = _selectedCategoryIndex == index;
                        if (index == 0) {
                          return Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              const Padding(
                                padding: EdgeInsets.fromLTRB(8, 0, 8, 10),
                                child: Text(
                                  'Category',
                                  style: TextStyle(
                                    fontSize: 14,
                                    fontWeight: FontWeight.w800,
                                    color: Color(0xFF1E1E1E),
                                  ),
                                ),
                              ),
                              _buildCategoryItem(index, isSelected),
                            ],
                          );
                        }
                        return _buildCategoryItem(index, isSelected);
                      },
                    ),
                  ),

                  // Right Brands Grid
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Padding(
                          padding: const EdgeInsets.fromLTRB(14, 12, 14, 10),
                          child: Text.rich(
                            TextSpan(
                              text: 'Brands ',
                              style: const TextStyle(
                                fontSize: 14.5,
                                fontWeight: FontWeight.w800,
                                color: Color(0xFF1E1E1E),
                              ),
                              children: [
                                TextSpan(
                                  text: '(${_categories[_selectedCategoryIndex].replaceAll('\n', ' ')})',
                                  style: const TextStyle(
                                    fontWeight: FontWeight.w500,
                                    color: Color(0xFF6B7280),
                                  ),
                                ),
                              ],
                            ),
                          ),
                        ),
                        Expanded(
                          child: GridView.builder(
                            padding: const EdgeInsets.fromLTRB(14, 0, 14, 16),
                            itemCount: _brands.length,
                            gridDelegate: const SliverGridDelegateWithFixedCrossAxisCount(
                              crossAxisCount: 2,
                              crossAxisSpacing: 10,
                              mainAxisSpacing: 10,
                              childAspectRatio: 0.95,
                            ),
                            itemBuilder: (context, index) {
                              final brand = _brands[index];
                              final name = brand['name']!;
                              final isSelected = _selectedBrands.contains(name);

                              return GestureDetector(
                                onTap: () {
                                  setState(() {
                                    if (isSelected) {
                                      _selectedBrands.remove(name);
                                    } else {
                                      _selectedBrands.add(name);
                                    }
                                  });
                                },
                                child: Container(
                                  decoration: BoxDecoration(
                                    color: isSelected
                                        ? const Color(0xFFEFF6FF)
                                        : Colors.white,
                                    borderRadius: BorderRadius.circular(14),
                                    border: Border.all(
                                      color: isSelected
                                          ? const Color(0xFF2563EB)
                                          : const Color(0xFFE5E7EB),
                                      width: isSelected ? 1.5 : 1,
                                    ),
                                  ),
                                  child: Stack(
                                    children: [
                                      Positioned(
                                        top: 8,
                                        right: 8,
                                        child: Container(
                                          width: 18,
                                          height: 18,
                                          decoration: BoxDecoration(
                                            color: isSelected
                                                ? const Color(0xFF2563EB)
                                                : Colors.white,
                                            borderRadius: BorderRadius.circular(5),
                                            border: Border.all(
                                              color: isSelected
                                                  ? const Color(0xFF2563EB)
                                                  : const Color(0xFFD1D5DB),
                                            ),
                                          ),
                                          child: isSelected
                                              ? const Icon(
                                                  Icons.check,
                                                  size: 13,
                                                  color: Colors.white,
                                                )
                                              : null,
                                        ),
                                      ),
                                      Center(
                                        child: Column(
                                          mainAxisAlignment: MainAxisAlignment.center,
                                          children: [
                                            const SizedBox(height: 10),
                                            Image.asset(
                                              brand['image']!,
                                              width: 56,
                                              height: 38,
                                              fit: BoxFit.contain,
                                              errorBuilder: (_, _, _) => const Icon(
                                                Icons.devices,
                                                size: 32,
                                              ),
                                            ),
                                            const SizedBox(height: 10),
                                            Text(
                                              name,
                                              style: const TextStyle(
                                                fontSize: 12.5,
                                                fontWeight: FontWeight.w500,
                                                color: Color(0xFF374151),
                                              ),
                                            ),
                                          ],
                                        ),
                                      ),
                                    ],
                                  ),
                                ),
                              );
                            },
                          ),
                        ),
                      ],
                    ),
                  ),
                ],
              ),
            ),

            // Bottom Apply Button
            Container(
              padding: const EdgeInsets.fromLTRB(16, 12, 16, 18),
              decoration: const BoxDecoration(
                color: Colors.white,
                border: Border(top: BorderSide(color: Color(0xFFF0EFEA))),
              ),
              child: SafeArea(
                top: false,
                child: GestureDetector(
                  onTap: () => Navigator.of(context).pop(_selectedBrands.toList()),
                  child: Container(
                    height: 50,
                    decoration: BoxDecoration(
                      color: const Color(0xFFF5B800),
                      borderRadius: BorderRadius.circular(25),
                    ),
                    alignment: Alignment.center,
                    child: Text(
                      'Apply (${_selectedBrands.length})',
                      style: const TextStyle(
                        fontSize: 15,
                        fontWeight: FontWeight.w700,
                        color: Colors.white,
                      ),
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

  Widget _buildCategoryItem(int index, bool isSelected) {
    return GestureDetector(
      onTap: () => setState(() => _selectedCategoryIndex = index),
      child: Container(
        width: double.infinity,
        margin: const EdgeInsets.only(bottom: 6),
        padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 10),
        decoration: BoxDecoration(
          color: isSelected ? const Color(0xFFFEF9C3) : Colors.white,
          borderRadius: BorderRadius.circular(10),
          border: isSelected
              ? const Border(left: BorderSide(color: Color(0xFFF5B800), width: 3))
              : null,
        ),
        child: Text(
          _categories[index],
          style: TextStyle(
            fontSize: 12,
            fontWeight: isSelected ? FontWeight.w700 : FontWeight.w500,
            color: isSelected ? const Color(0xFFD97706) : const Color(0xFF4B5563),
          ),
        ),
      ),
    );
  }
}
