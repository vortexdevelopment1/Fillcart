import 'package:flutter/material.dart';
import 'package:flutter_svg/flutter_svg.dart';
import 'package:go_router/go_router.dart';
import 'package:google_fonts/google_fonts.dart';

import '../../../../shared/constants/rider_colors.dart';
import '../../controllers/multi_order_flow_controller.dart';
import '../../domain/models/sub_order.dart';
import '../widgets/multi_order_contact_card.dart';
import '../widgets/multi_order_header.dart';
import '../widgets/multi_order_order_id_card.dart';
import '../widgets/multi_order_otp_box_row.dart';
import '../widgets/multi_order_status_toast.dart';
import '../widgets/multi_order_swipe_button.dart';

/// Shared pickup verification screen covering:
/// - Screen 3 (`pickup1Verify`)
/// - Screen 5 (`pickup2Verify`)
/// - Screen 7 (`pickup3Verify`)
class MultiOrderPickupVerifyView extends StatefulWidget {
  final MultiOrderFlowController controller;
  final SubOrder subOrder;

  const MultiOrderPickupVerifyView({
    super.key,
    required this.controller,
    required this.subOrder,
  });

  @override
  State<MultiOrderPickupVerifyView> createState() =>
      _MultiOrderPickupVerifyViewState();
}

