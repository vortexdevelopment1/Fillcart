import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Bell,
  CheckCheck,
  RefreshCw,
  Info,
  ArrowUpRight,
  ExternalLink,
  FileCheck2,
  Package,
  ShoppingBag,
  DollarSign,
  ShieldCheck,
  Search,
  Filter,
  AlertTriangle,
  Clock,
  Sparkles,
} from 'lucide-react';
import { adminApi } from '../services/adminApi';
import type { AdminNotificationItem } from '../types/adminApi';
import { useToast } from '../context/ToastContext';

type CategoryTab = 'ALL' | 'KYC' | 'ORDERS' | 'INVENTORY' | 'FINANCE' | 'SECURITY';

const TAB_DESCRIPTIONS: Record<CategoryTab, string> = {
  ALL: 'Complete operational overview: Pending KYC document approvals, live dispatch SLAs, merchant payouts and security audits.',
  KYC: 'Vendor & rider registrations: Review government documents (GST, PAN, Driving License, RC) before onboarding approval.',
  ORDERS: 'Live order pipeline: Delayed dispatch, cancellation requests, delivery partner assignment exceptions and refund holds.',
  INVENTORY: 'Catalog & products: New merchant product submissions needing admin moderation and low stock platform alerts.',
  FINANCE: 'Banking & settlements: Merchant weekly payouts, payment gateway double-debit reconciliations & refund disputes.',
  SECURITY: 'Security & staff: Two-factor auth, admin session logs, password updates & role permission modifications.',
};

