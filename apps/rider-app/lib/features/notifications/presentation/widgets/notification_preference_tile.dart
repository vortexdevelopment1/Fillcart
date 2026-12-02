import 'package:flutter/material.dart';
import 'package:google_fonts/google_fonts.dart';

/// Reusable preference row/tile widget for Notification Settings.
///
/// Features:
/// - Light-grey rounded icon background (40 x 40 px, #F2F4F7, radius 10)
/// - Left-aligned icon widget
/// - Title (Poppins SemiBold 14 px, #1B1C17)
/// - Subtitle/description (Poppins Regular 12 px, #777980, line-height 1.35)
/// - Switch toggle aligned to the right (black track #000000 & lime thumb #A2D331 when ON, grey track #9A9A9A & white thumb #FFFFFF when OFF)
class NotificationPreferenceTile extends StatelessWidget {
  final Key? tileKey;
  final Key? titleKey;
  final Key? descriptionKey;
  final Key? switchKey;
  final Widget iconWidget;
  final String title;
  final String description;
  final bool isEnabled;
  final ValueChanged<bool> onChanged;

  const NotificationPreferenceTile({
    super.key,
    this.tileKey,
    this.titleKey,
    this.descriptionKey,
    this.switchKey,
    required this.iconWidget,
    required this.title,
    required this.description,
    required this.isEnabled,
    required this.onChanged,
  });

  @override
  Widget build(BuildContext context) {
    return Container(
      key: tileKey,
      padding: const EdgeInsets.symmetric(horizontal: 16.0, vertical: 14.0),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.center,
        children: [
          // 1. Small light-grey rounded-square icon background (36 x 36 px)
          Container(
            width: 36,
            height: 36,
            decoration: BoxDecoration(
              color: const Color(0xFFF2F4F7),
              borderRadius: BorderRadius.circular(8),
            ),
            alignment: Alignment.center,
            child: SizedBox(
              width: 20,
              height: 20,
              child: Center(
                child: iconWidget,
              ),
            ),
          ),
          const SizedBox(width: 12),

          // 2. Title & Description
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              mainAxisSize: MainAxisSize.min,
              children: [
                Text(
                  title,
                  key: titleKey,
                  style: GoogleFonts.poppins(
                    fontSize: 14,
                    fontWeight: FontWeight.w600,
                    color: const Color(0xFF1B1C17),
                    height: 1.25,
                  ),
                ),
                const SizedBox(height: 3),
                Text(
                  description,
                  key: descriptionKey,
                  style: GoogleFonts.poppins(
                    fontSize: 12,
                    fontWeight: FontWeight.w400,
                    color: const Color(0xFF777980),
                    height: 1.35,
                  ),
                ),
              ],
            ),
          ),
          const SizedBox(width: 8),

          // 3. Trailing Toggle Switch (40 x 24 px pill, 20 x 20 px thumb in both ON/OFF states)
          Semantics(
            toggled: isEnabled,
            child: GestureDetector(
              key: switchKey,
              onTap: () => onChanged(!isEnabled),
              behavior: HitTestBehavior.opaque,
              child: AnimatedContainer(
                duration: const Duration(milliseconds: 200),
                curve: Curves.easeInOut,
                width: 40,
                height: 24,
                padding: const EdgeInsets.all(2),
                decoration: BoxDecoration(
                  borderRadius: BorderRadius.circular(100),
                  color: isEnabled
                      ? const Color(0xFF000000)
                      : const Color(0xFF9A9A9A),
                ),
                child: AnimatedAlign(
                  duration: const Duration(milliseconds: 200),
                  curve: Curves.easeInOut,
                  alignment: isEnabled
                      ? Alignment.centerRight
                      : Alignment.centerLeft,
                  child: Container(
                    width: 20,
                    height: 20,
                    decoration: BoxDecoration(
                      shape: BoxShape.circle,
                      color: isEnabled
                          ? const Color(0xFFA2D331)
                          : const Color(0xFFFFFFFF),
                      boxShadow: const [
                        BoxShadow(
                          color: Color(0x26000000),
                          blurRadius: 2,
                          offset: Offset(0, 1),
                        ),
                      ],
                    ),
                  ),
                ),
              ),
            ),
          ),
        ],
      ),
    );
  }
}
