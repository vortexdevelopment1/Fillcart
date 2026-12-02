import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';
import 'package:google_fonts/google_fonts.dart';

/// Shared Order Rejected interstitial screen shown when a rider rejects or
/// misses an order assignment, automatically returning to `/home`.
class OrderRejectedScreen extends StatefulWidget {
  final Duration redirectDelay;

  const OrderRejectedScreen({
    super.key,
    this.redirectDelay = const Duration(milliseconds: 1800),
  });

  @override
  State<OrderRejectedScreen> createState() => _OrderRejectedScreenState();
}

class _OrderRejectedScreenState extends State<OrderRejectedScreen>
    with SingleTickerProviderStateMixin {
  late final AnimationController _redirectController;
  late final Animation<double> _cardFade;

  @override
  void initState() {
    super.initState();
    _redirectController = AnimationController(
      vsync: this,
      duration: widget.redirectDelay,
    )..addStatusListener((status) {
        if (status == AnimationStatus.completed && mounted) {
          context.go('/home');
        }
      });
    _cardFade = Tween<double>(begin: 0.0, end: 1.0).animate(
      CurvedAnimation(
        parent: _redirectController,
        curve: const Interval(0.0, 0.18, curve: Curves.easeOut),
      ),
    );
    _redirectController.forward();
  }

  @override
  void dispose() {
    _redirectController.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      key: const Key('order_rejected_screen'),
      backgroundColor: const Color(0xFFF3F4E5),
      body: SafeArea(
        child: Center(
          child: Padding(
            padding: const EdgeInsets.symmetric(horizontal: 16),
            child: FadeTransition(
              opacity: _cardFade,
              child: Container(
                width: double.infinity,
                constraints: const BoxConstraints(maxWidth: 328),
                padding:
                    const EdgeInsets.symmetric(horizontal: 24, vertical: 34),
                decoration: BoxDecoration(
                  color: Colors.white,
                  borderRadius: BorderRadius.circular(18),
                  boxShadow: const [
                    BoxShadow(
                      color: Color(0x0D000000),
                      blurRadius: 10,
                      offset: Offset(0, 3),
                    ),
                  ],
                ),
                child: Column(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    Container(
                      width: 82,
                      height: 82,
                      decoration: BoxDecoration(
                        color: const Color(0xFFFEF0F0),
                        shape: BoxShape.circle,
                        border: Border.all(
                          color: const Color(0xFF9F1D1D),
                          width: 1.2,
                        ),
                      ),
                      alignment: Alignment.center,
                      child: const Icon(
                        Icons.close_rounded,
                        size: 30,
                        color: Color(0xFFD92D20),
                      ),
                    ),
                    const SizedBox(height: 18),
                    Text(
                      'Order Rejected',
                      style: GoogleFonts.poppins(
                        fontSize: 16,
                        fontWeight: FontWeight.w500,
                        color: const Color(0xFFD92D20),
                      ),
                    ),
                    const SizedBox(height: 6),
                    Text(
                      'Looking for another order...',
                      textAlign: TextAlign.center,
                      style: GoogleFonts.poppins(
                        fontSize: 13.5,
                        fontWeight: FontWeight.w400,
                        color: const Color(0xFF555555),
                      ),
                    ),
                  ],
                ),
              ),
            ),
          ),
        ),
      ),
    );
  }
}

