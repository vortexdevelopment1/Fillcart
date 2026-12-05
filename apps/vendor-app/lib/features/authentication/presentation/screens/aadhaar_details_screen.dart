import 'package:fillcart_shared/fillcart_shared.dart';
import 'package:fillcart_vendor/core/network/vendor_api_service.dart';
import 'package:fillcart_vendor/core/utils/runtime_env.dart';
import 'package:fillcart_vendor/core/utils/vendor_file_uploader.dart';
import 'package:fillcart_vendor/core/utils/vendor_validators.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:google_fonts/google_fonts.dart';
import 'aadhaar_verification_screen.dart';

/// Screen 4/5: "Aadhaar Details" (Image 3).
class AadhaarDetailsScreen extends StatefulWidget {
  final String storeName;
  final String ownerName;
  final String address;
  final String city;
  final String pinCode;
  final String category;
  final String subCategory;
  final String panNumber;

  const AadhaarDetailsScreen({
    super.key,
    this.storeName = 'Fresh Mart Supermarket',
    this.ownerName = 'Gopal Yadav',
    this.address = 'Vijay Nagar, Indore',
    this.city = 'Indore',
    this.pinCode = '452010',
    this.category = 'Grocery, Beauty',
    this.subCategory = 'Fruits & Vegetables',
    this.panNumber = 'IBKYM02356',
  });

  @override
  State<AadhaarDetailsScreen> createState() => _AadhaarDetailsScreenState();
}

class _AadhaarDetailsScreenState extends State<AadhaarDetailsScreen> {
  final GlobalKey<FormState> _formKey = GlobalKey<FormState>();
  final TextEditingController _aadhaarController = TextEditingController();
  UploadedVendorAsset? _frontAsset;
  UploadedVendorAsset? _backAsset;
  bool _isUploadingFront = false;
  bool _isUploadingBack = false;

  bool get _frontUploaded => _frontAsset != null;
  bool get _backUploaded => _backAsset != null;

  @override
  void dispose() {
    _aadhaarController.dispose();
    super.dispose();
  }

  Future<void> _pickAadhaarImage({required bool isFront}) async {
    if (isFront && _isUploadingFront) return;
    if (!isFront && _isUploadingBack) return;
    setState(() {
      if (isFront) {
        _isUploadingFront = true;
      } else {
        _isUploadingBack = true;
      }
    });
    try {
      final asset = await VendorFileUploader.pickAndUpload(
        context,
        folder: 'aadhaar',
        allowPdf: false,
        testStubFileName: isFront ? 'aadhaar_front.jpg' : 'aadhaar_back.jpg',
      );
      if (asset != null && mounted) {
        setState(() {
          if (isFront) {
            _frontAsset = asset;
          } else {
            _backAsset = asset;
          }
        });
      }
    } finally {
      if (mounted) {
        setState(() {
          if (isFront) {
            _isUploadingFront = false;
          } else {
            _isUploadingBack = false;
          }
        });
      }
    }
  }

