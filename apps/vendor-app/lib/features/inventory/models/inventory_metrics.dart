/// Summary metrics for the vendor inventory overview dashboard.
class InventoryMetrics {
  final int totalProducts;
  final int inStockCount;
  final int lowStockCount;
  final int outOfStockCount;
  final int expiringSoonCount;

  const InventoryMetrics({
    this.totalProducts = 324,
    this.inStockCount = 286,
    this.lowStockCount = 24,
    this.outOfStockCount = 12,
    this.expiringSoonCount = 8,
  });

  factory InventoryMetrics.fromJson(Map<String, dynamic> json) {
    return InventoryMetrics(
      totalProducts: (json['totalProducts'] as num?)?.toInt() ?? 0,
      inStockCount: (json['inStockCount'] as num?)?.toInt() ?? 0,
      lowStockCount: (json['lowStockCount'] as num?)?.toInt() ?? 0,
      outOfStockCount: (json['outOfStockCount'] as num?)?.toInt() ?? 0,
      expiringSoonCount: (json['expiringSoonCount'] as num?)?.toInt() ?? 0,
    );
  }

  double get inStockPercentage =>
      totalProducts == 0 ? 0 : (inStockCount / totalProducts) * 100;
  double get lowStockPercentage =>
      totalProducts == 0 ? 0 : (lowStockCount / totalProducts) * 100;
  double get outOfStockPercentage =>
      totalProducts == 0 ? 0 : (outOfStockCount / totalProducts) * 100;
}
