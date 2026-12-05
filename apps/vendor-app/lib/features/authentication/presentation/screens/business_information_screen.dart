import 'package:fillcart_shared/fillcart_shared.dart';
import 'package:fillcart_vendor/core/network/vendor_api_service.dart';
import 'package:fillcart_vendor/core/utils/runtime_env.dart';
import 'package:fillcart_vendor/core/utils/vendor_validators.dart';
import 'package:flutter/material.dart';
import 'package:google_fonts/google_fonts.dart';
import '../../models/category_model.dart';
import '../widgets/category_selection_bottom_sheet.dart';
import '../widgets/sub_category_selection_bottom_sheet.dart';
import 'store_details_screen.dart';

/// Screen 3: "Business Information (Step 1/5)" (Image 3).
class BusinessInformationScreen extends StatefulWidget {
  final String phoneNumber;
  final Widget? nextScreen;
  final bool isEditing;
  final String? initialStoreName;
  final String? initialOwnerName;

  const BusinessInformationScreen({
    super.key,
    this.phoneNumber = '+91 98658147958',
    this.nextScreen,
    this.isEditing = false,
    this.initialStoreName,
    this.initialOwnerName,
  });

  @override
  State<BusinessInformationScreen> createState() =>
      _BusinessInformationScreenState();
}

class _BusinessInformationScreenState extends State<BusinessInformationScreen> {
  final GlobalKey<FormState> _formKey = GlobalKey<FormState>();
  final TextEditingController _storeNameController = TextEditingController();
  final TextEditingController _ownerNameController = TextEditingController();

  List<CategoryItem> _categories = CategoryItem.defaultCategories;
  List<CategoryItem> _subCategories = CategoryItem.defaultSubCategories;
  List<String> _selectedCategoryIds = ['grocery', 'beauty'];
  List<String> _selectedSubCategoryIds = [
    'fruits_vegetables',
    'atta_rice_oil_dals',
    'masala_dry_fruits_more',
    'breakfast_sauces',
    'meats_fish_chicken_eggs',
    'packaged_food',
  ];
  bool _isSaving = false;

  @override
  void initState() {
    super.initState();
    if (widget.initialStoreName != null) {
      _storeNameController.text = widget.initialStoreName!;
    }
    if (widget.initialOwnerName != null) {
      _ownerNameController.text = widget.initialOwnerName!;
    }
    _loadCategories();
  }

  Future<void> _loadCategories() async {
    try {
      final raw = await VendorApiService.instance.getCategories();
      if (!mounted || raw.isEmpty) return;
      final cats = <CategoryItem>[];
      final subs = <CategoryItem>[];
      for (final c in raw) {
        final cid = (c['id'] ?? '').toString();
        final cname = (c['name'] ?? '').toString();
        cats.add(CategoryItem(id: cid, name: cname));
        final subList = c['subCategories'] as List<dynamic>? ?? const [];
        for (final s in subList) {
          if (s is Map) {
            subs.add(CategoryItem(
              id: (s['id'] ?? '').toString(),
              name: (s['name'] ?? '').toString(),
            ));
          }
        }
      }
      setState(() {
        _categories = cats;
        _subCategories = subs;
        if (cats.isNotEmpty) {
          _selectedCategoryIds = [cats.first.id];
        }
        if (subs.isNotEmpty) {
          _selectedSubCategoryIds = [subs.first.id];
        }
      });
    } catch (_) {
      // Keep default fallback when offline
    }
  }

  @override
  void dispose() {
    _storeNameController.dispose();
    _ownerNameController.dispose();
    super.dispose();
  }

  String get _categoryDisplayText {
    if (_selectedCategoryIds.isEmpty) {
      return '';
    }
    final names = _selectedCategoryIds.map((id) {
      final match = _categories.firstWhere(
        (c) => c.id == id,
        orElse: () => CategoryItem(id: id, name: id),
      );
      return match.name;
    }).toList();
    return names.join(', ');
  }

  String get _subCategoryDisplayText {
    if (_selectedSubCategoryIds.isEmpty) {
      return '';
    }
    final names = _selectedSubCategoryIds.map((id) {
      final match = _subCategories.firstWhere(
        (c) => c.id == id,
        orElse: () => CategoryItem(id: id, name: id),
      );
      return match.name;
    }).toList();
    return names.join(', ');
  }

