import 'package:flutter/material.dart';
import 'package:flutter_svg/flutter_svg.dart';
import 'package:go_router/go_router.dart';
import 'package:google_fonts/google_fonts.dart';

import '../../controllers/multi_order_flow_controller.dart';
import '../../domain/models/multi_order_batch.dart';
import '../widgets/multi_order_contact_card.dart';
import '../widgets/multi_order_header.dart';
import '../widgets/multi_order_status_toast.dart';
import '../widgets/multi_order_stop_timeline_card.dart';
import '../widgets/multi_order_swipe_button.dart';

/// Shared map + bottom sheet route screen covering:
/// - Screen 2 (`pickup1Route`)
/// - Screen 4 (`pickup2Route`)
/// - Screen 6 (`pickup3Route`)
/// - Screen 8 (`deliveryRoute` & `arriveAtCustomer`)
class MultiOrderRouteView extends StatelessWidget {
  final MultiOrderFlowController controller;
  final bool isDelivery;

  const MultiOrderRouteView({
    super.key,
    required this.controller,
    required this.isDelivery,
  });

  List<MultiOrderStopNode> _buildStops(MultiOrderBatch batch) {
    final stops = batch.subOrders;
    final seq = batch.currentPickupSequence;

    if (isDelivery) {
      final lastPickup = stops.last;
      return [
        MultiOrderStopNode(
          tag: 'Pickup ${lastPickup.sequenceNumber}',
          title: lastPickup.merchantName,
          subtitle: lastPickup.merchantAddress,
        ),
        MultiOrderStopNode(
          tag: 'Drop',
          title: batch.customerName,
          subtitle: '${batch.deliveryAddress} · ${batch.totalDistanceKm} Km',
          isDropOff: true,
        ),
      ];
    }

    if (seq == 1 && stops.length >= 2) {
      return [
        MultiOrderStopNode(
          tag: 'Pickup 1',
          title: stops[0].merchantName,
          subtitle: '${stops[0].merchantAddress} · 0 Km',
        ),
        MultiOrderStopNode(
          tag: 'Pickup 2',
          title: stops[1].merchantName,
          subtitle: '${stops[1].merchantAddress} · 1.2 km away',
        ),
      ];
    }

    if (seq == 2 && stops.length >= 3) {
      return [
        MultiOrderStopNode(
          tag: 'Pickup 2',
          title: stops[1].merchantName,
          subtitle: '${stops[1].merchantAddress} · 1.2 km',
        ),
        MultiOrderStopNode(
          tag: 'Pickup 3',
          title: stops[2].merchantName,
          subtitle: '${stops[2].merchantAddress} · 6.1 km',
        ),
      ];
    }

    final stop3 = stops.last;
    return [
      MultiOrderStopNode(
        tag: 'Pickup ${stop3.sequenceNumber}',
        title: stop3.merchantName,
        subtitle: stop3.merchantAddress,
      ),
      MultiOrderStopNode(
        tag: 'Deliver to',
        title: batch.customerName,
        subtitle: '${batch.deliveryAddress} · ${batch.totalDistanceKm} km',
        isDropOff: true,
      ),
    ];
  }

  void _showMessage(BuildContext context, String message) {
    ScaffoldMessenger.of(context)
      ..hideCurrentSnackBar()
      ..showSnackBar(SnackBar(content: Text(message)));
  }

  void _handleSwipe(BuildContext context) {
    final batch = controller.batch;
    bool ok;
    if (isDelivery) {
      if (batch.currentStep == MultiOrderStep.deliveryRoute) {
        ok = controller.arriveAtCustomer();
        if (ok) {
          ok = controller.openPaymentSelection();
        }
      } else {
        ok = controller.openPaymentSelection();
      }
    } else {
      ok = controller.arriveAtPickup(batch.currentPickupSequence);
    }

    if (!ok && controller.lastErrorMessage != null) {
      _showMessage(context, controller.lastErrorMessage!);
    }
  }

