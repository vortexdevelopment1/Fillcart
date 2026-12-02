import 'dart:math' as math;

import 'package:flutter/material.dart';
import 'package:google_fonts/google_fonts.dart';

import 'multi_order_primary_button.dart';

/// Displays the `Order Cancelled` popup dialog when the customer or vendor
/// cancels an active order while the rider is en route.
Future<void> showOrderCancelledDialog(
  BuildContext context, {
  required VoidCallback onConfirm,
  String message =
      "The customer cancelled this order before pickup. We'll assign a new delivery request shortly.",
}) {
  return showDialog<void>(
    context: context,
    barrierDismissible: false,
    builder: (dialogContext) => OrderCancelledDialog(
      message: message,
      onConfirm: () {
        Navigator.of(dialogContext).pop();
        onConfirm();
      },
    ),
  );
}

/// Modal popup shown when an active order is cancelled by customer or vendor.
class OrderCancelledDialog extends StatelessWidget {
  final String message;
  final VoidCallback onConfirm;

  const OrderCancelledDialog({
    super.key,
    required this.message,
    required this.onConfirm,
  });

  @override
  Widget build(BuildContext context) {
    return Dialog(
      key: const Key('order_cancelled_dialog'),
      backgroundColor: Colors.white,
      surfaceTintColor: Colors.transparent,
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(20),
      ),
      insetPadding: const EdgeInsets.symmetric(horizontal: 24),
      child: Padding(
        padding: const EdgeInsets.fromLTRB(24, 28, 24, 22),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            const SizedBox(
              width: 84,
              height: 76,
              child: CustomPaint(
                painter: _WarningTrianglePainter(),
              ),
            ),
            const SizedBox(height: 18),
            Text(
              'Order Cancelled',
              textAlign: TextAlign.center,
              style: GoogleFonts.poppins(
                fontSize: 22,
                fontWeight: FontWeight.w600,
                color: const Color(0xFF080808),
              ),
            ),
            const SizedBox(height: 10),
            Text(
              message,
              textAlign: TextAlign.center,
              style: GoogleFonts.poppins(
                fontSize: 13.5,
                fontWeight: FontWeight.w400,
                height: 1.45,
                color: const Color(0xFF666666),
              ),
            ),
            const SizedBox(height: 20),
            MultiOrderPrimaryButton(
              buttonKey: const Key('order_cancelled_back_home_button'),
              label: 'Back to Home',
              onPressed: onConfirm,
            ),
          ],
        ),
      ),
    );
  }
}

class _WarningTrianglePainter extends CustomPainter {
  const _WarningTrianglePainter();

  @override
  void paint(Canvas canvas, Size size) {
    final w = size.width;
    final h = size.height;

    final path = Path()
      ..moveTo(w * 0.50, h * 0.06)
      ..quadraticBezierTo(w * 0.56, h * 0.06, w * 0.60, h * 0.14)
      ..lineTo(w * 0.94, h * 0.78)
      ..quadraticBezierTo(w * 0.97, h * 0.90, w * 0.85, h * 0.92)
      ..lineTo(w * 0.15, h * 0.92)
      ..quadraticBezierTo(w * 0.03, h * 0.90, w * 0.06, h * 0.78)
      ..lineTo(w * 0.40, h * 0.14)
      ..quadraticBezierTo(w * 0.44, h * 0.06, w * 0.50, h * 0.06)
      ..close();

    // Base glossy red triangle
    final fillPaint = Paint()
      ..color = const Color(0xFFEB0A0A)
      ..style = PaintingStyle.fill;
    canvas.drawPath(path, fillPaint);

    // Subtle darker shading along bottom-right edge
    final borderPaint = Paint()
      ..color = const Color(0xFF9F0000)
      ..style = PaintingStyle.stroke
      ..strokeWidth = 3.0
      ..strokeJoin = StrokeJoin.round;
    canvas.drawPath(path, borderPaint);

    // Gloss highlight near top-left tip
    final glossPaint = Paint()
      ..color = Colors.white.withValues(alpha: 0.75)
      ..style = PaintingStyle.stroke
      ..strokeWidth = 3.2
      ..strokeCap = StrokeCap.round;
    canvas.drawArc(
      Rect.fromLTWH(w * 0.36, h * 0.13, w * 0.14, h * 0.18),
      math.pi * 1.15,
      math.pi * 0.38,
      false,
      glossPaint,
    );

    // White exclamation stem
    final stemPath = Path()
      ..moveTo(w * 0.455, h * 0.30)
      ..lineTo(w * 0.545, h * 0.30)
      ..lineTo(w * 0.53, h * 0.62)
      ..lineTo(w * 0.47, h * 0.62)
      ..close();
    canvas.drawPath(
      stemPath,
      Paint()
        ..color = Colors.white
        ..style = PaintingStyle.fill,
    );
    canvas.drawPath(
      stemPath,
      Paint()
        ..color = const Color(0xFF9F0000)
        ..style = PaintingStyle.stroke
        ..strokeWidth = 1.8
        ..strokeJoin = StrokeJoin.round,
    );

    // White exclamation dot
    final dotCenter = Offset(w * 0.50, h * 0.75);
    canvas.drawCircle(
      dotCenter,
      w * 0.058,
      Paint()..color = Colors.white,
    );
    canvas.drawCircle(
      dotCenter,
      w * 0.058,
      Paint()
        ..color = const Color(0xFF9F0000)
        ..style = PaintingStyle.stroke
        ..strokeWidth = 1.8,
    );
  }

  @override
  bool shouldRepaint(covariant CustomPainter oldDelegate) => false;
}

