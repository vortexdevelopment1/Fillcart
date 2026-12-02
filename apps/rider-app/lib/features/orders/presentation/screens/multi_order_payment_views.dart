import 'package:flutter/material.dart';
import 'package:flutter_svg/flutter_svg.dart';
import 'package:go_router/go_router.dart';
import 'package:google_fonts/google_fonts.dart';

import '../../../../shared/constants/rider_colors.dart';
import '../../controllers/multi_order_flow_controller.dart';
import '../../domain/models/payment_summary.dart';
import '../widgets/multi_order_header.dart';
import '../widgets/multi_order_payment_method_selector.dart';
import '../widgets/multi_order_primary_button.dart';

/// Screen 9 (`paymentSelect`): Collect Payment — method selection & bill breakdown.
class MultiOrderCollectPaymentView extends StatefulWidget {
  final MultiOrderFlowController controller;

  const MultiOrderCollectPaymentView({
    super.key,
    required this.controller,
  });

  @override
  State<MultiOrderCollectPaymentView> createState() =>
      _MultiOrderCollectPaymentViewState();
}

class _MultiOrderCollectPaymentViewState
    extends State<MultiOrderCollectPaymentView> {
  late PaymentMethod _selectedMethod;

  @override
  void initState() {
    super.initState();
    final current = widget.controller.batch.paymentSummary.paymentMethod;
    _selectedMethod = current == PaymentMethod.unselected
        ? PaymentMethod.cash
        : current;
  }

  @override
  Widget build(BuildContext context) {
    final batch = widget.controller.batch;
    final payment = batch.paymentSummary;
    final amountText = '₹${payment.totalAmountDue.toInt()}';

    return Scaffold(
      key: const Key('multi_order_collect_payment_screen'),
      backgroundColor: const Color(0xFFF3F4E5),
      body: SafeArea(
        child: Column(
          children: [
            Padding(
              padding: const EdgeInsets.fromLTRB(16, 10, 16, 0),
              child: MultiOrderHeader(
                title: 'Collect Payment',
                onBack: () => context.go('/home'),
              ),
            ),
            Expanded(
              child: SingleChildScrollView(
                physics: const ClampingScrollPhysics(),
                padding: const EdgeInsets.fromLTRB(16, 16, 16, 20),
                child: Column(
                  children: [
                    // Amount To Collect Card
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
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Row(
                            mainAxisAlignment: MainAxisAlignment.spaceBetween,
                            children: [
                              Expanded(
                                child: Text(
                                  'AMOUNT TO COLLECT',
                                  maxLines: 1,
                                  overflow: TextOverflow.ellipsis,
                                  style: GoogleFonts.poppins(
                                    fontSize: 12,
                                    fontWeight: FontWeight.w500,
                                    color: const Color(0xFF555555),
                                  ),
                                ),
                              ),
                              const SizedBox(width: 8),
                              Container(
                                padding: const EdgeInsets.symmetric(
                                  horizontal: 10,
                                  vertical: 4,
                                ),
                                decoration: BoxDecoration(
                                  color: const Color(0xFFFFF6D6),
                                  borderRadius: BorderRadius.circular(12),
                                ),
                                child: Text(
                                  '• Payment Due',
                                  style: GoogleFonts.poppins(
                                    fontSize: 11,
                                    fontWeight: FontWeight.w600,
                                    color: const Color(0xFF9A5B00),
                                  ),
                                ),
                              ),
                            ],
                          ),
                          const SizedBox(height: 6),
                          Text(
                            amountText,
                            style: GoogleFonts.poppins(
                              fontSize: 30,
                              fontWeight: FontWeight.w700,
                              color: const Color(0xFF080808),
                            ),
                          ),
                          const Divider(height: 22, color: RiderColors.divider),
                          Row(
                            children: [
                              Container(
                                width: 28,
                                height: 28,
                                decoration: BoxDecoration(
                                  color: const Color(0xFFFAF7E8),
                                  borderRadius: BorderRadius.circular(8),
                                ),
                                alignment: Alignment.center,
                                child: SvgPicture.asset(
                                  'assets/images/multi_order/order_bag.svg',
                                  width: 16,
                                  height: 16,
                                ),
                              ),
                              const SizedBox(width: 10),
                              Expanded(
                                child: Text(
                                  'Order ID: ${batch.id}',
                                  maxLines: 1,
                                  overflow: TextOverflow.ellipsis,
                                  style: GoogleFonts.poppins(
                                    fontSize: 13,
                                    fontWeight: FontWeight.w400,
                                    color: const Color(0xFF555555),
                                  ),
                                ),
                              ),
                            ],
                          ),
                        ],
                      ),
                    ),
                    const SizedBox(height: 14),

                    // Select Payment Method
                    MultiOrderPaymentMethodSelector(
                      selectedMethod: _selectedMethod,
                      cashLeading: SvgPicture.asset(
                        'assets/images/multi_order/payment_cash.svg',
                        width: 22,
                        height: 22,
                      ),
                      upiLeading: SvgPicture.asset(
                        'assets/images/multi_order/payment_upi.svg',
                        width: 22,
                        height: 22,
                      ),
                      onMethodSelected: (method) {
                        setState(() => _selectedMethod = method);
                      },
                    ),
                    const SizedBox(height: 14),

                    // Bill Breakdown Card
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
                          _SummaryRow(
                            label: 'Subtotal',
                            value: '₹${payment.subtotal.toInt()}',
                          ),
                          const SizedBox(height: 8),
                          _SummaryRow(
                            label: 'Delivery fee',
                            value: '₹${payment.deliveryFee.toInt()}',
                          ),
                          const Divider(height: 20, color: RiderColors.divider),
                          _SummaryRow(
                            label: 'Total',
                            value: amountText,
                            isBold: true,
                          ),
                        ],
                      ),
                    ),
                    const SizedBox(height: 20),

                    MultiOrderPrimaryButton(
                      buttonKey: const Key('payment_select_continue_button'),
                      label: 'Continue',
                      onPressed: () {
                        widget.controller.selectPaymentMethod(_selectedMethod);
                      },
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

/// Screen 10 (`paymentProcessing` + Cash): Collect Cash.
class MultiOrderCollectCashView extends StatelessWidget {
  final MultiOrderFlowController controller;

  const MultiOrderCollectCashView({
    super.key,
    required this.controller,
  });

  @override
  Widget build(BuildContext context) {
    final batch = controller.batch;
    final amountText = '₹${batch.paymentSummary.totalAmountDue.toInt()}';

    return Scaffold(
      key: const Key('multi_order_collect_cash_screen'),
      backgroundColor: const Color(0xFFF3F4E5),
      body: SafeArea(
        child: Column(
          children: [
            Padding(
              padding: const EdgeInsets.fromLTRB(16, 10, 16, 0),
              child: MultiOrderHeader(
                title: 'Collect Cash',
                onBack: () => controller.openPaymentSelection(),
              ),
            ),
            Expanded(
              child: SingleChildScrollView(
                physics: const ClampingScrollPhysics(),
                padding: const EdgeInsets.fromLTRB(16, 14, 16, 20),
                child: Column(
                  children: [
                    // Yellow Gradient Amount Card
                    Container(
                      width: double.infinity,
                      padding: const EdgeInsets.all(16),
                      decoration: BoxDecoration(
                        borderRadius: BorderRadius.circular(16),
                        border: Border.all(
                          color: const Color(0x33FFE252),
                          width: 1,
                        ),
                        boxShadow: const [
                          BoxShadow(
                            color: Color(0x0DA09948),
                            blurRadius: 4,
                            offset: Offset(0, 1),
                          ),
                        ],
                        gradient: const LinearGradient(
                          begin: Alignment(-0.85, -0.85),
                          end: Alignment(1.0, 0.85),
                          colors: [
                            Color(0xFFF2DB00),
                            Color(0xFFFCE500),
                            Color(0xFFFFFFFF),
                            Color(0xFFFFC042),
                          ],
                          stops: [0.0, 0.56, 0.78, 1.0],
                        ),
                      ),
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Container(
                            padding: const EdgeInsets.symmetric(
                              horizontal: 10,
                              vertical: 4,
                            ),
                            decoration: BoxDecoration(
                              color: Colors.white.withValues(alpha: 0.9),
                              borderRadius: BorderRadius.circular(12),
                            ),
                            child: Text(
                              '• Amount Due',
                              style: GoogleFonts.poppins(
                                fontSize: 11,
                                fontWeight: FontWeight.w600,
                                color: const Color(0xFF9A5B00),
                              ),
                            ),
                          ),
                          const SizedBox(height: 10),
                          Text(
                            amountText,
                            style: GoogleFonts.poppins(
                              fontSize: 38,
                              fontWeight: FontWeight.w600,
                              color: const Color(0xFF000000),
                            ),
                          ),
                          const SizedBox(height: 8),
                          Container(
                            padding: const EdgeInsets.symmetric(
                              horizontal: 12,
                              vertical: 6,
                            ),
                            decoration: BoxDecoration(
                              color: Colors.white.withValues(alpha: 0.9),
                              borderRadius: BorderRadius.circular(8),
                            ),
                            child: Row(
                              mainAxisSize: MainAxisSize.min,
                              children: [
                                const Icon(
                                  Icons.payments_outlined,
                                  size: 16,
                                  color: Color(0xFF080808),
                                ),
                                const SizedBox(width: 6),
                                Text(
                                  'Cash Payment',
                                  style: GoogleFonts.poppins(
                                    fontSize: 13,
                                    fontWeight: FontWeight.w500,
                                    color: const Color(0xFF080808),
                                  ),
                                ),
                              ],
                            ),
                          ),
                        ],
                      ),
                    ),
                    const SizedBox(height: 12),

                    // Collect cash from customer card
                    Container(
                      width: double.infinity,
                      padding: const EdgeInsets.all(14),
                      decoration: BoxDecoration(
                        color: RiderColors.surface,
                        borderRadius: BorderRadius.circular(14),
                      ),
                      child: Row(
                        children: [
                          Container(
                            width: 44,
                            height: 44,
                            decoration: BoxDecoration(
                              color: const Color(0xFFFFF8EC),
                              borderRadius: BorderRadius.circular(12),
                            ),
                            alignment: Alignment.center,
                            child: SvgPicture.asset(
                              'assets/images/multi_order/payment_clock.svg',
                              width: 26,
                              height: 26,
                            ),
                          ),
                          const SizedBox(width: 12),
                          Expanded(
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                Text(
                                  'Collect cash from customer',
                                  style: GoogleFonts.poppins(
                                    fontSize: 13.5,
                                    fontWeight: FontWeight.w500,
                                    color: const Color(0xFF080808),
                                  ),
                                ),
                                Text(
                                  'Ask the customer for $amountText in cash',
                                  style: GoogleFonts.poppins(
                                    fontSize: 12,
                                    fontWeight: FontWeight.w400,
                                    color: const Color(0xFF555555),
                                  ),
                                ),
                              ],
                            ),
                          ),
                        ],
                      ),
                    ),
                    const SizedBox(height: 12),

                    // Payment Method Selector (allows switching live to UPI)
                    MultiOrderPaymentMethodSelector(
                      selectedMethod: PaymentMethod.cash,
                      cashLeading: SvgPicture.asset(
                        'assets/images/multi_order/payment_cash.svg',
                        width: 22,
                        height: 22,
                      ),
                      upiLeading: SvgPicture.asset(
                        'assets/images/multi_order/payment_upi.svg',
                        width: 22,
                        height: 22,
                      ),
                      onMethodSelected: (method) {
                        if (method == PaymentMethod.upi) {
                          controller.selectPaymentMethod(PaymentMethod.upi);
                        }
                      },
                    ),
                    const SizedBox(height: 12),

                    // Summary Card
                    Container(
                      width: double.infinity,
                      padding: const EdgeInsets.all(14),
                      decoration: BoxDecoration(
                        color: RiderColors.surface,
                        borderRadius: BorderRadius.circular(14),
                      ),
                      child: Column(
                        children: [
                          _SummaryRow(
                            label: 'Order ID',
                            value: batch.id,
                            isBold: true,
                          ),
                          const SizedBox(height: 8),
                          const _SummaryRow(
                            label: 'Payment method',
                            value: 'Cash',
                            isBold: true,
                          ),
                        ],
                      ),
                    ),
                    const SizedBox(height: 12),

                    // Info Banner
                    Container(
                      width: double.infinity,
                      padding: const EdgeInsets.all(12),
                      decoration: BoxDecoration(
                        color: const Color(0xFFFAEDBE),
                        borderRadius: BorderRadius.circular(12),
                      ),
                      child: Row(
                        children: [
                          Container(
                            width: 30,
                            height: 30,
                            decoration: BoxDecoration(
                              color: Colors.white,
                              borderRadius: BorderRadius.circular(8),
                            ),
                            alignment: Alignment.center,
                            child: const Icon(
                              Icons.info_outline,
                              size: 18,
                              color: Color(0xFF9A5B00),
                            ),
                          ),
                          const SizedBox(width: 10),
                          Expanded(
                            child: Text(
                              'Please collect the full amount from customer.',
                              style: GoogleFonts.poppins(
                                fontSize: 12.5,
                                fontWeight: FontWeight.w400,
                                color: const Color(0xFF080808),
                              ),
                            ),
                          ),
                        ],
                      ),
                    ),
                    const SizedBox(height: 16),

                    MultiOrderPrimaryButton(
                      buttonKey: const Key('cash_received_button'),
                      label: 'Cash Received',
                      onPressed: () => controller.confirmPayment(),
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

/// Screen 11 (`paymentProcessing` + UPI): Scan to Pay QR.
class MultiOrderUpiQrView extends StatelessWidget {
  final MultiOrderFlowController controller;

  const MultiOrderUpiQrView({
    super.key,
    required this.controller,
  });

  @override
  Widget build(BuildContext context) {
    final batch = controller.batch;
    final amountText = '₹${batch.paymentSummary.totalAmountDue.toInt()}';

    return Scaffold(
      key: const Key('multi_order_upi_qr_screen'),
      backgroundColor: const Color(0xFFF3F4E5),
      body: SafeArea(
        child: Column(
          children: [
            Padding(
              padding: const EdgeInsets.fromLTRB(16, 10, 16, 0),
              child: MultiOrderHeader(
                title: 'UPI',
                onBack: () => controller.openPaymentSelection(),
              ),
            ),
            Expanded(
              child: SingleChildScrollView(
                physics: const ClampingScrollPhysics(),
                padding: const EdgeInsets.fromLTRB(16, 14, 16, 20),
                child: Column(
                  children: [
                    // Amount To Pay Card
                    Container(
                      width: double.infinity,
                      padding: const EdgeInsets.all(16),
                      decoration: BoxDecoration(
                        color: RiderColors.surface,
                        borderRadius: BorderRadius.circular(14),
                      ),
                      child: Row(
                        mainAxisAlignment: MainAxisAlignment.spaceBetween,
                        children: [
                          Expanded(
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                Text(
                                  'AMOUNT TO PAY',
                                  maxLines: 1,
                                  overflow: TextOverflow.ellipsis,
                                  style: GoogleFonts.poppins(
                                    fontSize: 12,
                                    fontWeight: FontWeight.w400,
                                    color: const Color(0xFF555555),
                                  ),
                                ),
                                const SizedBox(height: 4),
                                Text(
                                  amountText,
                                  style: GoogleFonts.poppins(
                                    fontSize: 28,
                                    fontWeight: FontWeight.w700,
                                    color: const Color(0xFF000000),
                                  ),
                                ),
                              ],
                            ),
                          ),
                          const SizedBox(width: 8),
                          Container(
                            padding: const EdgeInsets.symmetric(
                              horizontal: 10,
                              vertical: 5,
                            ),
                            decoration: BoxDecoration(
                              color: const Color(0xFFEAF0FF),
                              borderRadius: BorderRadius.circular(8),
                            ),
                            child: Row(
                              mainAxisSize: MainAxisSize.min,
                              children: [
                                SvgPicture.asset(
                                  'assets/images/multi_order/payment_upi.svg',
                                  width: 16,
                                  height: 16,
                                ),
                                const SizedBox(width: 6),
                                Text(
                                  'UPI',
                                  style: GoogleFonts.poppins(
                                    fontSize: 12,
                                    fontWeight: FontWeight.w600,
                                    color: const Color(0xFF2557FF),
                                  ),
                                ),
                              ],
                            ),
                          ),
                        ],
                      ),
                    ),
                    const SizedBox(height: 14),

                    // QR Card
                    Container(
                      width: double.infinity,
                      padding: const EdgeInsets.all(18),
                      decoration: BoxDecoration(
                        color: RiderColors.surface,
                        borderRadius: BorderRadius.circular(14),
                      ),
                      child: Column(
                        children: [
                          Text(
                            'Scan to Pay',
                            style: GoogleFonts.poppins(
                              fontSize: 14,
                              fontWeight: FontWeight.w500,
                              color: const Color(0xFF333333),
                            ),
                          ),
                          const SizedBox(height: 14),
                          Container(
                            padding: const EdgeInsets.all(10),
                            decoration: BoxDecoration(
                              color: Colors.white,
                              borderRadius: BorderRadius.circular(14),
                              boxShadow: const [
                                BoxShadow(
                                  color: Color(0x14000000),
                                  blurRadius: 10,
                                  offset: Offset(0, 2),
                                ),
                              ],
                            ),
                            child: Image.asset(
                              'assets/images/multi_order/multi_order_upi_qr.png',
                              width: 168,
                              height: 168,
                              fit: BoxFit.contain,
                            ),
                          ),
                          const SizedBox(height: 14),
                          Text(
                            'Ask the customer to scan and pay $amountText',
                            textAlign: TextAlign.center,
                            style: GoogleFonts.poppins(
                              fontSize: 13.5,
                              fontWeight: FontWeight.w400,
                              color: const Color(0xFF333333),
                            ),
                          ),
                          const SizedBox(height: 4),
                          Text(
                            'UPI ID: Fillcarts@upi',
                            style: GoogleFonts.poppins(
                              fontSize: 12,
                              fontWeight: FontWeight.w400,
                              color: const Color(0xFF555555),
                            ),
                          ),
                        ],
                      ),
                    ),
                    const SizedBox(height: 12),

                    // Waiting status card
                    Container(
                      width: double.infinity,
                      padding: const EdgeInsets.symmetric(
                        horizontal: 14,
                        vertical: 12,
                      ),
                      decoration: BoxDecoration(
                        color: RiderColors.surface,
                        borderRadius: BorderRadius.circular(14),
                      ),
                      child: Row(
                        children: [
                          const SizedBox(
                            width: 28,
                            height: 28,
                            child: CircularProgressIndicator(
                              strokeWidth: 3,
                              backgroundColor: Color(0xFFF3F4F6),
                              valueColor: AlwaysStoppedAnimation<Color>(
                                Color(0xFFEF4444),
                              ),
                            ),
                          ),
                          const SizedBox(width: 14),
                          Expanded(
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                Text(
                                  'Waiting for payment..',
                                  maxLines: 1,
                                  overflow: TextOverflow.ellipsis,
                                  style: GoogleFonts.poppins(
                                    fontSize: 14,
                                    fontWeight: FontWeight.w500,
                                    color: const Color(0xFF000000),
                                  ),
                                ),
                                Text(
                                  'Keep this screen open',
                                  maxLines: 1,
                                  overflow: TextOverflow.ellipsis,
                                  style: GoogleFonts.poppins(
                                    fontSize: 12,
                                    fontWeight: FontWeight.w400,
                                    color: const Color(0xFF555555),
                                  ),
                                ),
                              ],
                            ),
                          ),
                        ],
                      ),
                    ),
                    const SizedBox(height: 12),

                    // Simulate Payment Received button
                    SizedBox(
                      width: double.infinity,
                      height: 48,
                      child: OutlinedButton(
                        key: const Key('simulate_upi_payment_button'),
                        onPressed: () => controller.confirmPayment(),
                        style: OutlinedButton.styleFrom(
                          backgroundColor: Colors.white,
                          side: const BorderSide(
                            color: Color(0xFFD4D4D8),
                            width: 1,
                          ),
                          shape: RoundedRectangleBorder(
                            borderRadius: BorderRadius.circular(12),
                          ),
                        ),
                        child: Row(
                          mainAxisAlignment: MainAxisAlignment.center,
                          children: [
                            Flexible(
                              child: Text(
                                'Simulate Payment Received',
                                maxLines: 1,
                                overflow: TextOverflow.ellipsis,
                                style: GoogleFonts.poppins(
                                  fontSize: 14,
                                  fontWeight: FontWeight.w500,
                                  color: const Color(0xFF080808),
                                ),
                              ),
                            ),
                            const SizedBox(width: 8),
                            const Icon(
                              Icons.arrow_forward,
                              size: 18,
                              color: Color(0xFF080808),
                            ),
                          ],
                        ),
                      ),
                    ),
                    const SizedBox(height: 12),

                    TextButton(
                      key: const Key('change_payment_method_button'),
                      onPressed: () => controller.openPaymentSelection(),
                      child: Text(
                        'Change Payment Method',
                        style: GoogleFonts.poppins(
                          fontSize: 13.5,
                          fontWeight: FontWeight.w500,
                          color: const Color(0xFFEF4444),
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

class _SummaryRow extends StatelessWidget {
  final String label;
  final String value;
  final bool isBold;

  const _SummaryRow({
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
              fontWeight: isBold ? FontWeight.w600 : FontWeight.w400,
              color: const Color(0xFF080808),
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
