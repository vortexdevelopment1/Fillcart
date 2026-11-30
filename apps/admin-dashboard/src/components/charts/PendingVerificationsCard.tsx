import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Card } from '../common/Card';
import { SegmentedBar } from '../common/SegmentedBar';
import { TrendingUp, Store, Bike, X } from 'lucide-react';
import { useAppStore } from '../../store/useAppStore';

export const PendingVerificationsCard: React.FC = () => {
  const navigate = useNavigate();
  const { dashboard } = useAppStore();
  const [showNavChoice, setShowNavChoice] = useState(false);

  // Total users combines vendors and riders
  const totalUsers = dashboard.vendors + dashboard.riders;

  return (
    <div className="relative w-full">
      <Card
        onClick={() => setShowNavChoice(true)}
        title="Total Users"
        action={
          <div className="flex items-center gap-1.5" onClick={(e) => e.stopPropagation()}>
            <button
              type="button"
              onClick={() => navigate('/vendors')}
              className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-primary/10 hover:bg-primary hover:text-white text-primary transition-all cursor-pointer"
              title="View Vendors"
            >
              <Store className="w-3 h-3" />
              <span>Vendors</span>
              <span className="text-[10px] opacity-75">({dashboard.vendors})</span>
            </button>
            <button
              type="button"
              onClick={() => navigate('/riders')}
              className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-secondary/15 hover:bg-secondary hover:text-white text-secondary-dark transition-all cursor-pointer"
              title="View Riders"
            >
              <Bike className="w-3 h-3" />
              <span>Riders</span>
              <span className="text-[10px] opacity-75">({dashboard.riders})</span>
            </button>
          </div>
        }
        className="h-auto min-h-[125px] xs:min-h-[130px] flex flex-col justify-between cursor-pointer hover:border-secondary transition-all w-full max-w-full min-w-0 overflow-hidden relative"
      >
        {/* Quick selection overlay when card body is clicked */}
        {showNavChoice && (
          <div
            className="absolute inset-0 bg-white/95 backdrop-blur-sm z-20 p-4 flex flex-col justify-center items-center gap-2.5 animate-fadeIn rounded-[20px]"
            onClick={(e) => {
              e.stopPropagation();
              setShowNavChoice(false);
            }}
          >
            <div className="flex items-center justify-between w-full px-2">
              <span className="text-xs font-semibold text-ink">Select Destination</span>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setShowNavChoice(false);
                }}
                className="text-ink/50 hover:text-ink text-xs p-1"
                title="Close"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
            <div className="flex items-center gap-2.5 w-full">
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setShowNavChoice(false);
                  navigate('/vendors');
                }}
                className="flex-1 py-2 px-3 rounded-xl bg-primary text-white text-xs font-medium hover:bg-primary/90 transition-colors flex items-center justify-center gap-1.5 shadow-sm cursor-pointer"
              >
                <Store className="w-3.5 h-3.5" />
                <span>Vendors ({dashboard.vendors})</span>
              </button>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setShowNavChoice(false);
                  navigate('/riders');
                }}
                className="flex-1 py-2 px-3 rounded-xl bg-secondary text-white text-xs font-medium hover:bg-secondary/90 transition-colors flex items-center justify-center gap-1.5 shadow-sm cursor-pointer"
              >
                <Bike className="w-3.5 h-3.5" />
                <span>Riders ({dashboard.riders})</span>
              </button>
            </div>
          </div>
        )}

        {/* Number Row */}
        <div className="flex flex-wrap items-baseline justify-between gap-2 mt-2 mb-0">
          <div className="flex items-baseline gap-2">
            {/* Arbutus Slab 24px on mobile, 28px on larger screens, weight 400 */}
            <span className="font-heading text-[24px] xs:text-[28px] font-normal text-ink leading-[1.1] tracking-normal">
              {totalUsers.toLocaleString()}
            </span>
            {/* Delta badge: PRIMARY background, white text */}
            <span className="inline-flex items-center gap-1 font-sans text-[10px] font-normal px-2 py-[2px] rounded-[8px] bg-primary text-white leading-none whitespace-nowrap">
              <TrendingUp className="w-2.5 h-2.5 text-white" />
              +14.2% this month
            </span>
          </div>

          {/* Breakdown: Vendors & Riders with direct navigation */}
          <div
            className="flex items-center gap-1.5 font-sans text-[11px] font-normal text-ink/70 leading-none whitespace-nowrap"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => navigate('/vendors')}
              className="hover:text-primary hover:underline font-medium transition-colors cursor-pointer"
            >
              {dashboard.vendors.toLocaleString()} vend
            </button>
            <span>·</span>
            <button
              type="button"
              onClick={() => navigate('/riders')}
              className="hover:text-primary hover:underline font-medium transition-colors cursor-pointer"
            >
              {dashboard.riders.toLocaleString()} rdr
            </button>
          </div>
        </div>

        {/* Progress Bar (40 ticks on < 480px, 72 ticks on >= 480px, margin-top 12px) */}
        <div className="mt-3 w-full">
          <div className="block xs:hidden">
            <SegmentedBar totalTicks={40} filledCount={35} darkMarkerCount={3} />
          </div>
          <div className="hidden xs:block">
            <SegmentedBar totalTicks={72} filledCount={64} darkMarkerCount={5} />
          </div>
        </div>
      </Card>
    </div>
  );
};