  @override
  Widget build(BuildContext context) {
    final batch = controller.batch;
    final headerTitle = isDelivery ? 'Completed Delivery' : 'Order Details';
    final toastMessage = !isDelivery && batch.currentPickupSequence == 1
        ? 'Order accepted successfully'
        : 'Order Pickup Successfully';
    final swipeLabel = isDelivery ? 'Confirm delivery' : "I've Arrived at Store";

    return Scaffold(
      key: Key(
        isDelivery
            ? 'multi_order_delivery_route_screen'
            : 'multi_order_pickup_${batch.currentPickupSequence}_route_screen',
      ),
      backgroundColor: const Color(0xFFF3F4E5),
      body: Column(
        children: [
          // Top Map Section with Header, Toast & Google Maps pill
          SizedBox(
            height: 330,
            width: double.infinity,
            child: Stack(
              fit: StackFit.expand,
              children: [
                Image.asset(
                  'assets/images/multi_order/multi_order_route_map.png',
                  fit: BoxFit.cover,
                ),
                Positioned(
                  top: 0,
                  left: 0,
                  right: 0,
                  child: SafeArea(
                    bottom: false,
                    child: Padding(
                      padding: const EdgeInsets.fromLTRB(16, 8, 16, 0),
                      child: Column(
                        mainAxisSize: MainAxisSize.min,
                        children: [
                          MultiOrderHeader(
                            title: headerTitle,
                            onBack: () => context.go('/home'),
                          ),
                          const SizedBox(height: 10),
                          MultiOrderStatusToast(message: toastMessage),
                        ],
                      ),
                    ),
                  ),
                ),
                Positioned(
                  right: 16,
                  bottom: 16,
                  child: InkWell(
                    key: const Key('multi_order_open_maps_button'),
                    onTap: () => _showMessage(
                      context,
                      'Opening navigation to ${isDelivery ? batch.customerName : (controller.currentSubOrder?.merchantName ?? "pickup stop")}...',
                    ),
                    borderRadius: BorderRadius.circular(10),
                    child: Container(
                      padding: const EdgeInsets.symmetric(
                        horizontal: 14,
                        vertical: 10,
                      ),
                      decoration: BoxDecoration(
                        color: const Color(0xFF000000),
                        borderRadius: BorderRadius.circular(10),
                        boxShadow: const [
                          BoxShadow(
                            color: Color(0x29000000),
                            blurRadius: 6,
                            offset: Offset(0, 2),
                          ),
                        ],
                      ),
                      child: Row(
                        mainAxisSize: MainAxisSize.min,
                        children: [
                          SvgPicture.asset(
                            'assets/images/multi_order/google_maps_pin.svg',
                            width: 18,
                            height: 18,
                          ),
                          const SizedBox(width: 8),
                          Text(
                            'Open in Google Map',
                            style: GoogleFonts.poppins(
                              fontSize: 13,
                              fontWeight: FontWeight.w500,
                              color: Colors.white,
                            ),
                          ),
                        ],
                      ),
                    ),
                  ),
                ),
              ],
            ),
          ),

          // Scrollable Cream Details & Action Section
          Expanded(
            child: SingleChildScrollView(
              physics: const ClampingScrollPhysics(),
              padding: const EdgeInsets.fromLTRB(16, 14, 16, 20),
              child: Column(
                children: [
                  if (isDelivery) ...[
                    MultiOrderContactCard(
                      label: 'Customer details',
                      name: batch.customerName,
                      address: batch.deliveryAddress,
                      onCall: () => _showMessage(
                        context,
                        'Calling ${batch.customerName} (${batch.customerPhone})...',
                      ),
                    ),
                    const SizedBox(height: 12),
                  ],
                  MultiOrderStopTimelineCard(
                    orderId: batch.id,
                    statusBadge: 'New',
                    expectedEarningText:
                        '₹${batch.totalRiderEarnings.toInt()}',
                    stops: _buildStops(batch),
                    etaText: '20 mins',
                    paymentLabel: 'Cash On delivery',
                  ),
                  const SizedBox(height: 14),
                  MultiOrderSwipeButton(
                    buttonKey: Key(
                      isDelivery
                          ? 'multi_order_confirm_delivery_swipe'
                          : 'multi_order_arrived_store_swipe',
                    ),
                    label: swipeLabel,
                    onSwipeComplete: () => _handleSwipe(context),
                  ),
                  if (!isDelivery) ...[
                    const SizedBox(height: 12),
                    MultiOrderContactCard(
                      label: 'Customer details',
                      name: batch.customerName,
                      address: batch.deliveryAddress,
                      onCall: () => _showMessage(
                        context,
                        'Calling ${batch.customerName} (${batch.customerPhone})...',
                      ),
                    ),
                  ],
                ],
              ),
            ),
          ),
        ],
      ),
    );
  }
}
