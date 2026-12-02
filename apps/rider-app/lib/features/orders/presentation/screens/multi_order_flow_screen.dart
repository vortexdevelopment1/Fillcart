import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';

import '../../domain/models/multi_order_batch.dart';
import '../../domain/models/payment_summary.dart';
import '../widgets/multi_order_controller_scope.dart';
import '../widgets/order_cancelled_dialog.dart';
import 'multi_order_completion_views.dart';
import 'multi_order_payment_views.dart';
import 'multi_order_pickup_verify_view.dart';
import 'multi_order_route_views.dart';

/// Top-level coordinator screen for `/multi-order` rendering Screens 2..14
/// directly from [MultiOrderFlowController.batch.currentStep].
///
/// If opened directly before the pending assignment on Home has been accepted
/// (`currentStep == MultiOrderStep.batchAssigned`), redirects back to `/home`
/// so the 7-second Multi-Order Accept screen always appears first.
class MultiOrderFlowScreen extends StatefulWidget {
  final bool singleOrderDemo;

  const MultiOrderFlowScreen({
    super.key,
    this.singleOrderDemo = false,
  });

  @override
  State<MultiOrderFlowScreen> createState() => _MultiOrderFlowScreenState();
}

class _MultiOrderFlowScreenState extends State<MultiOrderFlowScreen> {
  bool _redirectedToHome = false;
  bool _initializedSingleOrder = false;
  bool _shownCancelledDialog = false;

  @override
  Widget build(BuildContext context) {
    final controller = MultiOrderControllerScope.of(context);

    if (!controller.isRestored) {
      return const Scaffold(
        backgroundColor: Color(0xFFF3F4E5),
        body: Center(child: CircularProgressIndicator()),
      );
    }

    if (widget.singleOrderDemo &&
        !_initializedSingleOrder &&
        controller.batch.currentStep == MultiOrderStep.batchAssigned) {
      _initializedSingleOrder = true;
      WidgetsBinding.instance.addPostFrameCallback((_) {
        if (!mounted) return;
        controller.startSingleOrderDemo();
        context.go('/home');
      });
      return const Scaffold(
        backgroundColor: Color(0xFFF3F4E5),
        body: Center(child: CircularProgressIndicator()),
      );
    }

    final batch = controller.batch;

    if (batch.currentStep == MultiOrderStep.batchAssigned) {
      if (!_redirectedToHome) {
        _redirectedToHome = true;
        WidgetsBinding.instance.addPostFrameCallback((_) {
          if (mounted) {
            context.go('/home');
          }
        });
      }
      return const Scaffold(
        backgroundColor: Color(0xFFF3F4E5),
        body: Center(child: CircularProgressIndicator()),
      );
    }

    _redirectedToHome = false;

    if (batch.batchStatus == MultiOrderBatchStatus.cancelled &&
        !_shownCancelledDialog) {
      _shownCancelledDialog = true;
      WidgetsBinding.instance.addPostFrameCallback((_) {
        if (!mounted) return;
        showOrderCancelledDialog(
          context,
          onConfirm: () {
            if (mounted) {
              context.go('/home');
            }
          },
        );
      });
    } else if (batch.batchStatus != MultiOrderBatchStatus.cancelled) {
      _shownCancelledDialog = false;
    }

    switch (batch.currentStep) {
      case MultiOrderStep.pickup1Route:
      case MultiOrderStep.pickup2Route:
      case MultiOrderStep.pickup3Route:
        return MultiOrderRouteView(
          controller: controller,
          isDelivery: false,
        );

      case MultiOrderStep.pickup1Verify:
      case MultiOrderStep.pickup2Verify:
      case MultiOrderStep.pickup3Verify:
        final subOrder =
            controller.currentSubOrder ?? batch.subOrders.first;
        return MultiOrderPickupVerifyView(
          controller: controller,
          subOrder: subOrder,
        );

      case MultiOrderStep.deliveryRoute:
      case MultiOrderStep.arriveAtCustomer:
        return MultiOrderRouteView(
          controller: controller,
          isDelivery: true,
        );

      case MultiOrderStep.paymentSelect:
        return MultiOrderCollectPaymentView(controller: controller);

      case MultiOrderStep.paymentProcessing:
        return batch.paymentSummary.paymentMethod == PaymentMethod.upi
            ? MultiOrderUpiQrView(controller: controller)
            : MultiOrderCollectCashView(controller: controller);

      case MultiOrderStep.paymentConfirm:
        return MultiOrderPaymentReceivedView(controller: controller);

      case MultiOrderStep.deliveryOtpVerify:
        return MultiOrderDeliveryOtpView(controller: controller);

      case MultiOrderStep.deliveryComplete:
        return MultiOrderDeliveryCompletedView(controller: controller);

      case MultiOrderStep.batchAssigned:
        return const Scaffold(
          backgroundColor: Color(0xFFF3F4E5),
        );
    }
  }
}
