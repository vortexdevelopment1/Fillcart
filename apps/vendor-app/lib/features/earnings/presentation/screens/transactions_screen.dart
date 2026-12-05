import 'package:fillcart_vendor/core/network/vendor_api_service.dart';
import 'package:fillcart_vendor/features/earnings/presentation/widgets/earnings_period_dropdown.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_svg/flutter_svg.dart';
import 'package:fillcart_vendor/core/constants/app_assets.dart';
import 'package:fillcart_vendor/features/earnings/models/earnings_model.dart';
import 'package:fillcart_vendor/features/earnings/presentation/screens/about_earnings_screen.dart';
import 'package:fillcart_vendor/features/earnings/presentation/screens/transaction_detail_screen.dart';
import 'package:fillcart_vendor/features/profile/presentation/screens/contact_support_screen.dart';

/// Screen 3: Order-wise Transactions List with filter pills and 3-dots menu.
/// Matches Figma Images 3 & 4.
class TransactionsScreen extends StatefulWidget {
  const TransactionsScreen({super.key});

  @override
  State<TransactionsScreen> createState() => _TransactionsScreenState();
}

class _TransactionsScreenState extends State<TransactionsScreen> {
  String _selectedPeriod = 'week';
  TransactionType _selectedFilter = TransactionType.all;
  List<EarningTransaction> _transactions = EarningTransaction.mockTransactions;

  @override
  void initState() {
    super.initState();
    _loadTransactions();
  }

  Future<void> _loadTransactions() async {
    try {
      final range = EarningsPeriodHelper.rangeFor(_selectedPeriod);
      final res = await VendorApiService.instance.listEarningsTransactions(
        startDate: DateTime(range.start.year, range.start.month, range.start.day)
            .toUtc()
            .toIso8601String(),
        endDate: DateTime(range.end.year, range.end.month, range.end.day, 23, 59, 59)
            .toUtc()
            .toIso8601String(),
        limit: 50,
      );
      if (!mounted) return;
      final list = res['transactions'] as List<dynamic>? ?? const [];
      if (list.isEmpty) return;
      setState(() {
        _transactions = list.whereType<Map<String, dynamic>>().map((t) {
          return EarningTransaction(
            id: (t['id'] ?? '').toString(),
            title: (t['title'] ?? '').toString(),
            dateTime: (t['dateTime'] ?? '').toString(),
            paymentType: (t['paymentType'] ?? 'Online').toString(),
            amount: (t['amount'] as num?)?.toDouble() ?? 0,
            isPositive: (t['isPositive'] as bool?) ?? true,
            statusLabel: (t['statusLabel'] ?? 'Settled').toString(),
            isSettled: (t['isSettled'] as bool?) ?? true,
          );
        }).toList();
      });
    } catch (_) {}
  }

  static const Color textBlack = Color(0xFF111827);
  static const Color textMuted = Color(0xFF6B7280);
  static const Color borderColor = Color(0xFFE5E7EB);

  List<EarningTransaction> get _filteredTransactions {
    switch (_selectedFilter) {
      case TransactionType.all:
        return _transactions;
      case TransactionType.earnings:
        return _transactions.where((t) => t.isPositive).toList();
      case TransactionType.adjustment:
        return _transactions.where((t) => !t.isPositive).toList();
      case TransactionType.refund:
        return [];
    }
  }