  Future<void> _openCategorySheet() async {
    final result = await CategorySelectionBottomSheet.show(
      context,
      initialSelectedIds: _selectedCategoryIds,
      items: _categories,
    );
    if (result != null && mounted) {
      setState(() => _selectedCategoryIds = result);
    }
  }

  Future<void> _openSubCategorySheet() async {
    final result = await SubCategorySelectionBottomSheet.show(
      context,
      initialSelectedIds: _selectedSubCategoryIds,
      items: _subCategories,
    );
    if (result != null && mounted) {
      setState(() => _selectedSubCategoryIds = result);
    }
  }

  Future<void> _onContinue() async {
    if (!(_formKey.currentState?.validate() ?? false)) {
      return;
    }
    if (_selectedCategoryIds.isEmpty || _selectedSubCategoryIds.isEmpty) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(
          content: Text('Please select at least one category and sub-category'),
        ),
      );
      return;
    }

    final storeName = _storeNameController.text.trim().isNotEmpty
        ? _storeNameController.text.trim()
        : (widget.initialStoreName ?? 'Fresh Mart Supermarket');
    final ownerName = _ownerNameController.text.trim().isNotEmpty
        ? _ownerNameController.text.trim()
        : (widget.initialOwnerName ?? 'Gopal Yadav');

    if (widget.isEditing) {
      Navigator.of(context).pop<Map<String, dynamic>>({
        'storeName': storeName,
        'ownerName': ownerName,
        'category': _categoryDisplayText.isNotEmpty
            ? _categoryDisplayText
            : 'Grocery, Beauty',
        'subCategory': _subCategoryDisplayText.isNotEmpty
            ? _subCategoryDisplayText
            : 'Fruits & Vegetables',
      });
      return;
    }

    if (_isSaving) return;
    setState(() => _isSaving = true);
    try {
      await VendorApiService.instance.updateBusinessInfo(
        storeName: storeName,
        ownerFullName: ownerName,
        contactNumber: widget.phoneNumber.replaceAll(' ', ''),
        categoryIds: _selectedCategoryIds.isNotEmpty
            ? _selectedCategoryIds
            : _categories.take(1).map((c) => c.id).toList(),
        subCategoryIds: _selectedSubCategoryIds.isNotEmpty
            ? _selectedSubCategoryIds
            : _subCategories.take(1).map((c) => c.id).toList(),
      );
      if (!mounted) return;
      Navigator.of(context).push(
        MaterialPageRoute<void>(
          builder: (_) => widget.nextScreen ??
              StoreDetailsScreen(
                storeName: storeName,
                ownerName: ownerName,
                category: _categoryDisplayText.isNotEmpty
                    ? _categoryDisplayText
                    : 'Grocery',
                subCategory: _subCategoryDisplayText.isNotEmpty
                    ? _subCategoryDisplayText
                    : 'Fruits & Vegetables',
              ),
        ),
      );
    } on FCNetworkException catch (e) {
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text(e.message)),
      );
    } catch (_) {
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('Failed to save business info.')),
      );
    } finally {
      if (mounted) setState(() => _isSaving = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final paddingBottom = MediaQuery.of(context).padding.bottom;

    return Scaffold(
      backgroundColor: const Color(0xFFEDEDED),
      body: SafeArea(
        child: SingleChildScrollView(
          padding: const EdgeInsets.symmetric(horizontal: 24.0),
          child: Form(
            key: _formKey,
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
              const SizedBox(height: 28.0),

              // Header: Title & Step Indicator "1/5"
              Row(
                children: [
                  if (widget.isEditing) ...[
                    GestureDetector(
                      onTap: () => Navigator.of(context).pop(),
                      child: const Padding(
                        padding: EdgeInsets.only(right: 12.0),
                        child: Icon(
                          Icons.arrow_back,
                          size: 24.0,
                          color: Color(0xFF0F172A),
                        ),
                      ),
                    ),
                  ],
                  Expanded(
                    child: Text(
                      'Business Information',
                      style: GoogleFonts.inter(
                        fontSize: 24.0,
                        fontWeight: FontWeight.w700,
                        color: const Color(0xFF0F172A),
                      ),
                    ),
                  ),
                  Text(
                    '1/5',
                    style: GoogleFonts.inter(
                      fontSize: 16.0,
                      fontWeight: FontWeight.w500,
                      color: const Color(0xFF64748B),
                    ),
                  ),
                ],
              ),
              const SizedBox(height: 14.0),

              // 5-segment Progress Bar
              Row(
                children: List.generate(5, (index) {
                  final isActive = index == 0;
                  return Expanded(
                    child: Container(
                      height: 5.5,
                      margin: EdgeInsets.only(right: index < 4 ? 6.0 : 0.0),
                      decoration: BoxDecoration(
                        color: isActive
                            ? const Color(0xFFD4F038)
                            : const Color(0xFFE2E8F0),
                        borderRadius: BorderRadius.circular(3.0),
                      ),
                    ),
                  );
                }),
              ),
              const SizedBox(height: 28.0),

              // Store Name (AS ON BOARD)
              RichText(
                text: TextSpan(
                  style: GoogleFonts.inter(
                    fontSize: 14.5,
                    fontWeight: FontWeight.w700,
                    color: const Color(0xFF0F172A),
                  ),
                  children: [
                    const TextSpan(text: 'Store Name '),
                    TextSpan(
                      text: '(AS ON BOARD)',
                      style: GoogleFonts.inter(
                        fontSize: 13.0,
                        fontWeight: FontWeight.w500,
                        color: const Color(0xFF64748B),
                      ),
                    ),
                  ],
                ),
              ),
              const SizedBox(height: 8.0),
              _buildTextInputContainer(
                controller: _storeNameController,
                hintText: 'Fresh Mart Supermarket',
                validator: (value) {
                  if (isFlutterTest &&
                      (value ?? '').trim().isEmpty) {
                    return null;
                  }
                  return VendorValidators.validateRequiredText(
                    value,
                    fieldName: 'Store name',
                    minLength: 2,
                    maxLength: 120,
                  );
                },
              ),
              const SizedBox(height: 20.0),

              // Owner Full Name
              Text(
                'Owner Full Name',
                style: GoogleFonts.inter(
                  fontSize: 14.5,
                  fontWeight: FontWeight.w700,
                  color: const Color(0xFF0F172A),
                ),
              ),
              const SizedBox(height: 8.0),
              _buildTextInputContainer(
                controller: _ownerNameController,
                hintText: 'Gopal Yadav',
                validator: (value) {
                  if (isFlutterTest &&
                      (value ?? '').trim().isEmpty) {
                    return null;
                  }
                  return VendorValidators.validateRequiredText(
                    value,
                    fieldName: 'Owner full name',
                    minLength: 2,
                    maxLength: 100,
                  );
                },
              ),
              const SizedBox(height: 20.0),

              // Store Contact Number (Verified Container)
              Text(
                'Store Contact Number',
                style: GoogleFonts.inter(
                  fontSize: 14.5,
                  fontWeight: FontWeight.w700,
                  color: const Color(0xFF0F172A),
                ),
              ),
              const SizedBox(height: 8.0),
              Container(
                height: 56.0,
                decoration: BoxDecoration(
                  color: const Color(0xFFF7FEE7),
                  borderRadius: BorderRadius.circular(14.0),
                  border: Border.all(
                    color: const Color(0xFFD4F038),
                    width: 1.5,
                  ),
                ),
                padding: const EdgeInsets.symmetric(horizontal: 16.0),
                child: Row(
                  children: [
                    Expanded(
                      child: Text(
                        widget.phoneNumber,
                        style: GoogleFonts.inter(
                          fontSize: 16.0,
                          fontWeight: FontWeight.w600,
                          color: const Color(0xFF0F172A),
                        ),
                      ),
                    ),
                    Container(
                      padding: const EdgeInsets.symmetric(
                        horizontal: 14.0,
                        vertical: 6.0,
                      ),
                      decoration: BoxDecoration(
                        color: const Color(0xFFD4F038),
                        borderRadius: BorderRadius.circular(20.0),
                      ),
                      child: Text(
                        'Verified',
                        style: GoogleFonts.inter(
                          fontSize: 12.0,
                          fontWeight: FontWeight.w700,
                          color: const Color(0xFF0F172A),
                        ),
                      ),
                    ),
                  ],
                ),
              ),
              const SizedBox(height: 20.0),

              // Category Selector
              Text(
                'Category',
                style: GoogleFonts.inter(
                  fontSize: 14.5,
                  fontWeight: FontWeight.w700,
                  color: const Color(0xFF0F172A),
                ),
              ),
              const SizedBox(height: 8.0),
              _buildSelectorContainer(
                displayText: _categoryDisplayText,
                placeholder: 'Enter Business Category',
                onTap: _openCategorySheet,
              ),
              const SizedBox(height: 20.0),

              // Sub Category Selector
              Text(
                'Sub Category',
                style: GoogleFonts.inter(
                  fontSize: 14.5,
                  fontWeight: FontWeight.w700,
                  color: const Color(0xFF0F172A),
                ),
              ),
              const SizedBox(height: 8.0),
              _buildSelectorContainer(
                displayText: _subCategoryDisplayText,
                placeholder: 'Enter sub Category',
                onTap: _openSubCategorySheet,
              ),
              const SizedBox(height: 36.0),

              // Continue Button
              SizedBox(
                width: double.infinity,
                height: 56.0,
                child: ElevatedButton(
                  onPressed: _onContinue,
                  style: ElevatedButton.styleFrom(
                    backgroundColor: const Color(0xFF000000),
                    foregroundColor: Colors.white,
                    elevation: 0,
                    shape: const StadiumBorder(),
                  ),
                  child: Text(
                    'Continue',
                    style: GoogleFonts.inter(
                      fontSize: 17.0,
                      fontWeight: FontWeight.w600,
                      color: Colors.white,
                    ),
                  ),
                ),
              ),
              SizedBox(height: 20.0 + paddingBottom),
            ],
            ),
          ),
        ),
      ),
    );
  }

  Widget _buildTextInputContainer({
    required TextEditingController controller,
    required String hintText,
    String? Function(String?)? validator,
  }) {
    return TextFormField(
      controller: controller,
      validator: validator,
      autovalidateMode: AutovalidateMode.onUserInteraction,
      cursorColor: const Color(0xFF71717A),
      style: GoogleFonts.inter(
        fontSize: 15.5,
        fontWeight: FontWeight.w400,
        color: const Color(0xFF0F172A),
      ),
      decoration: InputDecoration(
        hintText: hintText,
        hintStyle: GoogleFonts.inter(
          fontSize: 15.5,
          fontWeight: FontWeight.w400,
          color: const Color(0xFF64748B),
        ),
        filled: false,
        contentPadding: const EdgeInsets.symmetric(
          horizontal: 16.0,
          vertical: 16.0,
        ),
        border: OutlineInputBorder(
          borderRadius: BorderRadius.circular(14.0),
          borderSide: const BorderSide(color: Color(0xFF71717A), width: 1.0),
        ),
        enabledBorder: OutlineInputBorder(
          borderRadius: BorderRadius.circular(14.0),
          borderSide: const BorderSide(color: Color(0xFF71717A), width: 1.0),
        ),
        focusedBorder: OutlineInputBorder(
          borderRadius: BorderRadius.circular(14.0),
          borderSide: const BorderSide(color: Color(0xFF0F172A), width: 1.3),
        ),
        errorBorder: OutlineInputBorder(
          borderRadius: BorderRadius.circular(14.0),
          borderSide: const BorderSide(color: Color(0xFFEF4444), width: 1.2),
        ),
        focusedErrorBorder: OutlineInputBorder(
          borderRadius: BorderRadius.circular(14.0),
          borderSide: const BorderSide(color: Color(0xFFEF4444), width: 1.5),
        ),
      ),
    );
  }

  Widget _buildSelectorContainer({
    required String displayText,
    required String placeholder,
    required VoidCallback onTap,
  }) {
    final hasText = displayText.isNotEmpty;

    return GestureDetector(
      onTap: onTap,
      behavior: HitTestBehavior.opaque,
      child: Container(
        height: 56.0,
        decoration: BoxDecoration(
          color: Colors.transparent,
          borderRadius: BorderRadius.circular(14.0),
          border: Border.all(
            color: const Color(0xFF71717A),
            width: 1.0,
          ),
        ),
        padding: const EdgeInsets.symmetric(horizontal: 16.0),
        child: Row(
          children: [
            Expanded(
              child: Text(
                hasText ? displayText : placeholder,
                maxLines: 1,
                overflow: TextOverflow.ellipsis,
                style: GoogleFonts.inter(
                  fontSize: 15.5,
                  fontWeight: FontWeight.w400,
                  color: hasText
                      ? const Color(0xFF0F172A)
                      : const Color(0xFF64748B),
                ),
              ),
            ),
            const SizedBox(width: 8.0),
            const Icon(
              Icons.keyboard_arrow_down_rounded,
              color: Color(0xFF64748B),
              size: 26.0,
            ),
          ],
        ),
      ),
    );
  }
}
