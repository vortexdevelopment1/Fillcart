import 'dart:math' as math;

import 'package:flutter/material.dart';

import '../../../../shared/constants/rider_colors.dart';

/// Reusable animated 16-lobe scalloped yellow seal badge and white checkmark
/// for Multi-Order confirmation screens (`Payment Received` and
/// `Delivery Completed`, both using a `150 x 140` slot).
class MultiOrderSuccessAnimation extends StatefulWidget {
  final double width;
  final double height;
  final Duration duration;
  final Color badgeColor;
  final Color haloColor;
  final Color checkColor;
  final bool animate;

  const MultiOrderSuccessAnimation({
    super.key,
    this.width = 150,
    this.height = 140,
    this.duration = const Duration(milliseconds: 1100),
    this.badgeColor = RiderColors.primaryYellow,
    this.haloColor = const Color(0xFFF5EF9A),
    this.checkColor = Colors.white,
    this.animate = true,
  });

  @override
  State<MultiOrderSuccessAnimation> createState() =>
      _MultiOrderSuccessAnimationState();
}

class _MultiOrderSuccessAnimationState extends State<MultiOrderSuccessAnimation>
    with SingleTickerProviderStateMixin {
  late final AnimationController _controller;
  late final Animation<double> _haloScaleAnimation;
  late final Animation<double> _haloOpacityAnimation;
  late final Animation<double> _haloRotationAnimation;
  late final Animation<double> _badgeScaleAnimation;
  late final Animation<double> _badgeRotationAnimation;
  late final Animation<double> _checkmarkProgress;

  @override
  void initState() {
    super.initState();

    _controller = AnimationController(
      vsync: this,
      duration: widget.duration,
    );

    _haloScaleAnimation = TweenSequence<double>([
      TweenSequenceItem(
        tween: Tween<double>(begin: 0.0, end: 1.08)
            .chain(CurveTween(curve: Curves.easeOutBack)),
        weight: 58,
      ),
      TweenSequenceItem(
        tween: Tween<double>(begin: 1.08, end: 1.0)
            .chain(CurveTween(curve: Curves.easeInOut)),
        weight: 42,
      ),
    ]).animate(
      CurvedAnimation(
        parent: _controller,
        curve: const Interval(0.0, 0.80),
      ),
    );

    _haloOpacityAnimation = Tween<double>(begin: 0.0, end: 1.0).animate(
      CurvedAnimation(
        parent: _controller,
        curve: const Interval(0.0, 0.30, curve: Curves.easeOut),
      ),
    );

    _haloRotationAnimation = Tween<double>(begin: -0.0625, end: 0.0).animate(
      CurvedAnimation(
        parent: _controller,
        curve: const Interval(0.0, 0.65, curve: Curves.easeOutCubic),
      ),
    );

    _badgeScaleAnimation = Tween<double>(begin: 0.0, end: 1.0).animate(
      CurvedAnimation(
        parent: _controller,
        curve: const Interval(0.08, 0.58, curve: Curves.easeOutBack),
      ),
    );

    _badgeRotationAnimation = Tween<double>(begin: 0.0625, end: 0.0).animate(
      CurvedAnimation(
        parent: _controller,
        curve: const Interval(0.08, 0.68, curve: Curves.easeOutCubic),
      ),
    );

    _checkmarkProgress = Tween<double>(begin: 0.0, end: 1.0).animate(
      CurvedAnimation(
        parent: _controller,
        curve: const Interval(0.40, 0.95, curve: Curves.easeInOutCubic),
      ),
    );

    if (widget.animate) {
      _controller.forward();
    } else {
      _controller.value = 1.0;
    }
  }

  @override
  void dispose() {
    _controller.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final shortestSide =
        widget.width < widget.height ? widget.width : widget.height;
    final haloDiameter = shortestSide * 0.88;
    final badgeDiameter = shortestSide * 0.79;
    final strokeWidth = (badgeDiameter * 0.095).clamp(7.0, 12.0);

    return SizedBox(
      key: const Key('multi_order_success_animation'),
      width: widget.width,
      height: widget.height,
      child: Center(
        child: Stack(
          alignment: Alignment.center,
          children: [
            FadeTransition(
              opacity: _haloOpacityAnimation,
              child: RotationTransition(
                turns: _haloRotationAnimation,
                child: ScaleTransition(
                  scale: _haloScaleAnimation,
                  child: SizedBox(
                    width: haloDiameter,
                    height: haloDiameter,
                    child: CustomPaint(
                      painter: _ScallopedSealPainter(
                        color: widget.haloColor,
                      ),
                    ),
                  ),
                ),
              ),
            ),
            RotationTransition(
              turns: _badgeRotationAnimation,
              child: ScaleTransition(
                scale: _badgeScaleAnimation,
                child: SizedBox(
                  key: const Key('multi_order_success_badge'),
                  width: badgeDiameter,
                  height: badgeDiameter,
                  child: AnimatedBuilder(
                    animation: _checkmarkProgress,
                    builder: (context, _) {
                      return CustomPaint(
                        painter: _ScallopedBadgeWithCheckPainter(
                          badgeColor: widget.badgeColor,
                          checkColor: widget.checkColor,
                          checkProgress: _checkmarkProgress.value,
                          strokeWidth: strokeWidth,
                        ),
                      );
                    },
                  ),
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }
}

Path _buildScallopedSealPath(
  Size size, {
  int lobes = 16,
  double valleyRatio = 0.905,
  double controlRatio = 1.11,
}) {
  final cx = size.width / 2;
  final cy = size.height / 2;
  final radius = math.min(size.width, size.height) / 2;
  final step = (2 * math.pi) / lobes;
  final startAngle = -math.pi / 2 - step / 2;

  final path = Path()
    ..moveTo(
      cx + radius * valleyRatio * math.cos(startAngle),
      cy + radius * valleyRatio * math.sin(startAngle),
    );

  for (var i = 0; i < lobes; i++) {
    final a1 = startAngle + i * step;
    final a2 = startAngle + (i + 1) * step;
    final mid = (a1 + a2) * 0.5;
    path.quadraticBezierTo(
      cx + radius * controlRatio * math.cos(mid),
      cy + radius * controlRatio * math.sin(mid),
      cx + radius * valleyRatio * math.cos(a2),
      cy + radius * valleyRatio * math.sin(a2),
    );
  }

  path.close();
  return path;
}

class _ScallopedSealPainter extends CustomPainter {
  final Color color;

  const _ScallopedSealPainter({required this.color});

  @override
  void paint(Canvas canvas, Size size) {
    final paint = Paint()
      ..color = color
      ..style = PaintingStyle.fill
      ..isAntiAlias = true;
    canvas.drawPath(_buildScallopedSealPath(size), paint);
  }

  @override
  bool shouldRepaint(covariant _ScallopedSealPainter oldDelegate) {
    return oldDelegate.color != color;
  }
}

class _ScallopedBadgeWithCheckPainter extends CustomPainter {
  final Color badgeColor;
  final Color checkColor;
  final double checkProgress;
  final double strokeWidth;

  const _ScallopedBadgeWithCheckPainter({
    required this.badgeColor,
    required this.checkColor,
    required this.checkProgress,
    required this.strokeWidth,
  });

  @override
  void paint(Canvas canvas, Size size) {
    final badgePaint = Paint()
      ..color = badgeColor
      ..style = PaintingStyle.fill
      ..isAntiAlias = true;
    canvas.drawPath(_buildScallopedSealPath(size), badgePaint);

    if (checkProgress <= 0.0) return;

    final checkPaint = Paint()
      ..color = checkColor
      ..strokeWidth = strokeWidth
      ..style = PaintingStyle.stroke
      ..strokeCap = StrokeCap.round
      ..strokeJoin = StrokeJoin.round
      ..isAntiAlias = true;

    final path = Path()
      ..moveTo(size.width * 0.31, size.height * 0.52)
      ..lineTo(size.width * 0.44, size.height * 0.65)
      ..lineTo(size.width * 0.69, size.height * 0.37);

    final metrics = path.computeMetrics().toList();
    if (metrics.isEmpty) return;

    final metric = metrics.first;
    final extracted = metric.extractPath(
      0.0,
      metric.length * checkProgress.clamp(0.0, 1.0),
    );
    canvas.drawPath(extracted, checkPaint);
  }

  @override
  bool shouldRepaint(
    covariant _ScallopedBadgeWithCheckPainter oldDelegate,
  ) {
    return oldDelegate.badgeColor != badgeColor ||
        oldDelegate.checkColor != checkColor ||
        oldDelegate.checkProgress != checkProgress ||
        oldDelegate.strokeWidth != strokeWidth;
  }
}
