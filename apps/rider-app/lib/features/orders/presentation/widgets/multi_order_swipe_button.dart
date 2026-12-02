import 'package:flutter/material.dart';
import 'package:google_fonts/google_fonts.dart';

import '../../../../shared/constants/rider_colors.dart';

/// Genuine horizontal drag-to-complete swipe button for Multi-Order actions.
///
/// Tapping never triggers [onSwipeComplete]; the thumb must be dragged past
/// [completionThreshold] of the available track travel. As the user drags, a
/// bright yellow fill sweeps across the track behind the thumb, the label
/// transitions to [completedLabel] (defaulting to `'Accepted'` for `'Accept'`),
/// the thumb darkens to black with yellow chevrons, and on completion the pill
/// morphs into a centered black checkmark before firing [onSwipeComplete].
class MultiOrderSwipeButton extends StatefulWidget {
  final String label;
  final String? completedLabel;
  final VoidCallback? onSwipeComplete;
  final bool enabled;
  final double height;
  final double completionThreshold;
  final Key? buttonKey;

  const MultiOrderSwipeButton({
    super.key,
    required this.label,
    this.completedLabel,
    required this.onSwipeComplete,
    this.enabled = true,
    this.height = 48,
    this.completionThreshold = 0.78,
    this.buttonKey,
  });

  @override
  State<MultiOrderSwipeButton> createState() => _MultiOrderSwipeButtonState();
}

