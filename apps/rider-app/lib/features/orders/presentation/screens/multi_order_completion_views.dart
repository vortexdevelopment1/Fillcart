import 'package:flutter/material.dart';
import 'package:flutter_svg/flutter_svg.dart';
import 'package:go_router/go_router.dart';
import 'package:google_fonts/google_fonts.dart';

import '../../../../shared/constants/rider_colors.dart';
import '../../controllers/multi_order_flow_controller.dart';
import '../../domain/models/payment_summary.dart';
import '../widgets/multi_order_header.dart';
import '../widgets/multi_order_order_id_card.dart';
import '../widgets/multi_order_otp_box_row.dart';
import '../widgets/multi_order_primary_button.dart';
import '../widgets/multi_order_success_animation.dart';

/// Screen 12 (`paymentConfirm`): Payment Received confirmation screen.
class MultiOrderPaymentReceivedView extends StatelessWidget {
  final MultiOrderFlowController controller;

  const MultiOrderPaymentReceivedView({
    super.key,
    required this.controller,
  });

  @override
  Widget build(BuildContext context) {
    final batch = controller.batch;
    final payment = batch.paymentSummary;
    final amountText = '₹${payment.amountCollected.toInt()}';
    final methodShort =
        payment.paymentMethod == PaymentMethod.upi ? 'UPI' : 'Cash';
    final txRef = payment.transactionReference ?? 'UPI-TXN-4492881';

    return Scaffold(
      key: const Key('multi_order_payment_received_screen'),
      backgroundColor: const Color(0xFFF3F4E5),
      body: SafeArea(
        child: Column(
          children: [
            const Padding(
              padding: EdgeInsets.fromLTRB(16, 10, 16, 0),
              child: MultiOrderHeader(
                title: 'Payment Received',
                showBackButton: false,
              ),
            ),
            Expanded(
              child: SingleChildScrollView(
                physics: const ClampingScrollPhysics(),
                padding: const EdgeInsets.fromLTRB(16, 28, 16, 20),
                child: Column(
                  children: [
                    const MultiOrderSuccessAnimation(),
                    const SizedBox(height: 16),
                    Text(
                      'Payment Received',
                      style: GoogleFonts.poppins(
                        fontSize: 18,
                        fontWeight: FontWeight.w500,
                        color: const Color(0xFF000000),
                      ),
                    ),
                    const SizedBox(height: 4),
                    Text(
                      '$amountText received via $methodShort',
                      style: GoogleFonts.poppins(
                        fontSize: 13.5,
                        fontWeight: FontWeight.w400,
                        color: const Color(0xFF555555),
                      ),
                    ),
                    const SizedBox(height: 20),

                    // Receipt Summary Card
                    Container(
                      width: double.infinity,
                      padding: const EdgeInsets.all(16),
                      decoration: BoxDecoration(
                        color: RiderColors.surface,
                        borderRadius: BorderRadius.circular(14),
                        boxShadow: const [
                          BoxShadow(
                            color: Color(0x0D000000),
                            blurRadius: 6,
                            offset: Offset(0, 2),
                          ),
                        ],
                      ),
                      child: Column(
                        children: [
                          _ReceiptRow(
                            label: 'Amount',
                            value: amountText,
                            isBold: true,
                          ),
                          const SizedBox(height: 10),
                          _ReceiptRow(
                            label: 'Method',
                            value: methodShort,
                            isBold: true,
                          ),
                          const SizedBox(height: 10),
                          _ReceiptRow(
                            label: 'Order ID',
                            value: batch.id,
                            isBold: true,
                          ),
                          const SizedBox(height: 10),
                          _ReceiptRow(
                            label: 'Transaction Ref',
                            value: txRef,
                          ),
                        ],
                      ),
                    ),
                    const SizedBox(height: 24),

                    MultiOrderPrimaryButton(
                      buttonKey: const Key('continue_to_otp_button'),
                      label: 'Continue to OTP',
                      onPressed: () => controller.openDeliveryOtp(),
                    ),
                  ],
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }
}

/// Screen 13 (`deliveryOtpVerify`): Confirm Delivery 6-digit OTP verification.
class MultiOrderDeliveryOtpView extends StatefulWidget {
  final MultiOrderFlowController controller;

  const MultiOrderDeliveryOtpView({
    super.key,
    required this.controller,
  });

  @override
  State<MultiOrderDeliveryOtpView> createState() =>
      _MultiOrderDeliveryOtpViewState();
}

class _MultiOrderDeliveryOtpViewState
    extends State<MultiOrderDeliveryOtpView> {
  String _enteredOtp = '';
  String? _errorText;

  void _showMessage(String message) {
    ScaffoldMessenger.of(context)
      ..hideCurrentSnackBar()
      ..showSnackBar(SnackBar(content: Text(message)));
  }

  void _handleVerify() {
    final verified = widget.controller.verifyDeliveryOtp(_enteredOtp);
    if (!verified) {
      final err = widget.controller.lastErrorMessage ??
          'Incorrect delivery OTP.';
      setState(() => _errorText = err);
      _showMessage('$err (Demo OTP: ${widget.controller.batch.deliveryOtp})');
      return;
    }
    setState(() => _errorText = null);
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      key: const Key('multi_order_delivery_otp_screen'),
      backgroundColor: const Color(0xFFF3F4E5),
      body: SafeArea(
        child: Center(
          child: SingleChildScrollView(
            padding: const EdgeInsets.all(16),
            child: Container(
              width: double.infinity,
              constraints: const BoxConstraints(maxWidth: 344),
              padding: const EdgeInsets.fromLTRB(18, 22, 18, 18),
              decoration: BoxDecoration(
                color: const Color(0xFFFAF9EC),
                borderRadius: BorderRadius.circular(18),
                border: Border.all(color: const Color(0xFFE2E2D5), width: 1),
                boxShadow: const [
                  BoxShadow(
                    color: Color(0x14000000),
                    blurRadius: 12,
                    offset: Offset(0, 4),
                  ),
                ],
              ),
              child: Column(
                mainAxisSize: MainAxisSize.min,
                children: [
                  SvgPicture.asset(
                    'assets/images/multi_order/multi_order_delivery_otp.svg',
                    width: 100,
                    height: 86,
                  ),
                  const SizedBox(height: 16),
                  Text(
                    'Confirm Delivery',
                    style: GoogleFonts.poppins(
                      fontSize: 20,
                      fontWeight: FontWeight.w600,
                      color: const Color(0xFF000000),
                    ),
                  ),
                  const SizedBox(height: 6),
                  Text(
                    'Ask the customer for the delivery OTP and enter it below.',
                    textAlign: TextAlign.center,
                    style: GoogleFonts.poppins(
                      fontSize: 13.5,
                      fontWeight: FontWeight.w400,
                      color: const Color(0xFF555555),
                    ),
                  ),
                  const SizedBox(height: 18),
                  Align(
                    alignment: Alignment.centerLeft,
                    child: Text(
                      'Delivery OTP',
                      style: GoogleFonts.poppins(
                        fontSize: 14,
                        fontWeight: FontWeight.w500,
                        color: const Color(0xFF000000),
                      ),
                    ),
                  ),
                  const SizedBox(height: 10),
                  MultiOrderOtpBoxRow(
                    key: const ValueKey('delivery_otp_row'),
                    length: 6,
                    errorText: _errorText,
                    onChanged: (otp) {
                      _enteredOtp = otp;
                      if (_errorText != null) {
                        setState(() => _errorText = null);
                      }
                    },
                  ),
                  const SizedBox(height: 20),
                  MultiOrderPrimaryButton(
                    buttonKey: const Key('verify_delivery_otp_button'),
                    label: 'Verify OTP',
                    onPressed: _handleVerify,
                  ),
                  const SizedBox(height: 10),
                  Align(
                    alignment: Alignment.centerRight,
                    child: TextButton(
                      onPressed: () => _showMessage(
                        'Demo customer delivery OTP: ${widget.controller.batch.deliveryOtp}',
                      ),
                      child: RichText(
                        text: TextSpan(
                          style: GoogleFonts.poppins(
                            fontSize: 13,
                            fontWeight: FontWeight.w500,
                            color: const Color(0xFF080808),
                          ),
                          children: const [
                            TextSpan(text: "Can't find the "),
                            TextSpan(
                              text: 'OTP?',
                              style: TextStyle(color: Color(0xFFC4B300)),
                            ),
                          ],
                        ),
                      ),
                    ),
                  ),
                ],
              ),
            ),
          ),
        ),
      ),
    );
  }
}

/// Screen 14 (`deliveryComplete`): Delivery Completed & Earnings Summary.
class MultiOrderDeliveryCompletedView extends StatelessWidget {
  final MultiOrderFlowController controller;

  const MultiOrderDeliveryCompletedView({
    super.key,
    required this.controller,
  });

  @override
  Widget build(BuildContext context) {
    final batch = controller.batch;
    final base = (batch.baseEarnings ?? 45).toInt();
    final bonus = (batch.multiOrderBonus ?? 5).toInt();
    final distancePay = (batch.distanceEarnings ?? 0).toInt();
    final totalEarnings = batch.totalRiderEarnings.toInt();

    return Scaffold(
      key: const Key('multi_order_delivery_completed_screen'),
      backgroundColor: const Color(0xFFF3F4E5),
      body: SafeArea(
        child: Column(
          children: [
            const Padding(
              padding: EdgeInsets.fromLTRB(16, 10, 16, 0),
              child: MultiOrderHeader(
                title: 'Delivery Completed',
                showBackButton: false,
              ),
            ),
            Expanded(
              child: SingleChildScrollView(
                physics: const ClampingScrollPhysics(),
                padding: const EdgeInsets.fromLTRB(16, 20, 16, 20),
                child: Column(
                  children: [
                    const MultiOrderSuccessAnimation(),
                    const SizedBox(height: 12),
                    Text(
                      'Deliver Successfully!',
                      style: GoogleFonts.poppins(
                        fontSize: 18,
                        fontWeight: FontWeight.w500,
                        color: const Color(0xFF000000),
                      ),
                    ),
                    const SizedBox(height: 16),

                    // Order ID Card
                    MultiOrderOrderIdCard(
                      orderId: batch.id,
                      trailingIcon: SvgPicture.asset(
                        'assets/images/multi_order/order_bag.svg',
                        width: 20,
                        height: 20,
                      ),
                    ),
                    const SizedBox(height: 12),

                    // Earnings Card
                    Container(
                      width: double.infinity,
                      clipBehavior: Clip.antiAlias,
                      decoration: BoxDecoration(
                        color: RiderColors.surface,
                        borderRadius: BorderRadius.circular(14),
                        boxShadow: const [
                          BoxShadow(
                            color: Color(0x0D000000),
                            blurRadius: 6,
                            offset: Offset(0, 2),
                          ),
                        ],
                      ),
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Padding(
                            padding: const EdgeInsets.fromLTRB(14, 14, 14, 12),
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                Text(
                                  'Earnings for this order',
                                  style: GoogleFonts.poppins(
                                    fontSize: 15,
                                    fontWeight: FontWeight.w500,
                                    color: const Color(0xFF000000),
                                  ),
                                ),
                                const SizedBox(height: 10),
                                _ReceiptRow(
                                  label: 'Base Earning',
                                  value: '₹$base',
                                ),
                                const SizedBox(height: 8),
                                _ReceiptRow(
                                  label: 'Incentive',
                                  value: '₹$bonus',
                                ),
                                const SizedBox(height: 8),
                                _ReceiptRow(
                                  label: batch.totalOrders == 1
                                      ? 'Tip'
                                      : 'Distance Bonus',
                                  value: '₹$distancePay',
                                ),
                              ],
                            ),
                          ),
                          Container(
                            width: double.infinity,
                            color: const Color(0xFFFAF7E8),
                            padding: const EdgeInsets.symmetric(
                              horizontal: 14,
                              vertical: 12,
                            ),
                            child: Row(
                              mainAxisAlignment: MainAxisAlignment.spaceBetween,
                              children: [
                                Expanded(
                                  child: Row(
                                    children: [
                                      SvgPicture.asset(
                                        'assets/images/multi_order/delivery_wallet.svg',
                                        width: 22,
                                        height: 22,
                                      ),
                                      const SizedBox(width: 10),
                                      Flexible(
                                        child: Text(
                                          'Total Earnings',
                                          maxLines: 1,
                                          overflow: TextOverflow.ellipsis,
                                          style: GoogleFonts.poppins(
                                            fontSize: 15,
                                            fontWeight: FontWeight.w500,
                                            color: const Color(0xFF444444),
                                          ),
                                        ),
                                      ),
                                    ],
                                  ),
                                ),
                                const SizedBox(width: 8),
                                Text(
                                  '₹ $totalEarnings',
                                  style: GoogleFonts.poppins(
                                    fontSize: 22,
                                    fontWeight: FontWeight.w600,
                                    color: const Color(0xFF000000),
                                  ),
                                ),
                              ],
                            ),
                          ),
                        ],
                      ),
                    ),
                    const SizedBox(height: 12),

                    // Keep Delivering Card
                    Container(
                      width: double.infinity,
                      padding: const EdgeInsets.all(14),
                      decoration: BoxDecoration(
                        color: RiderColors.surface,
                        borderRadius: BorderRadius.circular(14),
                        boxShadow: const [
                          BoxShadow(
                            color: Color(0x0D000000),
                            blurRadius: 6,
                            offset: Offset(0, 2),
                          ),
                        ],
                      ),
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Row(
                            children: [
                              Container(
                                width: 38,
                                height: 38,
                                decoration: const BoxDecoration(
                                  color: Color(0xFF9333EA),
                                  shape: BoxShape.circle,
                                ),
                                alignment: Alignment.center,
                                child: SvgPicture.asset(
                                  'assets/images/multi_order/delivery_gift.svg',
                                  width: 20,
                                  height: 20,
                                ),
                              ),
                              const SizedBox(width: 12),
                              Expanded(
                                child: Text(
                                  'Keep delivering!',
                                  style: GoogleFonts.poppins(
                                    fontSize: 15,
                                    fontWeight: FontWeight.w500,
                                    color: const Color(0xFF000000),
                                  ),
                                ),
                              ),
                            ],
                          ),
                          const SizedBox(height: 10),
                          RichText(
                            text: TextSpan(
                              style: GoogleFonts.poppins(
                                fontSize: 13,
                                fontWeight: FontWeight.w400,
                                color: const Color(0xFF333333),
                              ),
                              children: const [
                                TextSpan(text: 'Complete '),
                                TextSpan(
                                  text: '2 more orders',
                                  style: TextStyle(
                                    color: Color(0xFF9333EA),
                                    fontWeight: FontWeight.w500,
                                  ),
                                ),
                                TextSpan(text: ' to earn ₹ 100 extra'),
                              ],
                            ),
                          ),
                          const SizedBox(height: 10),
                          ClipRRect(
                            borderRadius: BorderRadius.circular(4),
                            child: const LinearProgressIndicator(
                              value: 0.6,
                              minHeight: 7,
                              backgroundColor: Color(0xFFC4C4C4),
                              valueColor: AlwaysStoppedAnimation<Color>(
                                Color(0xFF9333EA),
                              ),
                            ),
                          ),
                          const SizedBox(height: 6),
                          Align(
                            alignment: Alignment.centerRight,
                            child: Text(
                              '3/5 orders',
                              style: GoogleFonts.poppins(
                                fontSize: 12,
                                fontWeight: FontWeight.w400,
                                color: const Color(0xFF444444),
                              ),
                            ),
                          ),
                        ],
                      ),
                    ),
                    const SizedBox(height: 16),

                    // Back To Home button
                    SizedBox(
                      width: double.infinity,
                      height: 48,
                      child: OutlinedButton(
                        key: const Key('multi_order_back_to_home_button'),
                        onPressed: () => context.go('/home'),
                        style: OutlinedButton.styleFrom(
                          backgroundColor: Colors.transparent,
                          side: const BorderSide(
                            color: Color(0xFF1B1C17),
                            width: 1,
                          ),
                          shape: RoundedRectangleBorder(
                            borderRadius: BorderRadius.circular(12),
                          ),
                        ),
                        child: Row(
                          mainAxisAlignment: MainAxisAlignment.center,
                          children: [
                            const Icon(
                              Icons.arrow_back,
                              size: 18,
                              color: Color(0xFF000000),
                            ),
                            const SizedBox(width: 8),
                            Flexible(
                              child: Text(
                                'Back To Home',
                                maxLines: 1,
                                overflow: TextOverflow.ellipsis,
                                style: GoogleFonts.poppins(
                                  fontSize: 15,
                                  fontWeight: FontWeight.w500,
                                  color: const Color(0xFF000000),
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
          ],
        ),
      ),
    );
  }
}

class _ReceiptRow extends StatelessWidget {
  final String label;
  final String value;
  final bool isBold;

  const _ReceiptRow({
    required this.label,
    required this.value,
    this.isBold = false,
  });

  @override
  Widget build(BuildContext context) {
    return Row(
      mainAxisAlignment: MainAxisAlignment.spaceBetween,
      children: [
        Flexible(
          child: Text(
            label,
            maxLines: 1,
            overflow: TextOverflow.ellipsis,
            style: GoogleFonts.poppins(
              fontSize: 14,
              fontWeight: FontWeight.w400,
              color: const Color(0xFF444444),
            ),
          ),
        ),
        const SizedBox(width: 8),
        Flexible(
          child: Text(
            value,
            maxLines: 1,
            overflow: TextOverflow.ellipsis,
            textAlign: TextAlign.end,
            style: GoogleFonts.poppins(
              fontSize: 14,
              fontWeight: isBold ? FontWeight.w600 : FontWeight.w400,
              color: const Color(0xFF080808),
            ),
          ),
        ),
      ],
    );
  }
}
