import 'package:fillcart_rider/app/rider_app.dart';
import 'package:fillcart_rider/features/orders/controllers/multi_order_flow_controller.dart';
import 'package:fillcart_rider/features/orders/data/mock_multi_order_data.dart';
import 'package:fillcart_rider/features/orders/data/multi_order_persistence_store.dart';
import 'package:fillcart_rider/features/orders/domain/models/multi_order_batch.dart';
import 'package:fillcart_rider/features/orders/presentation/widgets/multi_order_otp_box_row.dart';
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';

void main() {
  Future<void> enterOtp(WidgetTester tester, String otp) async {
    final fields = find.descendant(
      of: find.byType(MultiOrderOtpBoxRow),
      matching: find.byType(TextField),
    );
    expect(fields, findsNWidgets(otp.length));
    for (var i = 0; i < otp.length; i++) {
      await tester.enterText(fields.at(i), otp[i]);
      await tester.pump();
    }
  }

  Future<void> swipeRight(WidgetTester tester, Key key) async {
    final finder = find.byKey(key);
    await tester.ensureVisible(finder);
    await tester.pumpAndSettle();
    await tester.drag(finder, const Offset(300, 0));
    await tester.pumpAndSettle();
  }

  group('Single-Order Flow (Reusing Multi-Order Screens)', () {
    testWidgets(
      'Offline Home empty state toggles online and Reject opens Order Rejected screen',
      (tester) async {
        await tester.binding.setSurfaceSize(const Size(360, 800));
        addTearDown(() => tester.binding.setSurfaceSize(null));

        final now = DateTime.utc(2026, 1, 1, 10, 0, 0);
        final store = InMemoryMultiOrderPersistenceStore();
        final batch = MockMultiOrderData.createSampleSingleOrderBatch(
          assignedAtEpochMs: now.millisecondsSinceEpoch,
        );
        await store.save(
          MultiOrderPersistedState(batch: batch, isOnline: false),
        );
        final controller = MultiOrderFlowController(
          initialBatch: batch,
          persistenceStore: store,
          nowProvider: () => now,
          initialOnline: false,
        );

        await tester.pumpWidget(
          RiderApp(
            initialLocation: '/home',
            multiOrderController: controller,
          ),
        );
        for (var i = 0;
            i < 10 &&
                find.byKey(const Key('home_offline_empty_view')).evaluate().isEmpty;
            i++) {
          await tester.pump(const Duration(milliseconds: 50));
        }

        expect(find.byKey(const Key('home_offline_empty_view')), findsOneWidget);
        expect(find.text('OFFLINE'), findsOneWidget);

        await tester.tap(find.byKey(const Key('rider_toggle_switch_button')));
        await tester.pumpAndSettle();

        expect(find.byKey(const Key('multi_order_assignment_card')), findsOneWidget);
        expect(find.text('MULTI ORDER'), findsNothing);
        expect(find.text('Restaurant Hub'), findsOneWidget);

        await tester.tap(find.byKey(const Key('multi_order_reject_button')));
        await tester.pump();
        await tester.pump(const Duration(milliseconds: 100));

        expect(find.byKey(const Key('order_rejected_screen')), findsOneWidget);
        expect(find.text('Order Rejected'), findsOneWidget);
        expect(find.text('Looking for another order...'), findsOneWidget);

        await tester.pumpAndSettle();
        expect(find.byKey(const Key('home_empty_title')), findsOneWidget);
      },
    );

    testWidgets(
      'complete Single-Order journey redirects through shared Multi-Order screens',
      (tester) async {
        await tester.binding.setSurfaceSize(const Size(360, 800));
        addTearDown(() => tester.binding.setSurfaceSize(null));

        final now = DateTime.utc(2026, 1, 1, 10, 0, 0);
        final store = InMemoryMultiOrderPersistenceStore();
        final batch = MockMultiOrderData.createSampleSingleOrderBatch(
          assignedAtEpochMs: now.millisecondsSinceEpoch,
        );
        await store.save(
          MultiOrderPersistedState(batch: batch, isOnline: true),
        );
        final controller = MultiOrderFlowController(
          initialBatch: batch,
          persistenceStore: store,
          nowProvider: () => now,
        );

        await tester.pumpWidget(
          RiderApp(
            initialLocation: '/home',
            multiOrderController: controller,
          ),
        );
        for (var i = 0;
            i < 10 &&
                find.byKey(const Key('multi_order_assignment_card')).evaluate().isEmpty;
            i++) {
          await tester.pump(const Duration(milliseconds: 50));
        }

        // Screen 3: Home Single-Order Request Card
        expect(find.byKey(const Key('multi_order_assignment_card')), findsOneWidget);
        expect(find.text('MULTI ORDER'), findsNothing);
        await swipeRight(tester, const Key('multi_order_accept_swipe_button'));

        // Screen 4: Single-Order Pickup Route (reuses MultiOrderRouteView)
        expect(
          find.byKey(const Key('multi_order_pickup_1_route_screen')),
          findsOneWidget,
        );
        expect(find.text("I've Arrived at Restaurant"), findsOneWidget);
        expect(find.text('Customer details'), findsOneWidget);
        expect(find.text('Pickup from'), findsOneWidget);
        await swipeRight(tester, const Key('multi_order_arrived_store_swipe'));

        // Screen 5: Pickup Orders Verify (reuses MultiOrderPickupVerifyView)
        expect(
          find.byKey(const Key('multi_order_pickup_1_verify_screen')),
          findsOneWidget,
        );
        await enterOtp(tester, '4972');
        for (final checkKey in const [
          Key('safety_check_order_id'),
          Key('safety_check_customer_details'),
          Key('safety_check_all_items'),
        ]) {
          final f = find.byKey(checkKey);
          await tester.ensureVisible(f);
          await tester.tap(f);
          await tester.pump();
        }
        await swipeRight(tester, const Key('multi_order_confirm_pickup_swipe'));
        expect(controller.lastErrorMessage, isNull);

        // Screen 6: Delivery Route (skips Pickups 2 & 3, reuses MultiOrderRouteView)
        expect(
          find.byKey(const Key('multi_order_delivery_route_screen')),
          findsOneWidget,
        );
        expect(find.text("You're almost done!"), findsOneWidget);
        expect(find.text('Confirm Delivery'), findsOneWidget);
        expect(find.text('Help with the order'), findsOneWidget);
        expect(find.text('Pickup items'), findsOneWidget);
        expect(find.text('12 items'), findsOneWidget);
        await swipeRight(tester, const Key('multi_order_confirm_delivery_swipe'));

        // Screen 7: Collect Payment (reuses MultiOrderCollectPaymentView)
        expect(
          find.byKey(const Key('multi_order_collect_payment_screen')),
          findsOneWidget,
        );
        await tester.ensureVisible(
          find.byKey(const Key('payment_select_continue_button')),
        );
        await tester.tap(find.byKey(const Key('payment_select_continue_button')));
        await tester.pumpAndSettle();

        // Screen 8: Collect Cash (reuses MultiOrderCollectCashView)
        expect(
          find.byKey(const Key('multi_order_collect_cash_screen')),
          findsOneWidget,
        );
        await tester.ensureVisible(find.byKey(const Key('cash_received_button')));
        await tester.tap(find.byKey(const Key('cash_received_button')));
        await tester.pumpAndSettle();

        // Screen 10: Payment Received (reuses MultiOrderPaymentReceivedView)
        expect(
          find.byKey(const Key('multi_order_payment_received_screen')),
          findsOneWidget,
        );
        await tester.tap(find.byKey(const Key('continue_to_otp_button')));
        await tester.pumpAndSettle();

        // Screen 11: Confirm Delivery OTP (reuses MultiOrderDeliveryOtpView)
        expect(
          find.byKey(const Key('multi_order_delivery_otp_screen')),
          findsOneWidget,
        );
        await enterOtp(tester, '551234');
        await tester.tap(find.byKey(const Key('verify_delivery_otp_button')));
        await tester.pumpAndSettle();

        // Screen 12: Delivery Completed (reuses MultiOrderDeliveryCompletedView with Tip)
        expect(
          find.byKey(const Key('multi_order_delivery_completed_screen')),
          findsOneWidget,
        );
        expect(find.text('Tip'), findsOneWidget);
        expect(controller.batch.batchStatus, MultiOrderBatchStatus.completed);

        await tester.ensureVisible(
          find.byKey(const Key('multi_order_back_to_home_button')),
        );
        await tester.tap(find.byKey(const Key('multi_order_back_to_home_button')));
        await tester.pumpAndSettle();

        expect(find.byKey(const Key('home_empty_title')), findsOneWidget);
      },
    );

    testWidgets(
      'customer/vendor cancellation while en route opens Order Cancelled popup and returns Home',
      (tester) async {
        await tester.binding.setSurfaceSize(const Size(360, 800));
        addTearDown(() => tester.binding.setSurfaceSize(null));

        final now = DateTime.utc(2026, 1, 1, 10, 0, 0);
        final store = InMemoryMultiOrderPersistenceStore();
        final batch = MockMultiOrderData.createSampleSingleOrderBatch(
          assignedAtEpochMs: now.millisecondsSinceEpoch,
        );
        await store.save(
          MultiOrderPersistedState(batch: batch, isOnline: true),
        );
        final controller = MultiOrderFlowController(
          initialBatch: batch,
          persistenceStore: store,
          nowProvider: () => now,
        );

        await tester.pumpWidget(
          RiderApp(
            initialLocation: '/home',
            multiOrderController: controller,
          ),
        );
        for (var i = 0;
            i < 10 &&
                find.byKey(const Key('multi_order_assignment_card')).evaluate().isEmpty;
            i++) {
          await tester.pump(const Duration(milliseconds: 50));
        }

        await swipeRight(tester, const Key('multi_order_accept_swipe_button'));
        expect(
          find.byKey(const Key('multi_order_pickup_1_route_screen')),
          findsOneWidget,
        );

        expect(controller.cancelActiveOrderByParty(), isTrue);
        await tester.pumpAndSettle();

        expect(find.byKey(const Key('order_cancelled_dialog')), findsOneWidget);
        expect(find.text('Order Cancelled'), findsOneWidget);

        await tester.tap(
          find.byKey(const Key('order_cancelled_back_home_button')),
        );
        await tester.pumpAndSettle();

        expect(find.byKey(const Key('home_empty_title')), findsOneWidget);
      },
    );
  });
}

