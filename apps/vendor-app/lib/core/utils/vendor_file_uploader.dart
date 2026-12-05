import 'dart:convert';
import 'package:file_picker/file_picker.dart';
import 'package:fillcart_shared/fillcart_shared.dart';
import 'package:fillcart_vendor/core/network/vendor_api_service.dart';
import 'package:fillcart_vendor/core/utils/runtime_env.dart';
import 'package:flutter/material.dart';

class UploadedVendorAsset {
  const UploadedVendorAsset({
    required this.url,
    required this.key,
    required this.fileName,
    required this.mimeType,
    required this.bytesLength,
  });

  final String url;
  final String key;
  final String fileName;
  final String mimeType;
  final int bytesLength;

  String get formattedSize {
    if (bytesLength < 1024) return '$bytesLength B';
    if (bytesLength < 1024 * 1024) {
      return '${(bytesLength / 1024).toStringAsFixed(0)} KB';
    }
    return '${(bytesLength / (1024 * 1024)).toStringAsFixed(1)} MB';
  }
}

/// Shared file/image picker + validator + uploader for Vendor onboarding & KYC.
///
/// Enforces format & 5 MB size limits aligned with backend `vendorUploadRequestSchema`
/// and uploads via `POST /api/v1/vendor/uploads` (supporting both dev `memory`
/// storage and production `cloudinary`/`s3` providers).
class VendorFileUploader {
  VendorFileUploader._();

  static const int maxUploadBytes = 5 * 1024 * 1024; // 5 MB
  static const List<String> imageExtensions = ['jpg', 'jpeg', 'png', 'webp'];
  static const List<String> documentExtensions = [
    'pdf',
    'jpg',
    'jpeg',
    'png',
    'webp',
  ];

  static String? _mimeTypeForExtension(String ext) {
    switch (ext.toLowerCase()) {
      case 'jpg':
      case 'jpeg':
        return 'image/jpeg';
      case 'png':
        return 'image/png';
      case 'webp':
        return 'image/webp';
      case 'pdf':
        return 'application/pdf';
      default:
        return null;
    }
  }

  static Future<UploadedVendorAsset?> pickAndUpload(
    BuildContext context, {
    required String folder,
    required bool allowPdf,
    String? testStubFileName,
  }) async {
    if (isFlutterTest) {
      final stubName = testStubFileName ?? (allowPdf ? 'document.pdf' : 'photo.jpg');
      final mime = allowPdf ? 'application/pdf' : 'image/jpeg';
      return UploadedVendorAsset(
        url: 'https://res.cloudinary.com/fillcart/image/upload/v1/$stubName',
        key: '$folder/$stubName',
        fileName: stubName,
        mimeType: mime,
        bytesLength: 1024,
      );
    }

    final allowed = allowPdf ? documentExtensions : imageExtensions;
    final files = await FilePicker.pickFiles(
      type: FileType.custom,
      allowedExtensions: allowed,
    );

    if (files.isEmpty) {
      return null; // User cancelled picker
    }

    final picked = files.first;
    final fileName = picked.name.trim();
    final ext = (picked.extension ??
            (fileName.contains('.') ? fileName.split('.').last : ''))
        .toLowerCase();
    final mimeType = _mimeTypeForExtension(ext);

    if (mimeType == null || !allowed.contains(ext)) {
      if (context.mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(
            content: Text(
              'Unsupported file format. Allowed: ${allowed.map((e) => e.toUpperCase()).join(', ')}',
            ),
          ),
        );
      }
      return null;
    }

    final knownLength = picked.lengthSync() ?? await picked.length();
    if (knownLength != null && knownLength > maxUploadBytes) {
      final mb = (knownLength / (1024 * 1024)).toStringAsFixed(1);
      if (context.mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(
            content: Text(
              'File size ($mb MB) exceeds the 5 MB limit. Please choose a smaller file.',
            ),
          ),
        );
      }
      return null;
    }

    final bytes = await picked.readAsBytes();
    if (bytes.isEmpty) {
      if (context.mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(content: Text('Selected file is empty or unreadable.')),
        );
      }
      return null;
    }

    if (bytes.length > maxUploadBytes) {
      final mb = (bytes.length / (1024 * 1024)).toStringAsFixed(1);
      if (context.mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(
            content: Text(
              'File size ($mb MB) exceeds the 5 MB limit. Please choose a smaller file.',
            ),
          ),
        );
      }
      return null;
    }

    try {
      final res = await VendorApiService.instance.uploadAsset(
        folder: folder,
        fileName: fileName.isNotEmpty ? fileName : 'upload.$ext',
        mimeType: mimeType,
        base64Data: base64Encode(bytes),
      );
      final url = (res['url'] ?? res['fileUrl'] ?? '').toString();
      final key = (res['key'] ?? res['fileKey'] ?? '').toString();
      if (url.isEmpty) {
        throw const FormatException('Missing upload URL from server');
      }
      return UploadedVendorAsset(
        url: url,
        key: key,
        fileName: fileName,
        mimeType: mimeType,
        bytesLength: bytes.length,
      );
    } on FCNetworkException catch (e) {
      if (context.mounted) {
        ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(e.message)));
      }
      return null;
    } catch (_) {
      if (context.mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(content: Text('Failed to upload file. Please try again.')),
        );
      }
      return null;
    }
  }
}
