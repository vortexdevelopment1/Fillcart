import 'package:fillcart_rider/app/rider_app.dart';
import 'package:fillcart_rider/features/orders/controllers/multi_order_flow_controller.dart';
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

  Future<void> completePickupStop(
    WidgetTester tester,
    MultiOrderFlowController controller,
    int seq,
    String otp,
  ) async {
    expect(
      find.byKey(Key('multi_order_pickup_${seq}_route_screen')),
      findsOneWidget,
    );
    await swipeRight(tester, const Key('multi_order_arrived_store_swipe'));

    expect(
      find.byKey(Key('multi_order_pickup_${seq}_verify_screen')),
      findsOneWidget,
    );

    await enterOtp(tester, otp);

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
  }

  testWidgets(
    'complete 14-screen Multi-Order journey: Home -> 3 Pickups -> Delivery -> UPI Payment -> OTP -> Completed',
    (tester) async {
      await tester.binding.setSurfaceSize(const Size(360, 800));
      addTearDown(() => tester.binding.setSurfaceSize(null));

      final now = DateTime.utc(2026, 1, 1, 10, 0, 0);
      final store = InMemoryMultiOrderPersistenceStore();
      final controller = MultiOrderFlowController(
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

      // Screen 1: Home Pending Multi-Order Assignment
      expect(find.byKey(const Key('multi_order_assignment_card')), findsOneWidget);
      await swipeRight(tester, const Key('multi_order_accept_swipe_button'));

      // Screens 2-7: 3 Sequential Pickups (Route + Verify)
      await completePickupStop(tester, controller, 1, '4821');
      await completePickupStop(tester, controller, 2, '9102');
      await completePickupStop(tester, controller, 3, '3357');

      // Screen 8: Delivery Route
      expect(
        find.byKey(const Key('multi_order_delivery_route_screen')),
        findsOneWidget,
      );
      await swipeRight(tester, const Key('multi_order_confirm_delivery_swipe'));

      // Screen 9: Collect Payment -> choose UPI -> Continue
      expect(
        find.byKey(const Key('multi_order_collect_payment_screen')),
        findsOneWidget,
      );
      await tester.tap(find.byKey(const Key('payment_option_upi')));
      await tester.pump();
      await tester.tap(find.byKey(const Key('payment_select_continue_button')));
      await tester.pump();
      await tester.pump(const Duration(milliseconds: 300));

      // Screen 11: UPI QR -> Simulate Payment Received
      // (Uses bounded pumps instead of pumpAndSettle because CircularProgressIndicator spins continuously.)
      expect(find.byKey(const Key('multi_order_upi_qr_screen')), findsOneWidget);
      await tester.ensureVisible(
        find.byKey(const Key('simulate_upi_payment_button')),
      );
      await tester.pump();
      await tester.tap(find.byKey(const Key('simulate_upi_payment_button')));
      await tester.pumpAndSettle();

      // Screen 12: Payment Received -> Continue to OTP
      expect(
        find.byKey(const Key('multi_order_payment_received_screen')),
        findsOneWidget,
      );
      await tester.tap(find.byKey(const Key('continue_to_otp_button')));
      await tester.pumpAndSettle();

      // Screen 13: Confirm Delivery 6-digit OTP (`654321`) -> Verify OTP
      expect(
        find.byKey(const Key('multi_order_delivery_otp_screen')),
        findsOneWidget,
      );
      await enterOtp(tester, '654321');
      await tester.tap(find.byKey(const Key('verify_delivery_otp_button')));
      await tester.pumpAndSettle();

      // Screen 14: Delivery Completed -> Back To Home
      expect(
        find.byKey(const Key('multi_order_delivery_completed_screen')),
        findsOneWidget,
      );
      expect(controller.batch.batchStatus, MultiOrderBatchStatus.completed);

      await tester.ensureVisible(
        find.byKey(const Key('multi_order_back_to_home_button')),
      );
      await tester.tap(find.byKey(const Key('multi_order_back_to_home_button')));
      await tester.pumpAndSettle();

      expect(find.byKey(const Key('home_empty_title')), findsOneWidget);
    },
  );
}
