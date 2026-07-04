import React, { useState, useEffect } from "react";
import { Link, Route, Routes, useNavigate, useParams } from "react-router-dom";
import {
  Bell, CalendarDays, Check, ChefHat, Clock, Copy, CreditCard, Crown, Download, Edit2, Eye, Gift, Info, MessageSquare,
  Package, Plus, Receipt, Send, ShieldCheck, ShoppingBag, ShoppingCart, SlidersHorizontal, Sparkles, Table, Trash2, Truck, User, Users, Utensils, X
} from "lucide-react";
import { useApp } from "../../utils/appContext.jsx";
import { Seo, SmartImage, money, formatReservationDate, formatTimeValue, labelize, passwordStrength } from "../../utils/helpers.jsx";
import { PageTitle, EmptyState, ErrorNotice, SkeletonGrid, Stats, QuickLinks, CancelDialog } from "../../utils/components.jsx";
import { api, useAsync, latestLiveKey } from "../../utils/api.js";
import { API_URL, APP_TARGET, ADMIN_SITE_URL } from "../../utils/constants.js";

function LoyaltyPage() {
  const { user, notify, brand } = useApp();
  const [refresh, setRefresh] = useState(0);
  const { data, loading, error } = useAsync(() => user ? api("/loyalty") : Promise.resolve(null), [user?._id, refresh]);
  const points = data?.points || 0;
  async function redeem(reward) {
    try {
      await api("/loyalty/redeem", { method: "POST", body: { rewardId: reward._id } });
      notify(`${reward.name} redeemed`);
      setRefresh((value) => value + 1);
    } catch (redeemError) {
      notify(redeemError.message);
    }
  }
  async function copyReward(redemption) {
    try { await navigator.clipboard?.writeText(redemption.promoCode); } catch { notify("Failed to copy"); return; }
    notify(redemption.reward?.type === "free_item" ? "Reward code copied for the counter" : "Reward code copied for checkout");
  }
  return (
    <main className="page-shell loyalty-page old-loyalty-page">
      {error ? <ErrorNotice title="Rewards could not load" message={error.message} /> : loading ? <SkeletonGrid /> : (
        <>
          <section className="old-loyalty-hero">
            <SmartImage src={brand.logo?.url || "/passsna-logo.png"} alt={brand.logo?.alt || "PaSSSna Logo"} sizes="140px" />
            <h1>Loyalty Rewards</h1>
            <p>Redeem your points for exclusive rewards</p>
            <div className="old-loyalty-points"><span>Your Points</span><b>{points}</b><em>{points}</em></div>
          </section>
          <section className="old-loyalty-stats">
            <article><ShoppingCart /><b>{data?.completedOrders || 0}</b><span>Completed Orders</span></article>
            <article><Gift /><b>{data?.pointsPerOrder || 10}</b><span>Points per Order</span></article>
            <article><Crown /><b>{data?.activeRewards || 0}</b><span>Active Rewards</span></article>
          </section>
          <section className="old-loyalty-section">
            <h2>Available Rewards</h2>
            {(data?.rewards || []).length ? <div className="old-rewards-grid">{data.rewards.map((reward) => {
              const locked = points < reward.pointsCost;
              return <article className={locked ? "old-reward-card locked" : "old-reward-card"} key={reward._id}><span><Gift size={22} /></span><h3>{reward.name}</h3><p>{reward.description}</p><strong>{reward.pointsCost} points</strong><button type="button" className="primary-btn compact" disabled={locked} onClick={() => redeem(reward)}>{locked ? "More points needed" : "Redeem"}</button></article>;
            })}</div> : <EmptyState icon={<Gift />} title="No rewards available at the moment." />}
          </section>
          <section className="old-loyalty-section loyalty-redemptions">
            <h2>Your redeemed rewards</h2>
            {(data?.redemptions || []).length ? data.redemptions.map((redemption) => <article className="loyalty-redemption" key={redemption._id}><div><b>{redemption.reward?.name || "PaSSSna reward"}</b><code>{redemption.promoCode}</code><small>{labelize(redemption.status)}</small>{redemption.reward?.type === "free_item" && redemption.status === "pending" && <small>Show this at the counter for staff fulfillment.</small>}</div>{redemption.status === "pending" && <button type="button" className="secondary-btn compact" onClick={() => copyReward(redemption)}><Copy size={15} /> {redemption.reward?.type === "free_item" ? "Copy counter code" : "Copy for checkout"}</button>}</article>) : <p>No rewards redeemed yet.</p>}
          </section>
        </>
      )}
    </main>
  );
}

export { LoyaltyPage };
