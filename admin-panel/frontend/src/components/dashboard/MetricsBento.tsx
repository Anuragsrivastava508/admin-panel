"use client";

import React from "react";
import { formatCurrency } from "@/lib/utils";

interface MetricsBentoProps {
  stats: {
    totalBookings: number;
    confirmedBookings: number;
    enRouteBookings: number;
    completedBookings: number;
    totalCustomers: number;
    totalVehicles: number;
    activeVehicles: number;
    totalDrivers: number;
    totalEnquiries: number;
    newEnquiries: number;
    quotesSentCount: number;
    averageRating: number;
    reviewCount: number;
    totalRevenue: number;
    totalCollected: number;
    totalPending: number;
  };
  onQuickAction: (action: "add-booking" | "add-package" | "add-vehicle" | "sync") => void;
  isSyncing: boolean;
}

export function MetricsBento({
  stats,
  onQuickAction,
  isSyncing,
}: MetricsBentoProps) {
  return (
    <div className="flex flex-col gap-6">
      {/* Header Context & Quick Actions Toolbar */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-1">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="font-headline text-[26px] font-extrabold text-charcoal-accent tracking-tight">
              Operations Dispatch Hub
            </h2>
            <span className="px-2.5 py-0.5 rounded-full text-[11px] font-headline font-bold bg-gold-subtle text-secondary border border-gold-light/20">
              OPERATIONS
            </span>
          </div>
          <p className="text-[13px] text-outline mt-1">
            Bookings, enquiries, fleet readiness and customer activity from your operations database.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => onQuickAction("add-booking")}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-charcoal-accent text-white font-headline text-[13px] font-bold hover:bg-slate-800 transition-all shadow-sm"
          >
            <span className="material-symbols-outlined text-[18px]">add_circle</span>
            <span>Manual Booking</span>
          </button>
          <button
            type="button"
            onClick={() => onQuickAction("add-package")}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-surface-card text-charcoal-accent font-headline text-[13px] font-bold border border-border-clean shadow-xs hover:bg-surface-subtle transition-all"
          >
            <span className="material-symbols-outlined text-[18px] text-secondary">
              add_location_alt
            </span>
            <span>Add Circuit</span>
          </button>
          <button
            type="button"
            onClick={() => onQuickAction("add-vehicle")}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-surface-card text-charcoal-accent font-headline text-[13px] font-bold border border-border-clean shadow-xs hover:bg-surface-subtle transition-all"
          >
            <span className="material-symbols-outlined text-[18px] text-gold-light">
              airport_shuttle
            </span>
            <span>Add Cruiser</span>
          </button>
          <button
            type="button"
            disabled={isSyncing}
            onClick={() => onQuickAction("sync")}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-secondary text-white font-headline text-[13px] font-bold shadow-sm hover:bg-amber-700 transition-all disabled:opacity-50"
          >
            <span
              className={`material-symbols-outlined text-[18px] ${
                isSyncing ? "animate-spin" : ""
              }`}
            >
              cloud_sync
            </span>
            <span>{isSyncing ? "Checking connection..." : "Sync Public Site"}</span>
          </button>
        </div>
      </div>

      {/* 5 Core Metrics Bento Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4">
        {/* Metric 1: Inquiries */}
        <div className="p-4 rounded-xl bg-surface-card border border-border-clean shadow-xs flex flex-col justify-between hover:shadow-md transition-shadow">
          <div className="flex items-center justify-between text-outline mb-2">
            <span className="text-[11px] font-headline uppercase tracking-wider font-bold">
              Total Inquiries
            </span>
            <div className="w-8 h-8 rounded-lg bg-surface-subtle flex items-center justify-center text-charcoal-accent">
              <span className="material-symbols-outlined text-[18px]">inbox</span>
            </div>
          </div>
          <div>
            <div className="flex items-baseline gap-2">
              <span className="font-headline text-[26px] font-extrabold text-charcoal-accent">
                {stats.totalEnquiries}
              </span>
              {stats.newEnquiries > 0 && (
                <span className="text-[10px] font-headline font-bold text-secondary bg-gold-subtle px-1.5 py-0.5 rounded">
                  {stats.newEnquiries} new
                </span>
              )}
            </div>
            <p className="text-[11px] text-outline mt-1 truncate">
              Leads from connected website forms
            </p>
          </div>
        </div>

        {/* Metric 2: Force Fleet Active */}
        <div className="p-4 rounded-xl bg-surface-card border border-border-clean shadow-xs flex flex-col justify-between hover:shadow-md transition-shadow">
          <div className="flex items-center justify-between text-outline mb-2">
            <span className="text-[11px] font-headline uppercase tracking-wider font-bold">
              Force Fleet On-Road
            </span>
            <div className="w-8 h-8 rounded-lg bg-status-verified-bg flex items-center justify-center text-status-verified">
              <span className="material-symbols-outlined text-[18px]">directions_bus</span>
            </div>
          </div>
          <div>
            <div className="flex items-baseline gap-1.5">
              <span className="font-headline text-[26px] font-extrabold text-status-verified">
                {stats.activeVehicles}
              </span>
              <span className="text-[13px] text-on-surface-variant font-medium">
                / {stats.totalVehicles} Cruisers
              </span>
            </div>
            <p className="text-[11px] text-outline mt-1 truncate">
              12S &amp; 17S High-Roof Pushback
            </p>
          </div>
        </div>

        {/* Metric 3: WhatsApp Leads Desk */}
        <div className="p-4 rounded-xl bg-surface-card border border-border-clean shadow-xs flex flex-col justify-between hover:shadow-md transition-shadow">
          <div className="flex items-center justify-between text-outline mb-2">
            <span className="text-[11px] font-headline uppercase tracking-wider font-bold">
              Quotes Sent
            </span>
            <div className="w-8 h-8 rounded-lg bg-gold-subtle flex items-center justify-center text-secondary">
              <span className="material-symbols-outlined text-[18px]">chat</span>
            </div>
          </div>
          <div>
            <div className="flex items-baseline gap-2">
              <span className="font-headline text-[26px] font-extrabold text-secondary">
                {stats.quotesSentCount}
              </span>
              <span className="text-[10px] font-headline font-bold text-on-surface-variant bg-surface-subtle px-1.5 py-0.5 rounded">
                Tracked
              </span>
            </div>
            <p className="text-[11px] text-outline mt-1 truncate">Enquiries marked as quote sent</p>
          </div>
        </div>

        {/* Metric 4: Revenue & KM Metered */}
        <div className="p-4 rounded-xl bg-surface-card border border-border-clean shadow-xs flex flex-col justify-between hover:shadow-md transition-shadow">
          <div className="flex items-center justify-between text-outline mb-2">
            <span className="text-[11px] font-headline uppercase tracking-wider font-bold">
              Booked Trip Value
            </span>
            <div className="w-8 h-8 rounded-lg bg-surface-subtle flex items-center justify-center text-charcoal-accent">
              <span className="material-symbols-outlined text-[18px]">
                account_balance_wallet
              </span>
            </div>
          </div>
          <div>
            <div className="font-headline text-[22px] font-extrabold text-charcoal-accent truncate">
              {formatCurrency(stats.totalRevenue)}
            </div>
            <p className="text-[11px] text-outline font-medium mt-1">
              Total value across recorded bookings
            </p>
          </div>
        </div>

        {/* Metric 5: Guest Rating */}
        <div className="p-4 rounded-xl bg-surface-card border border-border-clean shadow-xs flex flex-col justify-between hover:shadow-md transition-shadow">
          <div className="flex items-center justify-between text-outline mb-2">
            <span className="text-[11px] font-headline uppercase tracking-wider font-bold">
              Guest Rating
            </span>
            <div className="w-8 h-8 rounded-lg bg-gold-subtle flex items-center justify-center text-gold-light">
              <span className="material-symbols-outlined text-[18px] fill">star</span>
            </div>
          </div>
          <div>
            <div className="flex items-baseline gap-1.5">
              <span className="font-headline text-[20px] font-extrabold text-charcoal-accent">
                {stats.reviewCount > 0 ? stats.averageRating : "No reviews yet"}
              </span>
              {stats.reviewCount > 0 && (
                <div className="flex text-gold-light">
                  {[1, 2, 3, 4, 5].map((star) => (
                    <span
                      key={star}
                      className={`material-symbols-outlined text-[14px] ${
                        star <= Math.round(stats.averageRating)
                          ? "fill"
                          : "text-slate-200"
                      }`}
                    >
                      star
                    </span>
                  ))}
                </div>
              )}
            </div>
            <p className="text-[11px] text-outline mt-1 truncate">
              {stats.reviewCount > 0
                ? `${stats.reviewCount} Guest Reviews`
                : "No reviews yet"}
            </p>
          </div>
        </div>

        {/* Metric 6: Booking activity */}
        <div className="p-4 rounded-xl bg-charcoal-accent text-white shadow-xs flex flex-col justify-between">
          <div className="flex items-center justify-between text-slate-300 mb-2">
            <span className="text-[11px] font-headline uppercase tracking-wider font-bold text-gold-light">
              Total Bookings
            </span>
            <span className="material-symbols-outlined text-[18px] text-gold-light">book_online</span>
          </div>
          <div>
            <span className="font-headline text-[13px] font-extrabold text-white block truncate">
              {stats.totalBookings}
            </span>
            <p className="text-[10px] text-slate-300 truncate mt-0.5">
              Confirmed: {stats.confirmedBookings} | Completed: {stats.completedBookings}
            </p>
          </div>
          <div className="mt-2 pt-2 border-t border-slate-700/60 flex items-center justify-between text-[11px] text-gold-light font-medium">
            <span>From booking records</span>
            <span className="material-symbols-outlined text-[14px]">database</span>
          </div>
        </div>
      </div>
    </div>
  );
}