class _MultiOrderSwipeButtonState extends State<MultiOrderSwipeButton>
    with SingleTickerProviderStateMixin {
  static const double _trackPadding = 4;
  static const Color _idleTrackColor = Color(0xFFC4B300);
  static const Color _disabledTrackColor = Color(0xFFD9D180);
  static const Color _darkInk = Color(0xFF080808);

  late final AnimationController _controller;

  double _dragOffset = 0;
  double _maxTravel = 0;
  double _releaseStartOffset = 0;
  bool _isAnimatingBack = false;
  bool _isCompleting = false;
  bool _isCompleted = false;

  bool get _isInteractive =>
      widget.enabled &&
      widget.onSwipeComplete != null &&
      !_isCompleting &&
      !_isCompleted;

  String get _effectiveCompletedLabel {
    if (widget.completedLabel != null) return widget.completedLabel!;
    if (widget.label.trim().toLowerCase() == 'accept') return 'Accepted';
    return widget.label;
  }

  @override
  void initState() {
    super.initState();
    _controller = AnimationController(vsync: this)
      ..addListener(_handleAnimationTick)
      ..addStatusListener(_handleAnimationStatus);
  }

  @override
  void didUpdateWidget(covariant MultiOrderSwipeButton oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (!widget.enabled || oldWidget.label != widget.label) {
      _controller.stop();
      _dragOffset = 0;
      _isAnimatingBack = false;
      _isCompleting = false;
      _isCompleted = false;
    }
  }

  @override
  void dispose() {
    _controller.dispose();
    super.dispose();
  }

  void _handleAnimationTick() {
    if (!mounted) return;
    if (_isAnimatingBack) {
      final t = Curves.easeOutCubic.transform(_controller.value);
      setState(() {
        _dragOffset = _releaseStartOffset * (1.0 - t);
      });
    } else if (_isCompleting) {
      final glideT = Curves.easeOutCubic.transform(
        (_controller.value / 0.35).clamp(0.0, 1.0),
      );
      setState(() {
        _dragOffset =
            _releaseStartOffset + (_maxTravel - _releaseStartOffset) * glideT;
      });
    }
  }

  void _handleAnimationStatus(AnimationStatus status) {
    if (status != AnimationStatus.completed || !mounted) return;

    if (_isAnimatingBack) {
      setState(() {
        _dragOffset = 0;
        _isAnimatingBack = false;
      });
    } else if (_isCompleting) {
      setState(() {
        _dragOffset = _maxTravel;
        _isCompleting = false;
        _isCompleted = true;
      });
      widget.onSwipeComplete?.call();
    }
  }

  void _animateBack() {
    if (!mounted) return;
    if (_dragOffset <= 0) {
      setState(() {
        _dragOffset = 0;
        _isAnimatingBack = false;
      });
      return;
    }
    _releaseStartOffset = _dragOffset;
    _isAnimatingBack = true;
    _isCompleting = false;
    _controller.duration = const Duration(milliseconds: 220);
    _controller.forward(from: 0);
  }

  void _startCompletionAnimation() {
    if (!mounted) return;
    _releaseStartOffset = _dragOffset;
    _isAnimatingBack = false;
    _isCompleting = true;
    _controller.duration = const Duration(milliseconds: 440);
    _controller.forward(from: 0);
  }

  @override
  Widget build(BuildContext context) {
    final thumbSize = widget.height - (_trackPadding * 2);

    return Semantics(
      button: true,
      enabled: widget.enabled && widget.onSwipeComplete != null,
      label: widget.label,
      child: LayoutBuilder(
        builder: (context, constraints) {
          final trackWidth =
              constraints.maxWidth.isFinite ? constraints.maxWidth : 328.0;
          final maxTravel =
              (trackWidth - thumbSize - (_trackPadding * 2)).clamp(0.0, 1000.0);
          _maxTravel = maxTravel;

          final progress =
              maxTravel > 0 ? (_dragOffset / maxTravel).clamp(0.0, 1.0) : 0.0;

          final completionT = _isCompleted
              ? 1.0
              : _isCompleting
                  ? _controller.value
                  : 0.0;

          // After reaching the right end, fade out text/thumb and pop in check.
          final contentOpacity = _isCompleted
              ? 0.0
              : _isCompleting
                  ? (1.0 - ((completionT - 0.35) / 0.25).clamp(0.0, 1.0))
                  : 1.0;

          final checkOpacity = _isCompleted
              ? 1.0
              : _isCompleting
                  ? ((completionT - 0.52) / 0.28).clamp(0.0, 1.0)
                  : 0.0;

          final checkScale = _isCompleted
              ? 1.0
              : _isCompleting
                  ? Curves.easeOutBack.transform(
                      ((completionT - 0.52) / 0.48).clamp(0.0, 1.0),
                    )
                  : 0.0;

          final fillWidth = (_isCompleted || (_isCompleting && completionT >= 0.35))
              ? trackWidth
              : progress <= 0
                  ? 0.0
                  : (_trackPadding + _dragOffset + thumbSize + _trackPadding)
                      .clamp(0.0, trackWidth);

          final thumbColor = Color.lerp(
            Colors.white.withValues(alpha: widget.enabled ? 1.0 : 0.75),
            _darkInk,
            ((progress - 0.08) / 0.62).clamp(0.0, 1.0),
          )!;

          final chevronColor = progress >= 0.58
              ? RiderColors.primaryYellow
              : Color.lerp(
                  _darkInk,
                  RiderColors.primaryYellow,
                  ((progress - 0.25) / 0.33).clamp(0.0, 1.0),
                )!;

          final idleLabelOpacity =
              (1.0 - (progress / 0.24).clamp(0.0, 1.0)) * contentOpacity;
          final completedLabelOpacity =
              ((progress - 0.12) / 0.28).clamp(0.0, 1.0) * contentOpacity;
          final completedLabelColor = Color.lerp(
            Colors.white,
            _darkInk,
            ((progress - 0.22) / 0.35).clamp(0.0, 1.0),
          )!;

          return GestureDetector(
            key: widget.buttonKey ?? const Key('multi_order_swipe_button'),
            behavior: HitTestBehavior.opaque,
            onHorizontalDragStart: _isInteractive
                ? (_) {
                    _controller.stop();
                    _isAnimatingBack = false;
                  }
                : null,
            onHorizontalDragUpdate: _isInteractive
                ? (details) {
                    setState(() {
                      _dragOffset =
                          (_dragOffset + details.delta.dx).clamp(0.0, maxTravel);
                    });
                  }
                : null,
            onHorizontalDragEnd: _isInteractive
                ? (_) {
                    final completed = maxTravel > 0 &&
                        _dragOffset >= maxTravel * widget.completionThreshold;
                    if (completed) {
                      _startCompletionAnimation();
                    } else {
                      _animateBack();
                    }
                  }
                : null,
            onHorizontalDragCancel: _isInteractive ? _animateBack : null,
            child: ClipRRect(
              borderRadius: BorderRadius.circular(100),
              child: Container(
                width: trackWidth,
                height: widget.height,
                decoration: BoxDecoration(
                  color: widget.enabled ? _idleTrackColor : _disabledTrackColor,
                ),
                child: Stack(
                  alignment: Alignment.center,
                  children: [
                    if (fillWidth > 0)
                      Positioned(
                        left: 0,
                        top: 0,
                        bottom: 0,
                        width: fillWidth,
                        child: Container(
                          decoration: BoxDecoration(
                            color: RiderColors.primaryYellow,
                            borderRadius: BorderRadius.circular(100),
                          ),
                        ),
                      ),
                    if (idleLabelOpacity > 0)
                      Opacity(
                        opacity: idleLabelOpacity,
                        child: Padding(
                          padding:
                              EdgeInsets.symmetric(horizontal: thumbSize + 12),
                          child: Text(
                            widget.label,
                            maxLines: 1,
                            overflow: TextOverflow.ellipsis,
                            style: GoogleFonts.poppins(
                              fontSize: 16,
                              fontWeight: FontWeight.w600,
                              color: Colors.white.withValues(
                                alpha: widget.enabled ? 1.0 : 0.7,
                              ),
                            ),
                          ),
                        ),
                      ),
                    if (completedLabelOpacity > 0)
                      Opacity(
                        opacity: completedLabelOpacity,
                        child: Padding(
                          padding:
                              EdgeInsets.symmetric(horizontal: thumbSize + 12),
                          child: Text(
                            _effectiveCompletedLabel,
                            maxLines: 1,
                            overflow: TextOverflow.ellipsis,
                            style: GoogleFonts.poppins(
                              fontSize: 16,
                              fontWeight: FontWeight.w600,
                              color: completedLabelColor,
                            ),
                          ),
                        ),
                      ),
                    if (contentOpacity > 0)
                      Positioned(
                        left: _trackPadding + _dragOffset,
                        top: _trackPadding,
                        child: Opacity(
                          opacity: contentOpacity,
                          child: Container(
                            key: const Key('multi_order_swipe_thumb'),
                            width: thumbSize,
                            height: thumbSize,
                            decoration: BoxDecoration(
                              color: thumbColor,
                              shape: BoxShape.circle,
                              boxShadow: const [
                                BoxShadow(
                                  color: Color(0x1F000000),
                                  blurRadius: 4,
                                  offset: Offset(0, 1),
                                ),
                              ],
                            ),
                            child: Center(
                              child: Icon(
                                Icons.keyboard_double_arrow_right,
                                size: 20,
                                color: chevronColor,
                              ),
                            ),
                          ),
                        ),
                      ),
                    if (checkOpacity > 0)
                      Opacity(
                        opacity: checkOpacity,
                        child: Transform.scale(
                          scale: checkScale.clamp(0.0, 1.2),
                          child: const SizedBox(
                            key: Key('multi_order_swipe_checkmark'),
                            width: 24,
                            height: 24,
                            child: CustomPaint(
                              painter: _SwipeCheckmarkPainter(color: _darkInk),
                            ),
                          ),
                        ),
                      ),
                  ],
                ),
              ),
            ),
          );
        },
      ),
    );
  }
}

class _SwipeCheckmarkPainter extends CustomPainter {
  final Color color;

  const _SwipeCheckmarkPainter({required this.color});

  @override
  void paint(Canvas canvas, Size size) {
    final paint = Paint()
      ..color = color
      ..strokeWidth = 3.2
      ..style = PaintingStyle.stroke
      ..strokeCap = StrokeCap.round
      ..strokeJoin = StrokeJoin.round
      ..isAntiAlias = true;

    final path = Path()
      ..moveTo(size.width * 0.18, size.height * 0.54)
      ..lineTo(size.width * 0.41, size.height * 0.76)
      ..lineTo(size.width * 0.82, size.height * 0.26);

    canvas.drawPath(path, paint);
  }

  @override
  bool shouldRepaint(covariant _SwipeCheckmarkPainter oldDelegate) {
    return oldDelegate.color != color;
  }
}
