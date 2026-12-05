import 'package:fillcart_vendor/core/constants/app_assets.dart';
import 'package:flutter/material.dart';
import 'package:flutter_svg/flutter_svg.dart';

/// Shared date-range helpers & currency formatting for Earnings screens.
class EarningsPeriodHelper {
  EarningsPeriodHelper._();

  static DateTimeRange currentWeekRange() {
    final now = DateTime.now();
    final today = DateTime(now.year, now.month, now.day);
    final start = today.subtract(Duration(days: today.weekday - 1));
    final end = start.add(const Duration(days: 6));
    return DateTimeRange(start: start, end: end);
  }

  static DateTimeRange currentMonthRange() {
    final now = DateTime.now();
    final start = DateTime(now.year, now.month, 1);
    final end = DateTime(now.year, now.month + 1, 0);
    return DateTimeRange(start: start, end: end);
  }

  static DateTimeRange rangeFor(String period) =>
      period == 'month' ? currentMonthRange() : currentWeekRange();

  static String monthAbbr(int month) {
    const months = [
      'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
      'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
    ];
    return months[month - 1];
  }

  static String weekLabel() {
    final range = currentWeekRange();
    if (range.start.month == range.end.month) {
      return 'This week (${range.start.day} – ${range.end.day} ${monthAbbr(range.end.month)})';
    }
    return 'This week (${range.start.day} ${monthAbbr(range.start.month)} – ${range.end.day} ${monthAbbr(range.end.month)})';
  }

  static String monthLabel() {
    final range = currentMonthRange();
    return 'This month (1 – ${range.end.day} ${monthAbbr(range.end.month)})';
  }

  static String formatInr(double value, {bool signedNegative = false}) {
    final absRounded = value.abs().round().toString();
    final buf = StringBuffer();
    for (int i = 0; i < absRounded.length; i++) {
      final revIdx = absRounded.length - i;
      if (i > 0 && revIdx % 3 == 0 && absRounded.length <= 5) {
        buf.write(',');
      } else if (i > 0 &&
          absRounded.length > 5 &&
          (revIdx == 3 || (revIdx > 3 && (revIdx - 3) % 2 == 0))) {
        buf.write(',');
      }
      buf.write(absRounded[i]);
    }
    if (signedNegative && value > 0) return '-₹$buf';
    return '₹$buf';
  }
}

/// Reusable pill dropdown for switching between Current Week and Current Month.
class EarningsPeriodDropdown extends StatelessWidget {
  const EarningsPeriodDropdown({
    super.key,
    required this.selectedPeriod,
    required this.onChanged,
    this.calendarAsset = AppAssets.svgCalendar,
  });

  final String selectedPeriod;
  final ValueChanged<String> onChanged;
  final String calendarAsset;

  static const Color _textBlack = Color(0xFF111827);
  static const Color _textMuted = Color(0xFF6B7280);
  static const Color _borderColor = Color(0xFFE5E7EB);

  @override
  Widget build(BuildContext context) {
    final weekText = EarningsPeriodHelper.weekLabel();
    final monthText = EarningsPeriodHelper.monthLabel();

    return Container(
      width: double.infinity,
      padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 2),
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(24),
        border: Border.all(color: _borderColor),
        boxShadow: [
          BoxShadow(
            color: Colors.black.withValues(alpha: 0.02),
            blurRadius: 4,
            offset: const Offset(0, 1),
          ),
        ],
      ),
      child: Row(
        children: [
          SvgPicture.asset(
            calendarAsset,
            width: 18,
            height: 18,
            colorFilter: const ColorFilter.mode(_textBlack, BlendMode.srcIn),
            errorBuilder: (context, error, stackTrace) => const Icon(
              Icons.calendar_today_outlined,
              size: 18,
              color: _textBlack,
            ),
          ),
          const SizedBox(width: 12),
          Expanded(
            child: DropdownButtonHideUnderline(
              child: DropdownButton<String>(
                key: const Key('earnings_date_filter_pill'),
                value: selectedPeriod,
                isExpanded: true,
                dropdownColor: Colors.white,
                borderRadius: BorderRadius.circular(16),
                icon: const Icon(
                  Icons.keyboard_arrow_down,
                  color: _textMuted,
                  size: 22,
                ),
                style: const TextStyle(
                  fontFamily: 'Inter',
                  fontSize: 14.5,
                  fontWeight: FontWeight.w600,
                  color: _textBlack,
                ),
                items: [
                  DropdownMenuItem<String>(
                    value: 'week',
                    child: Text(
                      weekText,
                      overflow: TextOverflow.ellipsis,
                    ),
                  ),
                  DropdownMenuItem<String>(
                    value: 'month',
                    child: Text(
                      monthText,
                      overflow: TextOverflow.ellipsis,
                    ),
                  ),
                ],
                onChanged: (value) {
                  if (value != null) onChanged(value);
                },
              ),
            ),
          ),
        ],
      ),
    );
  }
}
