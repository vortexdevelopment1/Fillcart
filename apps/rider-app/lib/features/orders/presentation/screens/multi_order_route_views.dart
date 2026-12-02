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
    final isSingleOrder = batch.totalOrders == 1;

    if (isSingleOrder) {
      final pickup = stops.first;
      return [
        MultiOrderStopNode(
          tag: 'Pickup From',
          title: pickup.merchantName,
          subtitle: 'Vijay Nagar, Indore · 0 Km',
        ),
        MultiOrderStopNode(
          tag: 'Deliver to',
          title: batch.deliveryAddress,
          subtitle: '${batch.totalDistanceKm} km away',
          isDropOff: true,
        ),
      ];
    }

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
    final isSingleOrder = batch.totalOrders == 1;
    final headerTitle = isDelivery ? 'Completed Delivery' : 'Order Details';
    final toastMessage = isSingleOrder
        ? (isDelivery
            ? "You're almost done!"
            : 'Order accepted successfully')
        : (!isDelivery && batch.currentPickupSequence == 1
            ? 'Order accepted successfully'
            : 'Order Pickup Successfully');
    final swipeLabel = isSingleOrder
        ? (isDelivery ? 'Confirm Delivery' : "I've Arrived at Restaurant")
        : (isDelivery ? 'Confirm delivery' : "I've Arrived at Store");

    return Scaffold(
      key: Key(
        isDelivery
            ? 'multi_order_delivery_route_screen'
            : 'multi_order_pickup_${batch.currentPickupSequence}_route_screen',
      ),
      backgroundColor: const Color(0xFFF3F4E5),
      body: Stack(
        children: [
          // Top Zoomable Map Section with Header, Toast & Google Maps pill
          Positioned(
            top: 0,
            left: 0,
            right: 0,
            height: 350,
            child: Stack(
              fit: StackFit.expand,
              children: [
                const _ZoomableRouteMap(
                  assetPath: 'assets/images/multi_order/multi_order_route_map.png',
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
                  bottom: 30,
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

          // Rounded Cream Sheet beneath map with fixed non-scrollable top padding gap
          Positioned(
            top: 330,
            left: 0,
            right: 0,
            bottom: 0,
            child: Container(
              decoration: const BoxDecoration(
                color: Color(0xFFF3F4E5),
                borderRadius: BorderRadius.vertical(top: Radius.circular(20)),
                boxShadow: [
                  BoxShadow(
                    color: Color(0x14000000),
                    blurRadius: 8,
                    offset: Offset(0, -2),
                  ),
                ],
              ),
              child: ClipRRect(
                borderRadius:
                    const BorderRadius.vertical(top: Radius.circular(20)),
                child: Column(
                  children: [
                    // Fixed non-scrollable top padding gap above scrollable cards
                    const SizedBox(height: 14),
                    Expanded(
                      child: SingleChildScrollView(
                        physics: const ClampingScrollPhysics(),
                        padding: const EdgeInsets.fromLTRB(16, 0, 16, 12),
                        child: Column(
                          children: [
                            if (isDelivery) ...[
                              MultiOrderContactCard(
                                label: 'Customer details',
                                name: batch.customerName,
                                address: isSingleOrder &&
                                        batch.subOrders.isNotEmpty
                                    ? batch.subOrders.first.deliveryAddress
                                    : batch.deliveryAddress,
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
                            if (!isDelivery) ...[
                              const SizedBox(height: 12),
                              MultiOrderContactCard(
                                label: 'Customer details',
                                name: batch.customerName,
                                address: isSingleOrder &&
                                        batch.subOrders.isNotEmpty
                                    ? batch.subOrders.first.deliveryAddress
                                    : batch.deliveryAddress,
                                onCall: () => _showMessage(
                                  context,
                                  'Calling ${batch.customerName} (${batch.customerPhone})...',
                                ),
                              ),
                              if (controller.currentSubOrder != null) ...[
                                const SizedBox(height: 12),
                                MultiOrderContactCard(
                                  label: 'Pickup from',
                                  name: controller.currentSubOrder!.merchantName,
                                  address:
                                      controller.currentSubOrder!.merchantAddress,
                                  onCall: () => _showMessage(
                                    context,
                                    'Calling ${controller.currentSubOrder!.merchantName}...',
                                  ),
                                ),
                              ],
                              const SizedBox(height: 12),
                              const _RouteTipBanner(
                                icon: Icons.wb_sunny_outlined,
                                boldPrefix: 'Tip: ',
                                message:
                                    'Reach on time to keep your rating high and get more orders.',
                              ),
                            ] else ...[
                              const SizedBox(height: 12),
                              _DeliveryPickupItemsCard(batch: batch),
                              const SizedBox(height: 12),
                              const _RouteTipBanner(
                                icon: Icons.info_outline,
                                message:
                                    'Please collect the full amount from customer.',
                              ),
                            ],
                          ],
                        ),
                      ),
                    ),

                    // Sticky Bottom Swipe Action
                    Container(
                      width: double.infinity,
                      color: const Color(0xFFF3F4E5),
                      padding: const EdgeInsets.fromLTRB(16, 8, 16, 14),
                      child: SafeArea(
                        top: false,
                        child: Column(
                          mainAxisSize: MainAxisSize.min,
                          children: [
                            MultiOrderSwipeButton(
                              buttonKey: Key(
                                isDelivery
                                    ? 'multi_order_confirm_delivery_swipe'
                                    : 'multi_order_arrived_store_swipe',
                              ),
                              label: swipeLabel,
                              onSwipeComplete: () => _handleSwipe(context),
                            ),
                            if (isSingleOrder && isDelivery)
                              TextButton(
                                onPressed: () => _showMessage(
                                  context,
                                  'Opening help for ${batch.id}...',
                                ),
                                child: Text(
                                  'Help with the order',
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
                    ),
                  ],
                ),
              ),
            ),
          ),
        ],
      ),
    );
  }
}

class _ZoomableRouteMap extends StatefulWidget {
  final String assetPath;

  const _ZoomableRouteMap({required this.assetPath});

  @override
  State<_ZoomableRouteMap> createState() => _ZoomableRouteMapState();
}

class _ZoomableRouteMapState extends State<_ZoomableRouteMap> {
  final TransformationController _transformationController =
      TransformationController();

  @override
  void dispose() {
    _transformationController.dispose();
    super.dispose();
  }

  void _toggleDoubleTapZoom() {
    final currentScale =
        _transformationController.value.getMaxScaleOnAxis();
    if (currentScale > 1.05) {
      _transformationController.value = Matrix4.identity();
    } else {
      _transformationController.value = Matrix4.diagonal3Values(1.6, 1.6, 1.0);
    }
  }

  @override
  Widget build(BuildContext context) {
    return GestureDetector(
      onDoubleTap: _toggleDoubleTapZoom,
      child: InteractiveViewer(
        key: const Key('multi_order_map_interactive_viewer'),
        transformationController: _transformationController,
        minScale: 1.0,
        maxScale: 2.2,
        panEnabled: true,
        scaleEnabled: true,
        clipBehavior: Clip.hardEdge,
        child: Image.asset(
          widget.assetPath,
          fit: BoxFit.cover,
          alignment: Alignment.bottomCenter,
          width: double.infinity,
          height: double.infinity,
        ),
      ),
    );
  }
}

class _DeliveryPickupItemsCard extends StatefulWidget {
  final MultiOrderBatch batch;

  const _DeliveryPickupItemsCard({required this.batch});

  @override
  State<_DeliveryPickupItemsCard> createState() =>
      _DeliveryPickupItemsCardState();
}

class _DeliveryPickupItemsCardState extends State<_DeliveryPickupItemsCard> {
  bool _expanded = false;

  @override
  Widget build(BuildContext context) {
    final allItems = widget.batch.subOrders.expand((s) => s.items).toList();
    final totalQuantity = allItems.fold<int>(0, (sum, item) => sum + item.quantity);
    final visibleItems = _expanded ? allItems : allItems.take(3).toList();

    return Container(
      key: const Key('delivery_pickup_items_card'),
      width: double.infinity,
      padding: const EdgeInsets.all(14),
      decoration: BoxDecoration(
        color: Colors.white,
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
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      'Pickup items',
                      style: GoogleFonts.poppins(
                        fontSize: 13,
                        fontWeight: FontWeight.w400,
                        color: const Color(0xFF666666),
                      ),
                    ),
                    const SizedBox(height: 2),
                    Text(
                      '$totalQuantity items',
                      style: GoogleFonts.poppins(
                        fontSize: 15.5,
                        fontWeight: FontWeight.w600,
                        color: const Color(0xFF080808),
                      ),
                    ),
                  ],
                ),
              ),
              Container(
                width: 40,
                height: 40,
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
          ...visibleItems.map(
            (item) => Padding(
              padding: const EdgeInsets.only(bottom: 6),
              child: Row(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  SizedBox(
                    width: 28,
                    child: Text(
                      '${item.quantity}x',
                      style: GoogleFonts.poppins(
                        fontSize: 13.5,
                        fontWeight: FontWeight.w500,
                        color: const Color(0xFF080808),
                      ),
                    ),
                  ),
                  Expanded(
                    child: Text(
                      item.name,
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
          ),
          if (allItems.length > 3)
            Align(
              alignment: Alignment.centerRight,
              child: InkWell(
                key: const Key('delivery_view_all_items_button'),
                onTap: () => setState(() => _expanded = !_expanded),
                borderRadius: BorderRadius.circular(6),
                child: Padding(
                  padding: const EdgeInsets.symmetric(
                    horizontal: 4,
                    vertical: 2,
                  ),
                  child: Row(
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      Text(
                        _expanded ? 'Show less' : 'View all items',
                        style: GoogleFonts.poppins(
                          fontSize: 12.5,
                          fontWeight: FontWeight.w500,
                          color: const Color(0xFF4A70D6),
                        ),
                      ),
                      const SizedBox(width: 2),
                      Icon(
                        _expanded
                            ? Icons.keyboard_arrow_up
                            : Icons.keyboard_arrow_down,
                        size: 16,
                        color: const Color(0xFF4A70D6),
                      ),
                    ],
                  ),
                ),
              ),
            ),
        ],
      ),
    );
  }
}

class _RouteTipBanner extends StatelessWidget {
  final IconData icon;
  final String? boldPrefix;
  final String message;

  const _RouteTipBanner({
    required this.icon,
    this.boldPrefix,
    required this.message,
  });

  @override
  Widget build(BuildContext context) {
    return Container(
      width: double.infinity,
      padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 12),
      decoration: BoxDecoration(
        color: const Color(0xFFFAEBAC),
        borderRadius: BorderRadius.circular(12),
      ),
      child: Row(
        children: [
          Container(
            width: 32,
            height: 32,
            decoration: BoxDecoration(
              color: Colors.white,
              borderRadius: BorderRadius.circular(8),
            ),
            alignment: Alignment.center,
            child: Icon(
              icon,
              size: 18,
              color: const Color(0xFFB37A0C),
            ),
          ),
          const SizedBox(width: 12),
          Expanded(
            child: Text.rich(
              TextSpan(
                style: GoogleFonts.poppins(
                  fontSize: 12.5,
                  fontWeight: FontWeight.w400,
                  height: 1.35,
                  color: const Color(0xFF1B1C17),
                ),
                children: [
                  if (boldPrefix != null)
                    TextSpan(
                      text: boldPrefix,
                      style: const TextStyle(fontWeight: FontWeight.w600),
                    ),
                  TextSpan(text: message),
                ],
              ),
            ),
          ),
        ],
      ),
    );
  }
}
