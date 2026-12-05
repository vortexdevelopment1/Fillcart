import 'package:fillcart_vendor/features/earnings/presentation/screens/earning_details_screen.dart';
import 'package:fillcart_vendor/features/earnings/presentation/screens/transactions_screen.dart';
import 'package:fillcart_vendor/features/earnings/presentation/screens/vendor_earnings_screen.dart';
import 'package:fillcart_vendor/features/earnings/presentation/widgets/earnings_period_dropdown.dart';
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';

void main() {
  testWidgets('EarningDetailsScreen opens period dropdown and updates data', (tester) async {
    await tester.pumpWidget(
      const MaterialApp(home: EarningDetailsScreen()),
    );
    await tester.pumpAndSettle();

    expect(find.text('₹24,560'), findsWidgets);
    expect(find.text('42 Orders'), findsOneWidget);

    await tester.tap(find.byKey(const Key('earnings_date_filter_pill')));
    await tester.pumpAndSettle();

    final monthLabel = EarningsPeriodHelper.monthLabel();
    expect(find.text(monthLabel), findsWidgets);

    await tester.tap(find.text(monthLabel).last);
    await tester.pumpAndSettle();

    expect(find.text('₹98,240'), findsWidgets);
    expect(find.text('168 Orders'), findsOneWidget);
  });

  testWidgets('VendorEarningsScreen opens period dropdown and updates data', (tester) async {
    await tester.pumpWidget(
      const MaterialApp(home: VendorEarningsScreen()),
    );
    await tester.pumpAndSettle();

    expect(find.text('₹24,560'), findsOneWidget);

    await tester.tap(find.byKey(const Key('earnings_date_filter_pill')));
    await tester.pumpAndSettle();

    final monthLabel = EarningsPeriodHelper.monthLabel();
    await tester.tap(find.text(monthLabel).last);
    await tester.pumpAndSettle();

    expect(find.text('₹98,240'), findsOneWidget);
    expect(find.text('168'), findsOneWidget);
  });

  testWidgets('TransactionsScreen 3-dots popup menu opens all 4 options', (tester) async {
    await tester.pumpWidget(
      const MaterialApp(home: TransactionsScreen()),
    );
    await tester.pumpAndSettle();

    await tester.tap(find.byKey(const Key('transactions_more_menu')));
    await tester.pumpAndSettle();

    expect(find.text('Download details (PDF)'), findsOneWidget);
    expect(find.text('Share'), findsOneWidget);
    expect(find.text('About earnings'), findsOneWidget);
    expect(find.text('Contact support'), findsOneWidget);

    await tester.tap(find.text('Download details (PDF)'));
    await tester.pumpAndSettle();
    expect(find.textContaining('Statement ready'), findsOneWidget);
  });
}