class _MultiOrderPickupVerifyViewState
    extends State<MultiOrderPickupVerifyView> {
  String _enteredOtp = '';
  String? _errorText;

  @override
  void didUpdateWidget(covariant MultiOrderPickupVerifyView oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (oldWidget.subOrder.sequenceNumber != widget.subOrder.sequenceNumber) {
      _enteredOtp = '';
      _errorText = null;
    }
  }

  String _arrivedToastMessage(int seq) {
    switch (seq) {
      case 1:
        return 'Arrived at Restaurant';
      case 2:
        return 'Arrived at Grocery Shop';
      default:
        return 'Arrived at Store';
    }
  }

  void _showMessage(String message) {
    ScaffoldMessenger.of(context)
      ..hideCurrentSnackBar()
      ..showSnackBar(SnackBar(content: Text(message)));
  }

  void _handleConfirmPickup() {
    final seq = widget.subOrder.sequenceNumber;
    final verified = widget.controller.verifyPickup(seq, _enteredOtp);
    if (!verified) {
      final err = widget.controller.lastErrorMessage ??
          'Unable to verify pickup.';
      final hint = err.contains('Incorrect OTP')
          ? '$err (Demo OTP: ${widget.subOrder.pickupOtp})'
          : err;
      setState(() => _errorText = hint);
      _showMessage(hint);
      return;
    }

    setState(() => _errorText = null);
    if (seq < widget.controller.batch.totalOrders) {
      widget.controller.startPickup(seq + 1);
    } else {
      widget.controller.startDelivery();
    }
  }

  @override
  Widget build(BuildContext context) {
    final subOrder = widget.subOrder;
    final seq = subOrder.sequenceNumber;

    return Scaffold(
      key: Key('multi_order_pickup_${seq}_verify_screen'),
      backgroundColor: const Color(0xFFF3F4E5),
      body: SafeArea(
        child: Column(
          children: [
            Padding(
              padding: const EdgeInsets.fromLTRB(16, 10, 16, 0),
              child: MultiOrderHeader(
                title: 'Pickup Orders',
                onBack: () => context.go('/home'),
              ),
            ),
            Expanded(
              child: SingleChildScrollView(
                physics: const ClampingScrollPhysics(),
                padding: const EdgeInsets.fromLTRB(16, 12, 16, 20),
                child: Column(
                  children: [
                    MultiOrderStatusToast(
                      message: _arrivedToastMessage(seq),
                    ),
                    const SizedBox(height: 12),

                    // Order ID Card
                    MultiOrderOrderIdCard(
                      orderId: subOrder.id,
                      trailingIcon: SvgPicture.asset(
                        'assets/images/multi_order/order_bag.svg',
                        width: 20,
                        height: 20,
                      ),
                    ),
                    const SizedBox(height: 12),

                    // Merchant Contact Card
                    MultiOrderContactCard(
                      label: 'Pickup from',
                      name: subOrder.merchantName,
                      address: subOrder.merchantAddress,
                      callButtonKey: const Key('pickup_merchant_call_button'),
                      onCall: () => _showMessage(
                        'Calling ${subOrder.merchantName} (${subOrder.merchantPhone ?? ""})...',
                      ),
                    ),
                    const SizedBox(height: 12),

                    // Verify Pickup with OTP Card
                    _CardContainer(
                      child: Column(
                        children: [
                          Text(
                            'Verify Pickup with OTP',
                            style: GoogleFonts.poppins(
                              fontSize: 13,
                              fontWeight: FontWeight.w500,
                              color: const Color(0xFF080808),
                            ),
                          ),
                          const SizedBox(height: 12),
                          MultiOrderOtpBoxRow(
                            key: ValueKey('pickup_otp_row_$seq'),
                            length: 4,
                            errorText: _errorText,
                            onChanged: (otp) {
                              _enteredOtp = otp;
                              if (_errorText != null) {
                                setState(() => _errorText = null);
                              }
                            },
                          ),
                        ],
                      ),
                    ),
                    const SizedBox(height: 12),

                    // Pickup Items Card
                    _CardContainer(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Row(
                            mainAxisAlignment: MainAxisAlignment.spaceBetween,
                            children: [
                              Column(
                                crossAxisAlignment: CrossAxisAlignment.start,
                                children: [
                                  Text(
                                    'Pickup items',
                                    style: GoogleFonts.poppins(
                                      fontSize: 12,
                                      fontWeight: FontWeight.w400,
                                      color: const Color(0xFF555555),
                                    ),
                                  ),
                                  const SizedBox(height: 2),
                                  Text(
                                    '${subOrder.totalItemsCount} items',
                                    style: GoogleFonts.poppins(
                                      fontSize: 15,
                                      fontWeight: FontWeight.w600,
                                      color: const Color(0xFF080808),
                                    ),
                                  ),
                                ],
                              ),
                              Container(
                                width: 38,
                                height: 38,
                                decoration: BoxDecoration(
                                  color: const Color(0xFFFAF7E8),
                                  borderRadius: BorderRadius.circular(10),
                                ),
                                alignment: Alignment.center,
                                child: const Icon(
                                  Icons.receipt_long_outlined,
                                  size: 20,
                                  color: Color(0xFF080808),
                                ),
                              ),
                            ],
                          ),
                          const SizedBox(height: 10),
                          ...subOrder.items.map(
                            (item) => Padding(
                              padding: const EdgeInsets.only(bottom: 6),
                              child: Row(
                                children: [
                                  SizedBox(
                                    width: 28,
                                    child: Text(
                                      '${item.quantity}x',
                                      style: GoogleFonts.poppins(
                                        fontSize: 13,
                                        fontWeight: FontWeight.w500,
                                        color: const Color(0xFF080808),
                                      ),
                                    ),
                                  ),
                                  Expanded(
                                    child: Text(
                                      item.name,
                                      style: GoogleFonts.poppins(
                                        fontSize: 13,
                                        fontWeight: FontWeight.w500,
                                        color: const Color(0xFF080808),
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
                    const SizedBox(height: 12),

                    // Before you pick up (3 Safety Checkboxes)
                    _CardContainer(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(
                            'Before you pick up',
                            style: GoogleFonts.poppins(
                              fontSize: 15,
                              fontWeight: FontWeight.w500,
                              color: const Color(0xFF080808),
                            ),
                          ),
                          const SizedBox(height: 8),
                          _SafetyCheckboxRow(
                            checkboxKey: const Key('safety_check_order_id'),
                            label: 'Check order ID',
                            checked: subOrder.isOrderIdChecked,
                            onTap: () => widget.controller.toggleSafetyCheck(
                              subOrder.id,
                              MultiOrderSafetyCheckType.orderIdChecked,
                            ),
                          ),
                          _SafetyCheckboxRow(
                            checkboxKey:
                                const Key('safety_check_customer_details'),
                            label: 'Verify customer details',
                            checked: subOrder.isCustomerDetailsChecked,
                            onTap: () => widget.controller.toggleSafetyCheck(
                              subOrder.id,
                              MultiOrderSafetyCheckType.customerDetailsChecked,
                            ),
                          ),
                          _SafetyCheckboxRow(
                            checkboxKey: const Key('safety_check_all_items'),
                            label: 'Collect all items',
                            checked: subOrder.isAllItemsCollected,
                            onTap: () => widget.controller.toggleSafetyCheck(
                              subOrder.id,
                              MultiOrderSafetyCheckType.allItemsCollected,
                            ),
                          ),
                        ],
                      ),
                    ),
                    const SizedBox(height: 12),

                    // Instructions Card
                    _CardContainer(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(
                            'Instructions',
                            style: GoogleFonts.poppins(
                              fontSize: 15,
                              fontWeight: FontWeight.w600,
                              color: const Color(0xFFC4B300),
                            ),
                          ),
                          const SizedBox(height: 6),
                          Text(
                            subOrder.merchantInstructions ??
                                'Please collect the order and confirm to start delivery.',
                            style: GoogleFonts.poppins(
                              fontSize: 13,
                              fontWeight: FontWeight.w400,
                              height: 1.4,
                              color: const Color(0xFF555555),
                            ),
                          ),
                        ],
                      ),
                    ),
                  ],
                ),
              ),
            ),

            // Sticky Bottom Confirm Pickup Swipe Action
            Container(
              width: double.infinity,
              color: const Color(0xFFF3F4E5),
              padding: const EdgeInsets.fromLTRB(16, 8, 16, 8),
              child: Column(
                mainAxisSize: MainAxisSize.min,
                children: [
                  MultiOrderSwipeButton(
                    buttonKey: const Key('multi_order_confirm_pickup_swipe'),
                    label: 'Confirm Pickup',
                    onSwipeComplete: _handleConfirmPickup,
                  ),
                  TextButton(
                    onPressed: () => _showMessage(
                      'Pickup support notified for ${subOrder.id} (Demo OTP: ${subOrder.pickupOtp}).',
                    ),
                    child: Text(
                      'Problem at pickup?',
                      style: GoogleFonts.poppins(
                        fontSize: 12.5,
                        fontWeight: FontWeight.w500,
                        color: const Color(0xFF5C1D1D),
                      ),
                    ),
                  ),
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }
}

class _CardContainer extends StatelessWidget {
  final Widget child;

  const _CardContainer({required this.child});

  @override
  Widget build(BuildContext context) {
    return Container(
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
      child: child,
    );
  }
}

class _SafetyCheckboxRow extends StatelessWidget {
  final Key checkboxKey;
  final String label;
  final bool checked;
  final VoidCallback onTap;

  const _SafetyCheckboxRow({
    required this.checkboxKey,
    required this.label,
    required this.checked,
    required this.onTap,
  });

  @override
  Widget build(BuildContext context) {
    return InkWell(
      key: checkboxKey,
      onTap: onTap,
      borderRadius: BorderRadius.circular(8),
      child: Padding(
        padding: const EdgeInsets.symmetric(vertical: 6),
        child: Row(
          children: [
            Container(
              width: 20,
              height: 20,
              decoration: BoxDecoration(
                color: checked ? const Color(0xFF0A160B) : Colors.white,
                borderRadius: BorderRadius.circular(5),
                border: Border.all(
                  color: checked
                      ? const Color(0xFF0A160B)
                      : const Color(0xFF666666),
                  width: 1.5,
                ),
              ),
              child: checked
                  ? const Icon(
                      Icons.check,
                      size: 14,
                      color: Colors.white,
                    )
                  : null,
            ),
            const SizedBox(width: 12),
            Expanded(
              child: Text(
                label,
                style: GoogleFonts.poppins(
                  fontSize: 13.5,
                  fontWeight: FontWeight.w400,
                  color: const Color(0xFF080808),
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }
}