export const NotificationsPage: React.FC = () => {
  const navigate = useNavigate();
  const { addToast } = useToast();
  const [items, setItems] = useState<AdminNotificationItem[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(false);
  const [activeTab, setActiveTab] = useState<CategoryTab>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [showUnreadOnly, setShowUnreadOnly] = useState(false);

  const fetchNotifications = useCallback(async () => {
    try {
      setLoading(true);
      const data = await adminApi.getNotifications();
      setItems(data.notifications);
      setUnreadCount(data.unreadCount);
    } catch {
      // keep current items
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchNotifications();
  }, [fetchNotifications]);

  const handleMarkAsRead = async (id: string) => {
    try {
      await adminApi.markNotificationRead(id);
      setItems((prev) =>
        prev.map((item) => (item.id === id ? { ...item, isRead: true } : item))
      );
      setUnreadCount((prev) => Math.max(0, prev - 1));
      addToast('success', 'Marked Read', 'Notification marked as read.');
    } catch {
      // fail silently
    }
  };

  const handleMarkAllRead = async () => {
    try {
      await adminApi.markAllNotificationsRead();
      setItems((prev) => prev.map((item) => ({ ...item, isRead: true })));
      setUnreadCount(0);
      addToast('success', 'All Read', 'All notifications marked as read.');
    } catch {
      // fail silently
    }
  };

  const handleNavigate = (link?: string, notifId?: string) => {
    if (notifId) {
      handleMarkAsRead(notifId);
    }
    if (link) {
      navigate(link);
    }
  };

  const filteredItems = useMemo(() => {
    return items.filter((item) => {
      // Category filter
      if (activeTab !== 'ALL') {
        if (activeTab === 'INVENTORY' && item.category === 'SYSTEM') {
          // Allow SYSTEM under INVENTORY
        } else if (item.category !== activeTab) {
          return false;
        }
      }
      // Unread only toggle
      if (showUnreadOnly && item.isRead) {
        return false;
      }
      // Search query
      if (searchQuery.trim()) {
        const query = searchQuery.toLowerCase();
        const matchesTitle = item.title.toLowerCase().includes(query);
        const matchesMsg = item.message.toLowerCase().includes(query);
        const matchesCat = item.category.toLowerCase().includes(query);
        if (!matchesTitle && !matchesMsg && !matchesCat) {
          return false;
        }
      }
      return true;
    });
  }, [items, activeTab, showUnreadOnly, searchQuery]);

  const getCategoryIcon = (category: string) => {
    switch (category) {
      case 'KYC':
        return <FileCheck2 className="w-4 h-4 text-primary" />;
      case 'ORDERS':
        return <ShoppingBag className="w-4 h-4 text-primary" />;
      case 'FINANCE':
        return <DollarSign className="w-4 h-4 text-primary" />;
      case 'INVENTORY':
      case 'SYSTEM':
        return <Package className="w-4 h-4 text-primary" />;
      case 'SECURITY':
        return <ShieldCheck className="w-4 h-4 text-primary" />;
      default:
        return <Bell className="w-4 h-4 text-primary" />;
    }
  };

  const getSeverityBadge = (severity: string) => {
    switch (severity) {
      case 'CRITICAL':
        return 'bg-[#FEE2E2] text-[#991B1B] border-[#FCA5A5]';
      case 'WARNING':
        return 'bg-[#FEF3C7] text-[#92400E] border-[#FCD34D]';
      case 'SUCCESS':
        return 'bg-[#D1FAE5] text-[#065F46] border-[#A7F3D0]';
      case 'INFO':
      default:
        return 'bg-primary/10 text-primary border-primary/20';
    }
  };

  const criticalCount = useMemo(
    () => items.filter((i) => i.severity === 'CRITICAL' && !i.isRead).length,
    [items]
  );

  return (
    <div className="space-y-6 pb-12 animate-fade-in font-sans">
      {/* ──────── Header Section ──────── */}
      <div className="bg-white rounded-[24px] border border-primary/10 p-6 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <div className="w-12 h-12 rounded-2xl bg-primary/10 text-primary flex items-center justify-center flex-shrink-0 shadow-xs">
            <Bell className="w-6 h-6" />
          </div>
          <div>
            <div className="flex items-center gap-3">
              <h1 className="font-heading text-2xl font-normal text-ink leading-tight">
                Operational Notifications & Alerts
              </h1>
              {unreadCount > 0 && (
                <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-primary text-white">
                  {unreadCount} unread
                </span>
              )}
            </div>
            <p className="font-sans text-xs sm:text-sm text-ink/60 mt-1">
              Live operational governance feed across verification, orders, stock, banking and staff audits.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 sm:gap-3 flex-wrap">
          {unreadCount > 0 && (
            <button
              type="button"
              onClick={handleMarkAllRead}
              className="px-3.5 py-2 text-xs font-medium text-ink/80 hover:text-ink bg-white hover:bg-neutral rounded-xl border border-primary/15 transition-colors flex items-center gap-2 cursor-pointer shadow-xs"
            >
              <CheckCheck className="w-4 h-4 text-primary" />
              <span>Mark all as read</span>
            </button>
          )}

          <button
            type="button"
            onClick={fetchNotifications}
            disabled={loading}
            className="px-3.5 py-2 text-xs font-medium text-ink/80 hover:text-ink bg-white hover:bg-neutral rounded-xl border border-primary/15 transition-colors flex items-center gap-2 cursor-pointer shadow-xs"
          >
            <RefreshCw className={`w-3.5 h-3.5 text-primary ${loading ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>

          <button
            type="button"
            onClick={() => navigate('/settings?tab=notifications')}
            className="px-3.5 py-2 text-xs font-medium text-white bg-primary hover:bg-primary/90 rounded-xl transition-colors flex items-center gap-2 cursor-pointer shadow-xs"
          >
            <span>Gateway Settings</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* ──────── Stats Overview Bar ──────── */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <div className="bg-white rounded-[20px] p-4 border border-primary/10 shadow-xs">
          <div className="flex items-center justify-between text-ink/60 text-xs mb-2">
            <span>Total Alerts</span>
            <Bell className="w-4 h-4 text-primary" />
          </div>
          <div className="text-2xl font-heading text-ink">{items.length}</div>
          <p className="text-[11px] text-ink/40 mt-1">Current operational cycle</p>
        </div>

        <div className="bg-white rounded-[20px] p-4 border border-primary/10 shadow-xs">
          <div className="flex items-center justify-between text-ink/60 text-xs mb-2">
            <span>Unread Items</span>
            <Clock className="w-4 h-4 text-secondary" />
          </div>
          <div className="text-2xl font-heading text-ink">{unreadCount}</div>
          <p className="text-[11px] text-secondary font-medium mt-1">Pending admin action</p>
        </div>

        <div className="bg-white rounded-[20px] p-4 border border-primary/10 shadow-xs">
          <div className="flex items-center justify-between text-ink/60 text-xs mb-2">
            <span>Critical Attention</span>
            <AlertTriangle className="w-4 h-4 text-[#991B1B]" />
          </div>
          <div className={`text-2xl font-heading ${criticalCount > 0 ? 'text-[#991B1B]' : 'text-ink'}`}>
            {criticalCount}
          </div>
          <p className="text-[11px] text-ink/40 mt-1">SLA breaches & disputes</p>
        </div>

        <div className="bg-white rounded-[20px] p-4 border border-primary/10 shadow-xs">
          <div className="flex items-center justify-between text-ink/60 text-xs mb-2">
            <span>Operational SLA</span>
            <Sparkles className="w-4 h-4 text-primary" />
          </div>
          <div className="text-2xl font-heading text-primary">100%</div>
          <p className="text-[11px] text-primary/70 mt-1">All pipelines healthy</p>
        </div>
      </div>

      {/* ──────── Filters & Tab Control ──────── */}
      <div className="bg-white rounded-[24px] border border-primary/10 p-5 shadow-xs space-y-4">
        {/* Category Tab Row */}
        <div className="flex items-center justify-between gap-4 flex-wrap pb-3 border-b border-primary/10">
          <div className="flex items-center gap-1.5 overflow-x-auto text-xs pb-1 scrollbar-none flex-1">
            {(
              [
                { key: 'ALL', label: 'All Alerts' },
                { key: 'KYC', label: 'KYC Docs' },
                { key: 'ORDERS', label: 'Orders & Fleet' },
                { key: 'INVENTORY', label: 'Catalog & Stock' },
                { key: 'FINANCE', label: 'Finance & Payouts' },
                { key: 'SECURITY', label: 'Security' },
              ] as const
            ).map((tab) => {
              const tabCount = items.filter((i) => {
                if (tab.key === 'ALL') return true;
                if (tab.key === 'INVENTORY' && i.category === 'SYSTEM') return true;
                return i.category === tab.key;
              }).length;

              return (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => setActiveTab(tab.key)}
                  className={`px-3.5 py-2 rounded-xl text-xs font-medium whitespace-nowrap transition-all cursor-pointer flex items-center gap-2 ${
                    activeTab === tab.key
                      ? 'bg-primary text-white shadow-xs font-semibold'
                      : 'text-ink/65 hover:text-ink hover:bg-neutral'
                  }`}
                >
                  <span>{tab.label}</span>
                  <span
                    className={`px-1.5 py-0.2 rounded-full text-[10px] ${
                      activeTab === tab.key
                        ? 'bg-white/20 text-white'
                        : 'bg-neutral text-ink/60'
                    }`}
                  >
                    {tabCount}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Quick Filters */}
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setShowUnreadOnly((prev) => !prev)}
              className={`px-3 py-1.5 rounded-xl text-xs font-medium transition-colors flex items-center gap-1.5 cursor-pointer border ${
                showUnreadOnly
                  ? 'bg-secondary/10 border-secondary text-secondary font-semibold'
                  : 'bg-neutral/40 border-primary/10 text-ink/60 hover:text-ink'
              }`}
            >
              <Filter className="w-3.5 h-3.5" />
              <span>Unread Only</span>
            </button>
          </div>
        </div>

        {/* Tab Explanatory Banner */}
        <div className="py-2 px-3.5 rounded-xl bg-neutral/60 border border-primary/5 text-xs text-ink/70 flex items-center gap-2.5">
          <Info className="w-4 h-4 text-secondary flex-shrink-0" />
          <span>{TAB_DESCRIPTIONS[activeTab]}</span>
        </div>

        {/* Search Input */}
        <div className="relative">
          <Search className="w-4 h-4 text-ink/40 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Search notifications by title, details or keywords..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-10 pr-4 py-2.5 bg-neutral/30 border border-primary/10 rounded-xl text-xs text-ink placeholder:text-ink/40 focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all"
          />
        </div>
      </div>

      {/* ──────── Notification Cards Grid - Uniform Height & Structure ──────── */}
      {loading && items.length === 0 ? (
        <div className="bg-white rounded-[24px] border border-primary/10 p-16 text-center text-ink/50 text-xs flex flex-col items-center justify-center gap-3 shadow-xs">
          <RefreshCw className="w-6 h-6 animate-spin text-primary" />
          <span className="text-sm font-medium">Fetching real-time operational alerts...</span>
        </div>
      ) : filteredItems.length === 0 ? (
        <div className="bg-white rounded-[24px] border border-primary/10 p-16 text-center text-ink/50 text-xs flex flex-col items-center justify-center shadow-xs">
          <div className="w-14 h-14 rounded-2xl bg-neutral flex items-center justify-center text-ink/30 mb-4">
            <Bell className="w-7 h-7" />
          </div>
          <h3 className="font-heading text-base text-ink font-normal">No pending alerts here</h3>
          <p className="font-sans text-xs text-ink/50 mt-1.5 max-w-md">
            No active notifications in this view. All merchant workflows, fleet dispatches, and catalog updates are within SLA parameters.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filteredItems.map((item) => (
            <div
              key={item.id}
              className={`p-5 rounded-[20px] transition-all border flex flex-col justify-between ${
                item.isRead
                  ? 'bg-white border-primary/10 hover:border-primary/25 shadow-xs'
                  : 'bg-primary/[0.02] border-primary/25 shadow-xs ring-1 ring-primary/10'
              }`}
            >
              <div>
                <div className="flex items-start gap-3.5 mb-3">
                  <div className="w-10 h-10 rounded-xl bg-primary/10 text-primary flex items-center justify-center flex-shrink-0 mt-0.5">
                    {getCategoryIcon(item.category)}
                  </div>

                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-1 flex-wrap">
                      <span className="font-sans font-medium text-ink text-sm leading-tight">
                        {item.title}
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-semibold border ${getSeverityBadge(
                          item.severity
                        )}`}
                      >
                        {item.severity}
                      </span>
                      <span className="text-[11px] text-ink/40 font-normal ml-auto">
                        {new Date(item.createdAt).toLocaleTimeString([], {
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </span>
                    </div>

                    <p className="font-sans text-xs text-ink/70 leading-relaxed">
                      {item.message}
                    </p>
                  </div>
                </div>
              </div>

              {/* Action Bar with Consistent Height */}
              <div className="flex items-center justify-between gap-3 pt-3 border-t border-primary/5 min-h-[40px] mt-2">
                {item.actionUrl ? (
                  <button
                    type="button"
                    onClick={() => handleNavigate(item.actionUrl, item.id)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-primary hover:bg-primary/90 text-white text-xs font-medium transition-colors cursor-pointer shadow-xs"
                  >
                    <span>{item.actionLabel || 'Go to Page'}</span>
                    <ArrowUpRight className="w-3.5 h-3.5" />
                  </button>
                ) : (
                  <span className="text-[11px] text-ink/40 italic">Operations notice</span>
                )}

                <div className="flex items-center gap-2 ml-auto">
                  {!item.isRead ? (
                    <button
                      type="button"
                      onClick={() => handleMarkAsRead(item.id)}
                      className="text-xs text-ink/60 hover:text-ink font-medium px-2.5 py-1 rounded-lg hover:bg-neutral transition-colors cursor-pointer border border-primary/10"
                    >
                      Mark as read
                    </button>
                  ) : (
                    <span className="text-[11px] text-secondary flex items-center gap-1 font-medium">
                      <CheckCheck className="w-3.5 h-3.5" />
                      Read
                    </span>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