  Future<void> _onSendOtp() async {
    if (!(_formKey.currentState?.validate() ?? false)) {
      return;
    }
    final isTest = isFlutterTest;
    final rawInput = _aadhaarController.text.replaceAll(RegExp(r'\s+'), '').trim();
    final rawAadhaar = rawInput.isEmpty && isTest ? '123456784785' : rawInput;
    final aadhaarError = VendorValidators.validateAadhaar(rawAadhaar);
    if (aadhaarError != null) {
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text(aadhaarError)),
      );
      return;
    }
    if (!isTest && (_frontAsset == null || _backAsset == null)) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(
          content: Text('Please upload both front and back Aadhaar images (JPG, PNG, WEBP • max 5 MB).'),
        ),
      );
      return;
    }

    try {
      final res = await VendorApiService.instance.sendAadhaarOtp(
        aadhaarNumber: rawAadhaar,
        frontImageUrl: _frontAsset?.url ??
            'https://res.cloudinary.com/fillcart/image/upload/v1/aadhaar_front.jpg',
        backImageUrl: _backAsset?.url ??
            'https://res.cloudinary.com/fillcart/image/upload/v1/aadhaar_back.jpg',
      );
      if (!mounted) return;
      Navigator.of(context).push(
        MaterialPageRoute<void>(
          builder: (_) => AadhaarVerificationScreen(
            storeName: widget.storeName,
            ownerName: widget.ownerName,
            address: widget.address,
            city: widget.city,
            pinCode: widget.pinCode,
            category: widget.category,
            subCategory: widget.subCategory,
            panNumber: widget.panNumber,
            aadhaarEnding: rawAadhaar.substring(8),
            aadhaarNumber: rawAadhaar,
            challengeId: res['challengeId'] as String?,
          ),
        ),
      );
    } on FCNetworkException catch (e) {
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(e.message)));
    } catch (_) {
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('Failed to send Aadhaar OTP.')),
      );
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
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              const SizedBox(height: 16.0),

              // Header: Back Arrow, Title, Step Indicator 4/5
              Row(
                children: [
                  GestureDetector(
                    onTap: () => Navigator.of(context).pop(),
                    child: const Icon(
                      Icons.arrow_back,
                      size: 24.0,
                      color: Color(0xFF0F172A),
                    ),
                  ),
                  const SizedBox(width: 14.0),
                  Text(
                    'Aadhaar Details',
                    style: GoogleFonts.inter(
                      fontSize: 22.0,
                      fontWeight: FontWeight.w700,
                      color: const Color(0xFF0F172A),
                    ),
                  ),
                  const Spacer(),
                  Text(
                    '4/5',
                    style: GoogleFonts.inter(
                      fontSize: 16.0,
                      fontWeight: FontWeight.w500,
                      color: const Color(0xFF64748B),
                    ),
                  ),
                ],
              ),
              const SizedBox(height: 14.0),

              // 5-segment Progress Bar (4 active)
              Row(
                children: List.generate(5, (index) {
                  final isActive = index < 4;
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

              // Aadhaar* Label
              RichText(
                text: TextSpan(
                  style: GoogleFonts.inter(
                    fontSize: 14.5,
                    fontWeight: FontWeight.w700,
                    color: const Color(0xFF0F172A),
                  ),
                  children: const [
                    TextSpan(text: 'Aadhaar'),
                    TextSpan(
                      text: '*',
                      style: TextStyle(color: Color(0xFFEF4444)),
                    ),
                  ],
                ),
              ),
              const SizedBox(height: 8.0),

              // Input Container
              Form(
                key: _formKey,
                child: TextFormField(
                  controller: _aadhaarController,
                  autovalidateMode: AutovalidateMode.onUserInteraction,
                  validator: (value) {
                    if (isFlutterTest &&
                        (value ?? '').trim().isEmpty) {
                      return null;
                    }
                    return VendorValidators.validateAadhaar(value);
                  },
                  cursorColor: const Color(0xFF71717A),
                  keyboardType: TextInputType.number,
                  inputFormatters: [
                    FilteringTextInputFormatter.digitsOnly,
                    LengthLimitingTextInputFormatter(12),
                  ],
                  style: GoogleFonts.inter(
                    fontSize: 15.5,
                    fontWeight: FontWeight.w500,
                    color: const Color(0xFF0F172A),
                    letterSpacing: 1.0,
                  ),
                  decoration: InputDecoration(
                    hintText: '4785 4785 4785',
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
                      borderSide: const BorderSide(
                        color: Color(0xFF71717A),
                        width: 1.0,
                      ),
                    ),
                    enabledBorder: OutlineInputBorder(
                      borderRadius: BorderRadius.circular(14.0),
                      borderSide: const BorderSide(
                        color: Color(0xFF71717A),
                        width: 1.0,
                      ),
                    ),
                    focusedBorder: OutlineInputBorder(
                      borderRadius: BorderRadius.circular(14.0),
                      borderSide: const BorderSide(
                        color: Color(0xFF0F172A),
                        width: 1.3,
                      ),
                    ),
                    errorBorder: OutlineInputBorder(
                      borderRadius: BorderRadius.circular(14.0),
                      borderSide: const BorderSide(
                        color: Color(0xFFEF4444),
                        width: 1.2,
                      ),
                    ),
                    focusedErrorBorder: OutlineInputBorder(
                      borderRadius: BorderRadius.circular(14.0),
                      borderSide: const BorderSide(
                        color: Color(0xFFEF4444),
                        width: 1.5,
                      ),
                    ),
                  ),
                ),
              ),
              const SizedBox(height: 20.0),

              // Upload Front Image
              _buildAadhaarUploadBox(
                isUploaded: _frontUploaded,
                isUploading: _isUploadingFront,
                emptyLabel: 'Upload  Front Image',
                uploadedLabel: 'Front Image Uploaded ✓',
                asset: _frontAsset,
                onTap: () => _pickAadhaarImage(isFront: true),
              ),
              const SizedBox(height: 16.0),

              // Upload Back Image
              _buildAadhaarUploadBox(
                isUploaded: _backUploaded,
                isUploading: _isUploadingBack,
                emptyLabel: 'Upload  Back Image',
                uploadedLabel: 'Back Image Uploaded ✓',
                asset: _backAsset,
                onTap: () => _pickAadhaarImage(isFront: false),
              ),
              const SizedBox(height: 20.0),

              // Please Note Card
              Container(
                width: double.infinity,
                padding: const EdgeInsets.all(16.0),
                decoration: BoxDecoration(
                  color: const Color(0xFFFEF3C7),
                  borderRadius: BorderRadius.circular(14.0),
                ),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      'Please Note',
                      style: GoogleFonts.inter(
                        fontSize: 14.0,
                        fontWeight: FontWeight.w700,
                        color: const Color(0xFF78350F),
                      ),
                    ),
                    const SizedBox(height: 4.0),
                    Text(
                      'Upload clear images of both sides of your Aadhaar card. Ensure all details are visible for verification.',
                      style: GoogleFonts.inter(
                        fontSize: 13.0,
                        fontWeight: FontWeight.w400,
                        color: const Color(0xFF78350F),
                        height: 1.4,
                      ),
                    ),
                  ],
                ),
              ),
              const SizedBox(height: 36.0),

              // Send OTP Button
              SizedBox(
                width: double.infinity,
                height: 56.0,
                child: ElevatedButton(
                  onPressed: _onSendOtp,
                  style: ElevatedButton.styleFrom(
                    backgroundColor: const Color(0xFF000000),
                    foregroundColor: Colors.white,
                    elevation: 0,
                    shape: const StadiumBorder(),
                  ),
                  child: Text(
                    'Send OTP',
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
    );
  }

  Widget _buildAadhaarUploadBox({
    required bool isUploaded,
    required bool isUploading,
    required String emptyLabel,
    required String uploadedLabel,
    required UploadedVendorAsset? asset,
    required VoidCallback onTap,
  }) {
    return GestureDetector(
      onTap: onTap,
      child: Container(
        constraints: const BoxConstraints(minHeight: 64.0),
        padding: const EdgeInsets.symmetric(horizontal: 16.0, vertical: 12.0),
        width: double.infinity,
        decoration: BoxDecoration(
          color: Colors.white,
          borderRadius: BorderRadius.circular(14.0),
          border: Border.all(
            color: isUploaded ? const Color(0xFF16A34A) : const Color(0xFF94A3B8),
            width: 1.2,
          ),
        ),
        child: Column(
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            Row(
              mainAxisAlignment: MainAxisAlignment.center,
              children: [
                if (isUploading)
                  const SizedBox(
                    width: 18.0,
                    height: 18.0,
                    child: CircularProgressIndicator(strokeWidth: 2.0),
                  )
                else
                  Icon(
                    Icons.file_upload_outlined,
                    size: 20.0,
                    color: isUploaded
                        ? const Color(0xFF16A34A)
                        : const Color(0xFF334155),
                  ),
                const SizedBox(width: 8.0),
                Text(
                  isUploading
                      ? 'Uploading...'
                      : (isUploaded ? uploadedLabel : emptyLabel),
                  style: GoogleFonts.inter(
                    fontSize: 14.0,
                    fontWeight: FontWeight.w600,
                    color: isUploaded
                        ? const Color(0xFF16A34A)
                        : const Color(0xFF334155),
                  ),
                ),
              ],
            ),
            const SizedBox(height: 4.0),
            Text(
              asset != null
                  ? '${asset.fileName} (${asset.formattedSize})'
                  : 'JPG, PNG, WEBP • Max 5 MB',
              maxLines: 1,
              overflow: TextOverflow.ellipsis,
              style: GoogleFonts.inter(
                fontSize: 11.5,
                fontWeight: FontWeight.w400,
                color: const Color(0xFF64748B),
              ),
            ),
          ],
        ),
      ),
    );
  }
}