  Future<void> _handleDownloadPdf() async {
    final range = EarningsPeriodHelper.rangeFor(_selectedPeriod);
    final startIso = DateTime(range.start.year, range.start.month, range.start.day)
        .toUtc()
        .toIso8601String();
    final endIso =
        DateTime(range.end.year, range.end.month, range.end.day, 23, 59, 59)
            .toUtc()
            .toIso8601String();

    Map<String, dynamic> statement = {};
    var fromLiveDb = false;
    try {
      statement = await VendorApiService.instance.downloadEarningsStatement(
        startDate: startIso,
        endDate: endIso,
      );
      fromLiveDb = statement.isNotEmpty;
    } catch (_) {
      // Fall back to current visible transactions when offline
    }

    if (!mounted) return;
    final items = _filteredTransactions;
    final total = items.fold<double>(
      0,
      (sum, t) => sum + (t.isPositive ? t.amount : -t.amount),
    );
    final count = (statement['transactionsCount'] as num?)?.toInt() ?? items.length;
    final net = (statement['netEarnings'] as num?)?.toDouble() ?? total;
    final periodLabel = _selectedPeriod == 'month'
        ? EarningsPeriodHelper.monthLabel()
        : EarningsPeriodHelper.weekLabel();

    final summaryText =
        'Fillcart Vendor Earnings Statement\nPeriod: $periodLabel\nTransactions: $count\nNet Earnings: ${EarningsPeriodHelper.formatInr(net)}';
    if (mounted) {
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
          content: Text(
            fromLiveDb
                ? 'Statement ready ($count transactions • ${EarningsPeriodHelper.formatInr(net)}). Summary copied.'
                : 'Demo statement ready ($count transactions • ${EarningsPeriodHelper.formatInr(net)}). Summary copied.',
          ),
          duration: const Duration(seconds: 3),
        ),
      );
    }
    try {
      await Clipboard.setData(ClipboardData(text: summaryText))
          .timeout(const Duration(milliseconds: 250));
    } catch (_) {}
  }

  Future<void> _handleShare() async {
    final periodLabel = _selectedPeriod == 'month'
        ? EarningsPeriodHelper.monthLabel()
        : EarningsPeriodHelper.weekLabel();
    final items = _filteredTransactions;
    double net = items.fold<double>(
      0,
      (sum, t) => sum + (t.isPositive ? t.amount : -t.amount),
    );
    int count = items.length;
    try {
      final range = EarningsPeriodHelper.rangeFor(_selectedPeriod);
      final summary = await VendorApiService.instance.getEarningsSummary(
        startDate: DateTime(range.start.year, range.start.month, range.start.day)
            .toUtc()
            .toIso8601String(),
        endDate:
            DateTime(range.end.year, range.end.month, range.end.day, 23, 59, 59)
                .toUtc()
                .toIso8601String(),
      );
      final liveNet = (summary['totalEarnings'] as num?)?.toDouble();
      final liveCount = (summary['ordersCount'] as num?)?.toInt();
      if (liveNet != null && liveNet > 0) net = liveNet;
      if (liveCount != null && liveCount > 0) count = liveCount;
    } catch (_) {
      // Keep current list totals when offline
    }

    final shareText =
        'Fillcart Earnings ($periodLabel): ${EarningsPeriodHelper.formatInr(net)} across $count transactions.';
    if (mounted) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(
          content: Text('Earnings summary copied to clipboard for sharing!'),
          duration: Duration(seconds: 2),
        ),
      );
    }
    try {
      await Clipboard.setData(ClipboardData(text: shareText))
          .timeout(const Duration(milliseconds: 250));
    } catch (_) {}
  }

  void _onMenuSelected(String value) {
    switch (value) {
      case 'download':
        _handleDownloadPdf();
        break;
      case 'share':
        _handleShare();
        break;
      case 'about':
        Navigator.of(context).push(
          MaterialPageRoute<void>(
            builder: (_) => const AboutEarningsScreen(),
          ),
        );
        break;
      case 'support':
        Navigator.of(context).push(
          MaterialPageRoute<void>(
            builder: (_) => const ContactSupportScreen(),
          ),
        );
        break;
    }
  }

  Widget _buildPopupMenuRow({
    required String iconAsset,
    required IconData fallbackIcon,
    required String title,
  }) {
    return Row(
      mainAxisSize: MainAxisSize.min,
      children: [
        SvgPicture.asset(
          iconAsset,
          width: 20,
          height: 20,
          colorFilter: const ColorFilter.mode(textBlack, BlendMode.srcIn),
          errorBuilder: (context, error, stackTrace) => Icon(
            fallbackIcon,
            size: 20,
            color: textBlack,
          ),
        ),
        const SizedBox(width: 14),
        Flexible(
          child: Text(
            title,
            overflow: TextOverflow.ellipsis,
            style: const TextStyle(
              fontFamily: 'Inter',
              fontSize: 15,
              fontWeight: FontWeight.w500,
              color: textBlack,
            ),
          ),
        ),
      ],
    );
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: const Color(0xFFF0F0F0),
      appBar: AppBar(
        backgroundColor: Colors.transparent,
        elevation: 0,
        scrolledUnderElevation: 0,
        toolbarHeight: 52,
        leadingWidth: 52,
        centerTitle: true,
        leading: Padding(
          padding: const EdgeInsets.only(left: 16),
          child: Center(
            child: Container(
              width: 36,
              height: 36,
              child: IconButton(
                padding: EdgeInsets.zero,
                constraints: const BoxConstraints(),
                icon: SvgPicture.asset(
                  AppAssets.svgBackArrow,
                  width: 20,
                  height: 20,
                  colorFilter: const ColorFilter.mode(
                    Color(0xFF111827),
                    BlendMode.srcIn,
                  ),
                ),
                onPressed: () => Navigator.of(context).pop(),
              ),
            ),
          ),
        ),
        title: const Text(
          'Earnings',
          style: TextStyle(
            fontFamily: 'Inter',
            fontSize: 20,
            fontWeight: FontWeight.w600,
            color: textBlack,
            height: 28 / 20,
            letterSpacing: 0,
          ),
        ),
        actions: [
          Padding(
            padding: const EdgeInsets.only(right: 8),
            child: PopupMenuButton<String>(
              key: const Key('transactions_more_menu'),
              icon: const Icon(
                Icons.more_vert,
                color: Color(0xFF111827),
                size: 22,
              ),
              offset: const Offset(0, 44),
              constraints: const BoxConstraints(minWidth: 230, maxWidth: 280),
              color: Colors.white,
              surfaceTintColor: Colors.white,
              elevation: 8,
              shape: RoundedRectangleBorder(
                borderRadius: BorderRadius.circular(16),
                side: const BorderSide(color: Color(0xFFE5E7EB)),
              ),
              onSelected: _onMenuSelected,
              itemBuilder: (context) => [
                PopupMenuItem<String>(
                  value: 'download',
                  child: _buildPopupMenuRow(
                    iconAsset: AppAssets.svgDownload,
                    fallbackIcon: Icons.download_outlined,
                    title: 'Download details (PDF)',
                  ),
                ),
                const PopupMenuDivider(height: 1),
                PopupMenuItem<String>(
                  value: 'share',
                  child: _buildPopupMenuRow(
                    iconAsset: AppAssets.svgShare,
                    fallbackIcon: Icons.share_outlined,
                    title: 'Share',
                  ),
                ),
                const PopupMenuDivider(height: 1),
                PopupMenuItem<String>(
                  value: 'about',
                  child: _buildPopupMenuRow(
                    iconAsset: AppAssets.svgAbout,
                    fallbackIcon: Icons.info_outline,
                    title: 'About earnings',
                  ),
                ),
                const PopupMenuDivider(height: 1),
                PopupMenuItem<String>(
                  value: 'support',
                  child: _buildPopupMenuRow(
                    iconAsset: AppAssets.svgContactSupport,
                    fallbackIcon: Icons.headset_mic_outlined,
                    title: 'Contact support',
                  ),
                ),
              ],
            ),
          ),
        ],
      ),
      body: SafeArea(
        child: Column(
          children: [
            Padding(
              padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 8),
              child: Column(
                children: [
                  // 1. Date Range Pill
                  _buildDateFilterPill(),
                  const SizedBox(height: 14),

                  // 2. Filter Pills Row
                  _buildFilterTabs(),
                  const SizedBox(height: 12),
                ],
              ),
            ),

            // 3. Transactions List
            Expanded(
              child: _filteredTransactions.isEmpty
                  ? const Center(
                      child: Text(
                        'No transactions found for this category',
                        style: TextStyle(
                          fontFamily: 'Inter',
                          fontSize: 14,
                          color: textMuted,
                        ),
                      ),
                    )
                  : ListView.separated(
                      padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 4),
                      itemCount: _filteredTransactions.length,
                      separatorBuilder: (context, index) => const SizedBox(height: 12),
                      itemBuilder: (context, index) {
                        final tx = _filteredTransactions[index];
                        return _buildTransactionCard(tx);
                      },
                    ),
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildDateFilterPill() {
    return EarningsPeriodDropdown(
      selectedPeriod: _selectedPeriod,
      onChanged: (period) {
        if (period == _selectedPeriod) return;
        setState(() => _selectedPeriod = period);
        _loadTransactions();
      },
    );
  }

  Widget _buildFilterTabs() {
    final filters = [
      {'type': TransactionType.all, 'label': 'All'},
      {'type': TransactionType.earnings, 'label': 'Earnings'},
      {'type': TransactionType.adjustment, 'label': 'Adjustment'},
      {'type': TransactionType.refund, 'label': 'Refund'},
    ];

    return SingleChildScrollView(
      scrollDirection: Axis.horizontal,
      child: Row(
        children: filters.map((f) {
          final type = f['type']! as TransactionType;
          final label = f['label']! as String;
          final isSelected = _selectedFilter == type;

          return Padding(
            padding: const EdgeInsets.only(right: 8),
            child: InkWell(
              onTap: () {
                setState(() {
                  _selectedFilter = type;
                });
              },
              borderRadius: BorderRadius.circular(16),
              child: Container(
                padding: const EdgeInsets.symmetric(horizontal: 20, vertical: 10),
                decoration: BoxDecoration(
                  color: isSelected ? textBlack : Colors.white,
                  borderRadius: BorderRadius.circular(16),
                  border: Border.all(
                    color: isSelected ? textBlack : borderColor,
                  ),
                ),
                child: Text(
                  label,
                  style: TextStyle(
                    fontFamily: 'Inter',
                    fontSize: 13.5,
                    fontWeight: isSelected ? FontWeight.w700 : FontWeight.w500,
                    color: isSelected ? Colors.white : textBlack,
                  ),
                ),
              ),
            ),
          );
        }).toList(),
      ),
    );
  }

  Widget _buildTransactionCard(EarningTransaction tx) {
    return InkWell(
      onTap: () {
        Navigator.of(context).push(
          MaterialPageRoute<void>(
            builder: (_) => TransactionDetailScreen(transaction: tx),
          ),
        );
      },
      borderRadius: BorderRadius.circular(16),
      child: Container(
        padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 14),
        decoration: BoxDecoration(
          color: Colors.white,
          borderRadius: BorderRadius.circular(16),
          border: Border.all(color: borderColor),
          boxShadow: [
            BoxShadow(
              color: Colors.black.withValues(alpha: 0.02),
              blurRadius: 4,
              offset: const Offset(0, 1),
            ),
          ],
        ),
        child: Column(
          children: [
            // Row 1: ID / Title + Amount
            Row(
              mainAxisAlignment: MainAxisAlignment.spaceBetween,
              children: [
                Text(
                  tx.title,
                  style: const TextStyle(
                    fontFamily: 'Inter',
                    fontSize: 15.5,
                    fontWeight: FontWeight.w700,
                    color: textBlack,
                  ),
                ),
                Text(
                  '${tx.isPositive ? '+' : '-'}₹${tx.amount.toInt()}',
                  style: const TextStyle(
                    fontFamily: 'Inter',
                    fontSize: 16,
                    fontWeight: FontWeight.w800,
                    color: textBlack,
                  ),
                ),
              ],
            ),
            const SizedBox(height: 6),

            // Row 2: Date + Status pill
            Row(
              mainAxisAlignment: MainAxisAlignment.spaceBetween,
              children: [
                Text(
                  '${tx.dateTime} • ${tx.paymentType}',
                  style: const TextStyle(
                    fontFamily: 'Inter',
                    fontSize: 13,
                    fontWeight: FontWeight.w400,
                    color: textMuted,
                  ),
                ),
                Container(
                  padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 3),
                  decoration: BoxDecoration(
                    color: tx.isSettled ? const Color(0xFFF0FDF4) : const Color(0xFFF3F4F6),
                    borderRadius: BorderRadius.circular(12),
                  ),
                  child: Text(
                    tx.statusLabel,
                    style: TextStyle(
                      fontFamily: 'Inter',
                      fontSize: 12,
                      fontWeight: FontWeight.w600,
                      color: tx.isSettled ? const Color(0xFF16A34A) : const Color(0xFF4B5563),
                    ),
                  ),
                ),
              ],
            ),
          ],
        ),
      ),
    );
  }
}
